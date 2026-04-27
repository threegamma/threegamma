import type { WorkerProgressEvent } from "../DenoPoolManager";

/**
 * Handler for a single service method call.
 * Args are the positional arguments from the wire protocol.
 * Context provides optional extras like progress callbacks.
 */
export type MethodHandler<TSvc> = (
  args: unknown[],
  svc: TSvc,
  context?: ServiceCallContext,
) => unknown | Promise<unknown>;

/**
 * Optional context passed to method handlers.
 * Extends as needed for services that require extra capabilities.
 */
export interface ServiceCallContext {
  onProgress?: (event: WorkerProgressEvent) => void;
  playerId?: string;
}

/**
 * A method registry maps method name strings to handler functions for a service.
 */
export type MethodRegistry<TSvc> = Record<string, MethodHandler<TSvc>>;

/**
 * Look up a method handler from a registry and call it.
 * Throws if the method is not found.
 */
export function dispatchMethod<TSvc>(
  registry: MethodRegistry<TSvc>,
  serviceName: string,
  method: string,
  args: unknown[],
  svc: TSvc,
  context?: ServiceCallContext,
): unknown | Promise<unknown> {
  const handler = registry[method];
  if (!handler) {
    throw new Error(`Unknown ${serviceName} method: ${method}`);
  }
  return handler(args, svc, context);
}
