import {
  type ReactBundleToHostMessage as BaseBundleMessage,
  type HostToReactBundleMessage as BaseHostMessage,
  isReactBundleToHostMessage as baseIsReactBundleToHostMessage,
} from "@fifth-door/loom";
import type { InspectedElement } from "./element-inspector";

export type { BaseHostMessage, BaseBundleMessage };

type InitMessage = {
  type: "INIT";
  bundleCode: string;
  matchId: number;
  playerId: number;
  gameTitle?: string;
  assetMap: Record<string, string>;
};

export type HostToReactBundleMessage = InitMessage | BaseHostMessage;

export type ReactBundleToHostMessage =
  | BaseBundleMessage
  | { type: "ELEMENT_INSPECTED"; element: InspectedElement };

export function isReactBundleToHostMessage(msg: unknown): msg is ReactBundleToHostMessage {
  if (baseIsReactBundleToHostMessage(msg)) return true;
  if (!msg || typeof msg !== "object") return false;
  return (msg as { type?: string }).type === "ELEMENT_INSPECTED";
}
