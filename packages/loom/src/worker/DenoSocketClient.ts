/**
 * Unix domain socket client for communicating with Deno sidecar.
 * Uses newline-delimited JSON for message framing.
 */

import * as net from "node:net";
import { logger } from "@fifth-door/logger";
import { isLoomServiceError } from "../runtime/services/errors";

/**
 * JSON-RPC 2.0 request structure.
 */
interface JsonRpcRequest {
  jsonrpc: "2.0";
  id: string;
  method: string;
  params: unknown;
}

/**
 * JSON-RPC 2.0 response structure.
 */
interface JsonRpcResponse {
  jsonrpc: "2.0";
  id: string;
  result?: unknown;
  error?: {
    code: number;
    message: string;
    data?: unknown;
  };
}

/**
 * JSON-RPC 2.0 notification (no response expected).
 */
interface JsonRpcNotification {
  jsonrpc: "2.0";
  method: string;
  params: unknown;
}

type JsonRpcMessage = JsonRpcRequest | JsonRpcResponse | JsonRpcNotification;

/**
 * Pending request waiting for response.
 */
interface PendingRequest {
  resolve: (value: unknown) => void;
  reject: (error: Error) => void;
  timeoutId: NodeJS.Timeout;
}

/**
 * Handler for notifications from Deno.
 */
type NotificationHandler = (method: string, params: unknown) => void;

/**
 * Handler for requests from Deno (service calls).
 */
type RequestHandler = (method: string, params: unknown) => Promise<unknown>;

/**
 * Callback for when reconnection to Deno occurs.
 */
type ReconnectCallback = () => void;

const REQUEST_TIMEOUT_MS = 95_000;
const RECONNECT_DELAY_MS = 1000;
const MAX_RECONNECT_ATTEMPTS = 5;

/**
 * Unix domain socket client for Deno communication.
 */
export class DenoSocketClient {
  private socket: net.Socket | null = null;
  private buffer = "";
  private pendingRequests = new Map<string, PendingRequest>();
  private callIdCounter = 0;
  private notificationHandler: NotificationHandler | null = null;
  private requestHandler: RequestHandler | null = null;
  private reconnectCallback: ReconnectCallback | null = null;
  private connected = false;
  private socketPath: string | null = null;
  private reconnecting = false;
  private reconnectAttempts = 0;
  private shuttingDown = false;

  /**
   * Set handler for notifications from Deno.
   */
  setNotificationHandler(handler: NotificationHandler): void {
    this.notificationHandler = handler;
  }

  /**
   * Set handler for requests from Deno (service calls).
   */
  setRequestHandler(handler: RequestHandler): void {
    this.requestHandler = handler;
  }

  /**
   * Set callback for when reconnection to Deno occurs.
   * Used to clear cached state (e.g., loaded bundles) after Deno restarts.
   */
  setReconnectCallback(callback: ReconnectCallback): void {
    this.reconnectCallback = callback;
  }

  /**
   * Connect to the Deno sidecar.
   */
  async connect(socketPath: string): Promise<void> {
    this.socketPath = socketPath;
    this.reconnectAttempts = 0;
    return this.doConnect(socketPath);
  }

  /**
   * Internal connect implementation.
   */
  private async doConnect(socketPath: string): Promise<void> {
    return new Promise((resolve, reject) => {
      logger.debug("Connecting to Deno sidecar", { socketPath });

      this.socket = net.createConnection(socketPath, () => {
        logger.debug("Connected to Deno sidecar");
        this.connected = true;
        this.reconnectAttempts = 0;
        resolve();
      });

      this.socket.on("error", (error) => {
        if (!this.connected) {
          reject(error);
        } else {
          logger.error("Deno socket error", { error: error.message });
        }
      });

      this.socket.on("close", () => {
        const wasConnected = this.connected;
        logger.debug("Deno socket closed");
        this.connected = false;
        this.socket = null;
        this.rejectAllPending(new Error("Socket closed"));

        // Only reconnect after an established connection drops.
        // Startup connection retries are handled by DenoPoolManager.
        if (wasConnected && !this.shuttingDown && this.socketPath) {
          this.attemptReconnect();
        }
      });

      this.socket.on("data", (data) => {
        this.handleData(data);
      });
    });
  }

  /**
   * Attempt to reconnect to the Deno sidecar.
   */
  private async attemptReconnect(): Promise<void> {
    if (this.reconnecting || this.shuttingDown) {
      return;
    }

    if (this.reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) {
      logger.error("Max reconnect attempts reached", {
        attempts: this.reconnectAttempts,
      });
      return;
    }

    this.reconnecting = true;
    this.reconnectAttempts++;

    logger.info("Attempting to reconnect to Deno sidecar", {
      attempt: this.reconnectAttempts,
      maxAttempts: MAX_RECONNECT_ATTEMPTS,
    });

    await new Promise((resolve) => setTimeout(resolve, RECONNECT_DELAY_MS));

    try {
      await this.doConnect(this.socketPath!);
      logger.debug("Reconnected to Deno sidecar");
      if (this.reconnectCallback) {
        this.reconnectCallback();
      }
    } catch (error) {
      logger.error("Failed to reconnect to Deno sidecar", {
        error: error instanceof Error ? error.message : String(error),
        attempt: this.reconnectAttempts,
      });
    } finally {
      this.reconnecting = false;
    }
  }

  /**
   * Check if connected to Deno.
   */
  isConnected(): boolean {
    return this.connected;
  }

  /**
   * Wait for the connection to be established (or reconnected).
   */
  async waitForConnection(timeoutMs: number = 5000): Promise<void> {
    if (this.connected) {
      return;
    }

    const startTime = Date.now();
    while (Date.now() - startTime < timeoutMs) {
      if (this.connected) {
        return;
      }
      if (this.shuttingDown) {
        throw new Error("Client is shutting down");
      }
      await new Promise((resolve) => setTimeout(resolve, 100));
    }

    throw new Error("Timeout waiting for Deno sidecar connection");
  }

  /**
   * Send a request to Deno and wait for response.
   */
  async sendRequest<T = unknown>(method: string, params: unknown): Promise<T> {
    // Wait for connection if reconnecting
    if (!this.connected && this.reconnecting) {
      await this.waitForConnection();
    }

    if (!this.socket || !this.connected) {
      throw new Error("Not connected to Deno sidecar");
    }

    this.callIdCounter++;
    const id = `node-${this.callIdCounter}-${Date.now()}`;

    return new Promise<T>((resolve, reject) => {
      const timeoutId = setTimeout(() => {
        this.pendingRequests.delete(id);
        reject(new Error(`Request timeout: ${method}`));
      }, REQUEST_TIMEOUT_MS);

      this.pendingRequests.set(id, {
        resolve: resolve as (value: unknown) => void,
        reject,
        timeoutId,
      });

      const request: JsonRpcRequest = {
        jsonrpc: "2.0",
        id,
        method,
        params,
      };

      this.send(request);
    });
  }

  /**
   * Send a notification to Deno (no response expected).
   */
  sendNotification(method: string, params: unknown): void {
    if (!this.socket || !this.connected) {
      logger.warn("Cannot send notification - not connected to Deno");
      return;
    }

    const notification: JsonRpcNotification = {
      jsonrpc: "2.0",
      method,
      params,
    };

    this.send(notification);
  }

  /**
   * Send a response to a request from Deno.
   */
  sendResponse(
    id: string,
    result?: unknown,
    error?: { code: number; message: string; data?: unknown },
  ): void {
    if (!this.socket || !this.connected) {
      logger.warn("Cannot send response - not connected to Deno");
      return;
    }

    const response: JsonRpcResponse = {
      jsonrpc: "2.0",
      id,
      // Use null instead of undefined for result, since JSON.stringify strips undefined
      ...(error ? { error } : { result: result ?? null }),
    };

    this.send(response);
  }

  /**
   * Close the connection.
   */
  close(): void {
    this.shuttingDown = true;
    if (this.socket) {
      this.socket.destroy();
      this.socket = null;
    }
    this.connected = false;
    this.rejectAllPending(new Error("Connection closed"));
  }

  /**
   * Reset the reconnect counter (call after successful operations).
   */
  resetReconnectAttempts(): void {
    this.reconnectAttempts = 0;
  }

  /**
   * Handle incoming data from socket.
   */
  private handleData(data: Buffer): void {
    this.buffer += data.toString();
    const lines = this.buffer.split("\n");

    // Keep the last incomplete line in the buffer
    this.buffer = lines.pop() || "";

    for (const line of lines) {
      if (line.trim() === "") continue;

      try {
        const message = JSON.parse(line) as JsonRpcMessage;
        this.handleMessage(message);
      } catch (error) {
        logger.error("Failed to parse message from Deno", {
          error: error instanceof Error ? error.message : String(error),
          line,
        });
      }
    }
  }

  /**
   * Handle a parsed JSON-RPC message.
   */
  private handleMessage(message: JsonRpcMessage): void {
    if (this.isResponse(message)) {
      this.handleResponse(message);
    } else if (this.isRequest(message)) {
      this.handleRequest(message);
    } else if (this.isNotification(message)) {
      this.handleNotification(message);
    } else {
      logger.warn("Unknown message format from Deno", { message });
    }
  }

  /**
   * Handle a response to a request we made.
   */
  private handleResponse(response: JsonRpcResponse): void {
    const pending = this.pendingRequests.get(response.id);
    if (!pending) {
      logger.warn("Received response for unknown request", { id: response.id });
      return;
    }

    clearTimeout(pending.timeoutId);
    this.pendingRequests.delete(response.id);

    if (response.error) {
      const error = new Error(response.error.message);
      (error as Error & { code?: number; data?: unknown }).code = response.error.code;
      (error as Error & { code?: number; data?: unknown }).data = response.error.data;
      pending.reject(error);
    } else {
      pending.resolve(response.result);
    }
  }

  /**
   * Handle a request from Deno (service call).
   */
  private async handleRequest(request: JsonRpcRequest): Promise<void> {
    if (!this.requestHandler) {
      logger.error("Received request from Deno but no handler registered");
      this.sendResponse(request.id, undefined, {
        code: -32603,
        message: "No handler registered",
      });
      return;
    }

    try {
      const result = await this.requestHandler(request.method, request.params);
      this.sendResponse(request.id, result);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const data: Record<string, unknown> = error instanceof Error ? { stack: error.stack } : {};
      if (isLoomServiceError(error)) {
        data.errorType = error.errorType;
        data.details = error.getDetails();
      }
      this.sendResponse(request.id, undefined, { code: -32603, message, data });
    }
  }

  /**
   * Handle a notification from Deno.
   */
  private handleNotification(notification: JsonRpcNotification): void {
    if (this.notificationHandler) {
      this.notificationHandler(notification.method, notification.params);
    } else {
      logger.debug("Received notification from Deno (no handler)", {
        method: notification.method,
      });
    }
  }

  /**
   * Send a JSON message over the socket.
   */
  private send(message: JsonRpcMessage): void {
    if (!this.socket) return;

    const data = `${JSON.stringify(message)}\n`;
    this.socket.write(data);
  }

  /**
   * Reject all pending requests.
   */
  private rejectAllPending(error: Error): void {
    for (const [_id, pending] of this.pendingRequests) {
      clearTimeout(pending.timeoutId);
      pending.reject(error);
    }
    this.pendingRequests.clear();
  }

  /**
   * Type guards.
   */
  private isResponse(msg: JsonRpcMessage): msg is JsonRpcResponse {
    return "id" in msg && ("result" in msg || "error" in msg);
  }

  private isRequest(msg: JsonRpcMessage): msg is JsonRpcRequest {
    return "id" in msg && "method" in msg && !("result" in msg) && !("error" in msg);
  }

  private isNotification(msg: JsonRpcMessage): msg is JsonRpcNotification {
    return !("id" in msg) && "method" in msg;
  }
}
