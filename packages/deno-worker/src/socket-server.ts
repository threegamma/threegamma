/**
 * Unix domain socket server for communication with Node.js.
 * Uses newline-delimited JSON for message framing.
 */

import { logger } from "@fifth-door/logger";
import {
  createErrorResponse,
  createNotification,
  createResponse,
  isJsonRpcRequest,
  isJsonRpcResponse,
  JSON_RPC_ERRORS,
  type JsonRpcNotification,
  type JsonRpcRequest,
  type JsonRpcResponse,
} from "./protocol.ts";

const SERVICE_CALL_TIMEOUT_MS = 50000;

interface PendingCall {
  resolve: (value: unknown) => void;
  reject: (error: Error) => void;
  timeoutId: number;
}

type RequestHandler = (method: string, params: unknown, requestId: string) => Promise<unknown>;
type ConnectHandler = () => void;

/**
 * Unix domain socket server for bidirectional JSON-RPC communication.
 */
export class SocketServer {
  private conn: Deno.UnixConn | null = null;
  private buffer = "";
  private pendingCalls = new Map<string, PendingCall>();
  private requestHandler: RequestHandler | null = null;
  private connectHandler: ConnectHandler | null = null;
  private callIdCounter = 0;
  private writeQueue: Uint8Array[] = [];
  private writeLock: Promise<void> | null = null;

  /**
   * Set the handler for incoming requests from Node.js.
   */
  setRequestHandler(handler: RequestHandler): void {
    this.requestHandler = handler;
  }

  /**
   * Set the handler for when a client connects.
   */
  setConnectHandler(handler: ConnectHandler): void {
    this.connectHandler = handler;
  }

  /**
   * Start listening on the Unix socket.
   */
  async listen(socketPath: string): Promise<void> {
    // Remove existing socket file if it exists
    try {
      await Deno.remove(socketPath);
    } catch {
      // Ignore - file may not exist
    }

    const listener = Deno.listen({ transport: "unix", path: socketPath });
    logger.info(`Listening on ${socketPath}`);

    // Accept connections (only expecting one from Node.js)
    for await (const conn of listener) {
      this.handleConnection(conn as Deno.UnixConn);
    }
  }

  /**
   * Handle an incoming connection.
   */
  private async handleConnection(conn: Deno.UnixConn): Promise<void> {
    this.conn = conn;
    this.writeQueue = [];
    this.writeLock = null;
    // Notify that a client connected
    if (this.connectHandler) {
      this.connectHandler();
    }

    const decoder = new TextDecoder();
    const buf = new Uint8Array(4096);

    try {
      while (true) {
        const n = await conn.read(buf);
        if (n === null) {
          logger.info("Connection closed");
          break;
        }

        this.buffer += decoder.decode(buf.subarray(0, n));
        this.processBuffer();
      }
    } catch (error) {
      logger.error("Connection error:", error);
    } finally {
      this.conn = null;
    }
  }

  /**
   * Process buffered data, extracting complete JSON messages.
   */
  private processBuffer(): void {
    const lines = this.buffer.split("\n");

    // Keep the last incomplete line in the buffer
    this.buffer = lines.pop() || "";

    for (const line of lines) {
      if (line.trim() === "") continue;

      try {
        const message = JSON.parse(line);
        this.handleMessage(message);
      } catch (error) {
        logger.error("Failed to parse message:", error, "Line:", line);
      }
    }
  }

  /**
   * Handle a parsed JSON-RPC message.
   */
  private handleMessage(message: unknown): void {
    if (isJsonRpcResponse(message)) {
      // Response to a call we made
      this.handleResponse(message);
    } else if (isJsonRpcRequest(message)) {
      // Request from Node.js
      this.handleRequest(message);
    } else {
      logger.warn("Unknown message format:", message);
    }
  }

  /**
   * Handle a response to a service call we made.
   */
  private handleResponse(response: JsonRpcResponse): void {
    const pending = this.pendingCalls.get(response.id);
    if (!pending) {
      logger.warn("Received response for unknown call:", response.id);
      return;
    }

    clearTimeout(pending.timeoutId);
    this.pendingCalls.delete(response.id);

    if (response.error) {
      const error = new Error(response.error.message);
      const ext = error as Error & {
        code?: number;
        data?: unknown;
        errorType?: string;
        details?: Record<string, unknown>;
      };
      ext.code = response.error.code;
      ext.data = response.error.data;
      // Propagate service error type from Node.js JSON-RPC data
      const data = response.error.data as Record<string, unknown> | undefined;
      if (data && typeof data.errorType === "string") {
        ext.errorType = data.errorType;
        ext.details = data.details as Record<string, unknown> | undefined;
      }
      pending.reject(error);
    } else {
      pending.resolve(response.result);
    }
  }

  /**
   * Handle a request from Node.js.
   */
  private async handleRequest(request: JsonRpcRequest): Promise<void> {
    if (!this.requestHandler) {
      logger.error("No request handler registered");
      this.sendResponse(
        createErrorResponse(request.id, JSON_RPC_ERRORS.INTERNAL_ERROR, "No handler registered"),
      );
      return;
    }

    try {
      const result = await this.requestHandler(request.method, request.params, request.id);
      this.sendResponse(createResponse(request.id, result));
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const data = error instanceof Error ? { stack: error.stack } : undefined;
      this.sendResponse(
        createErrorResponse(request.id, JSON_RPC_ERRORS.INTERNAL_ERROR, message, data),
      );
    }
  }

  /**
   * Send a request to Node.js and wait for response.
   */
  async sendRequest(method: string, params: unknown): Promise<unknown> {
    if (!this.conn) {
      throw new Error("Not connected to Node.js");
    }

    const id = `deno-${++this.callIdCounter}-${Date.now()}`;

    return new Promise((resolve, reject) => {
      const timeoutId = setTimeout(() => {
        this.pendingCalls.delete(id);
        reject(new Error(`Service call timeout: ${method}`));
      }, SERVICE_CALL_TIMEOUT_MS);

      this.pendingCalls.set(id, { resolve, reject, timeoutId });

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
   * Send a notification to Node.js (no response expected).
   */
  sendNotification(method: string, params: unknown): void {
    if (!this.conn) {
      logger.warn("Cannot send notification - not connected");
      return;
    }

    this.send(createNotification(method, params));
  }

  /**
   * Send a response to a request from Node.js.
   */
  private sendResponse(response: JsonRpcResponse): void {
    if (!this.conn) {
      logger.warn("Cannot send response - not connected");
      return;
    }

    this.send(response);
  }

  /**
   * Send a JSON message over the socket.
   * Uses a queue with single consumer to prevent concurrent writes from interleaving data.
   */
  private send(message: JsonRpcRequest | JsonRpcResponse | JsonRpcNotification): void {
    if (!this.conn) return;

    const encoder = new TextEncoder();
    const data = encoder.encode(`${JSON.stringify(message)}\n`);

    // Add to queue and start processing if not already running
    this.writeQueue.push(data);
    this.processWriteQueue();
  }

  /**
   * Process the write queue serially.
   * Only one instance of this runs at a time due to the lock.
   */
  private processWriteQueue(): void {
    if (this.writeLock || !this.conn) return;

    const conn = this.conn;

    this.writeLock = (async () => {
      while (this.writeQueue.length > 0) {
        const data = this.writeQueue.shift()!;
        try {
          // Write all bytes (conn.write may not write everything in one call)
          let written = 0;
          while (written < data.length) {
            written += await conn.write(data.subarray(written));
          }
        } catch (error) {
          logger.error("Failed to send message:", error);
        }
      }
      this.writeLock = null;
    })();
  }

  /**
   * Close the connection.
   */
  close(): void {
    if (this.conn) {
      this.conn.close();
      this.conn = null;
    }

    // Reject all pending calls
    for (const [_id, pending] of this.pendingCalls) {
      clearTimeout(pending.timeoutId);
      pending.reject(new Error("Connection closed"));
    }
    this.pendingCalls.clear();
  }
}
