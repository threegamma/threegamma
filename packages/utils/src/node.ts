/**
 * Node.js-only utilities.
 * These exports should not be imported in browser/client code.
 */

export { findWorkspaceRoot } from "./findWorkspaceRoot";

export function shellQuote(value: string): string {
  return `'${value.replace(/'/g, `'\"'\"'`)}'`;
}
