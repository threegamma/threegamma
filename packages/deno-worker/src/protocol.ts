/**
 * JSON-RPC 2.0 based protocol for Node.js ↔ Deno communication.
 */

import type { GameEvent } from "@fifth-door/loom-events";

/**
 * JSON-RPC 2.0 request structure.
 */
export interface JsonRpcRequest {
  jsonrpc: "2.0";
  id: string;
  method: string;
  params: unknown;
}

/**
 * JSON-RPC 2.0 response structure.
 */
export interface JsonRpcResponse {
  jsonrpc: "2.0";
  id: string;
  result?: unknown;
  error?: JsonRpcError;
}

/**
 * JSON-RPC 2.0 error structure.
 */
export interface JsonRpcError {
  code: number;
  message: string;
  data?: unknown;
}

/**
 * JSON-RPC 2.0 notification (no response expected).
 */
export interface JsonRpcNotification {
  jsonrpc: "2.0";
  method: string;
  params: unknown;
}

// Standard JSON-RPC error codes
export const JSON_RPC_ERRORS = {
  PARSE_ERROR: -32700,
  INVALID_REQUEST: -32600,
  METHOD_NOT_FOUND: -32601,
  INVALID_PARAMS: -32602,
  INTERNAL_ERROR: -32603,
} as const;

// ============================================================================
// Node.js → Deno Messages
// ============================================================================

/**
 * Load a game bundle into the executor.
 */
export interface LoadBundleParams {
  bundlePath: string;
}

export interface LoadBundleResult {
  gameName: string;
}

/**
 * Pre-warm workers with a bundle to eliminate cold start latency.
 */
export interface WarmBundleParams {
  bundlePath: string;
}

export interface WarmBundleResult {
  workersWarmed: number;
}

/**
 * Execute a game action.
 */
export interface ExecuteParams {
  /** Unique execution ID for correlating service callbacks */
  executionId: string;
  action: "onCreate" | "onAction" | "onResign" | "getClientStateAndActions";
  currentPhase?: string;
  serializedState?: Record<string, unknown>;
  isComplete?: boolean;
  args: Record<string, unknown>;
  services: SerializedServiceContext;
}

export interface ExecuteResult {
  success: boolean;
  result?: unknown;
  /** Events emitted during execution (collected locally, not via IPC) */
  events?: GameEvent[];
  error?: {
    message: string;
    stack?: string;
    errorType?: string;
    details?: Record<string, unknown>;
  };
  stats: {
    executionTimeMs: number;
    memoryMb: number;
    // Latency breakdown (all in ms)
    queueWaitMs?: number; // Time waiting for available worker
    bundleLoadMs?: number; // Time to load bundle (0 if already loaded)
    serviceCallMs?: number; // Total time spent on service calls
    serviceCallCount?: number; // Number of service calls made
  };
}

/**
 * Response to a service call made by Deno.
 */
export interface ServiceResponseParams {
  callId: string;
  result?: unknown;
  error?: {
    message: string;
    errorType?: string;
    details?: Record<string, unknown>;
  };
}

// ============================================================================
// Deno → Node.js Messages
// ============================================================================

/**
 * Service call request from Deno to Node.js.
 *
 * All SDK service calls are serialized through this interface and
 * executed on the Node.js side via the CommandExecutor.
 */
export interface ServiceCallParams {
  callId: string;
  /** The JSON-RPC request ID that initiated this execution (for routing service calls back to the correct context) */
  parentRequestId: string;
  /** SDK version for backwards compatibility translation */
  sdkVersion: string;
  service:
    | "content"
    | "playerContent"
    | "llm"
    | "events"
    | "words"
    | "random"
    | "topics"
    | "date"
    | "effects"
    | "images";
  method: string;
  args: unknown[];
  /** Additional context */
  context?: Record<string, unknown>;
}

/**
 * Ready notification sent when Deno worker is initialized.
 */
export interface ReadyParams {
  version: string;
}

// ============================================================================
// Serialized Service Context (matches Node.js ServiceProxy.ts)
// ============================================================================

export interface EffectManifest {
  [key: string]: {
    message?: string;
    [key: string]: unknown;
  };
}

/**
 * Serialized service context passed from Node.js to Deno.
 * All services are proxied via CommandSerializer, so this mainly
 * contains configuration needed by the proxy layer.
 */
export interface SerializedServiceContext {
  /** Effect manifest for the effect service */
  effects: { manifest: EffectManifest };
}

// ============================================================================
// Message Type Guards
// ============================================================================

export function isJsonRpcRequest(msg: unknown): msg is JsonRpcRequest {
  return (
    typeof msg === "object" &&
    msg !== null &&
    (msg as JsonRpcRequest).jsonrpc === "2.0" &&
    typeof (msg as JsonRpcRequest).id === "string" &&
    typeof (msg as JsonRpcRequest).method === "string"
  );
}

export function isJsonRpcResponse(msg: unknown): msg is JsonRpcResponse {
  return (
    typeof msg === "object" &&
    msg !== null &&
    (msg as JsonRpcResponse).jsonrpc === "2.0" &&
    typeof (msg as JsonRpcResponse).id === "string" &&
    ("result" in (msg as JsonRpcResponse) || "error" in (msg as JsonRpcResponse))
  );
}

export function isJsonRpcNotification(msg: unknown): msg is JsonRpcNotification {
  return (
    typeof msg === "object" &&
    msg !== null &&
    (msg as JsonRpcNotification).jsonrpc === "2.0" &&
    typeof (msg as JsonRpcNotification).method === "string" &&
    !("id" in (msg as JsonRpcNotification))
  );
}

// ============================================================================
// Helper Functions
// ============================================================================

export function createRequest(id: string, method: string, params: unknown): JsonRpcRequest {
  return { jsonrpc: "2.0", id, method, params };
}

export function createResponse(id: string, result: unknown): JsonRpcResponse {
  return { jsonrpc: "2.0", id, result };
}

export function createErrorResponse(
  id: string,
  code: number,
  message: string,
  data?: unknown,
): JsonRpcResponse {
  return { jsonrpc: "2.0", id, error: { code, message, data } };
}

export function createNotification(method: string, params: unknown): JsonRpcNotification {
  return { jsonrpc: "2.0", method, params };
}
