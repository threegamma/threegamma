/**
 * Mobile Web Renderer
 *
 * Clean, kind-first architecture mirroring SDK component structure.
 */

// Re-export shared utilities for external consumers
export { extractEmoji, isEmojiFallback } from "../utils";
export { BottomDrawer } from "./components/BottomDrawer";
export { GameMenuDrawer } from "./components/GameMenuDrawer";
export { HowToPlayPanel } from "./components/HowToPlayPanel";
export { PlayerDrawer } from "./components/PlayerDrawer";
export { StartScreen } from "./components/StartScreen";
export { type DailyStats, VictoryScreen } from "./components/VictoryScreen";
export type { RendererErrorHandler } from "./context/RendererConfigContext";
export { useViewportContainer, ViewportContainerContext } from "./context/ViewportContainerContext";
export { DEVICE_PRESETS, type DevicePreset } from "./devicePresets";
