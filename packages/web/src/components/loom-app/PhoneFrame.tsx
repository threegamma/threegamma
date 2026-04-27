import { ViewportContainerContext } from "@fifth-door/loom-renderer";
import React from "react";
import {
  CHROME_BOTTOM_BAR_HEIGHT,
  CHROME_GRAY,
  CHROME_STATUS_BAR_HEIGHT,
  CHROME_URL_BAR_HEIGHT,
  ChromeBottomBar,
  ChromeStatusBar,
  ChromeUrlBar,
} from "./studio/ChromeBrowserChrome";
import {
  SAFARI_BOTTOM_BAR_HEIGHT,
  SAFARI_URL_BAR_HEIGHT,
  SafariBottomBar,
  SafariStatusBar,
  SafariUrlBar,
  STATUS_BAR_HEIGHT,
} from "./studio/SafariBrowserChrome";

export type BrowserType = "safari" | "chrome" | "none";

export function getBrowserChromeHeight(
  showBrowserChrome: boolean,
  browserType: BrowserType,
): number {
  if (!showBrowserChrome || browserType === "none") return 0;
  if (browserType === "safari") {
    return STATUS_BAR_HEIGHT + SAFARI_URL_BAR_HEIGHT + SAFARI_BOTTOM_BAR_HEIGHT;
  }
  if (browserType === "chrome") {
    return CHROME_STATUS_BAR_HEIGHT + CHROME_URL_BAR_HEIGHT + CHROME_BOTTOM_BAR_HEIGHT;
  }
  return 0;
}

interface PhoneFrameProps {
  deviceWidth: number;
  deviceHeight: number;
  showBrowserChrome?: boolean;
  browserType?: BrowserType;
  headerColor?: string;
  children: React.ReactNode;
}

/**
 * Phone-shaped bezel wrapper for desktop display.
 * Scales content to fit the container while maintaining device aspect ratio.
 * All game phases (start screen, gameplay, victory) render inside this frame.
 */
export const PhoneFrame = React.memo(function PhoneFrame({
  deviceWidth,
  deviceHeight,
  showBrowserChrome = false,
  browserType = "safari",
  headerColor,
  children,
}: PhoneFrameProps) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const contentRef = React.useRef<HTMLDivElement>(null);
  const [scale, setScale] = React.useState(1);
  const [contentContainer, setContentContainer] = React.useState<HTMLElement | null>(null);

  React.useEffect(() => {
    setContentContainer(contentRef.current);
  }, []);

  const browserChromeHeight = getBrowserChromeHeight(showBrowserChrome, browserType);

  React.useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const updateScale = () => {
      const padding = 48;
      const availableWidth = container.clientWidth - padding;
      const availableHeight = container.clientHeight - padding;

      if (availableWidth <= 0 || availableHeight <= 0) {
        setScale(0.5);
        return;
      }

      const scaleX = availableWidth / deviceWidth;
      const scaleY = availableHeight / deviceHeight;
      setScale(Math.max(0.1, Math.min(scaleX, scaleY, 1)));
    };

    updateScale();
    const resizeObserver = new ResizeObserver(updateScale);
    resizeObserver.observe(container);
    return () => resizeObserver.disconnect();
  }, [deviceWidth, deviceHeight]);

  const containerStyle: React.CSSProperties = {
    height: "100%",
    width: "100%",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "var(--background)",
    padding: "1.5rem",
  };

  const frameStyle: React.CSSProperties = {
    position: "relative",
    overflow: "hidden",
    flexShrink: 0,
    width: deviceWidth,
    height: deviceHeight,
    display: "flex",
    flexDirection: "column",
    backgroundColor: showBrowserChrome
      ? browserType === "safari"
        ? headerColor
        : browserType === "chrome"
          ? CHROME_GRAY
          : undefined
      : undefined,
    transform: `scale(${scale})`,
    transformOrigin: "center",
    boxSizing: "content-box",
    boxShadow: "0 25px 50px -12px rgb(0 0 0 / 0.25)",
    borderRadius: 44,
    border: "8px solid #1a1a1a",
  };

  const contentStyle: React.CSSProperties = {
    width: "100%",
    height: deviceHeight - browserChromeHeight,
  };

  return (
    <div ref={containerRef} style={{ height: "100%", width: "100%" }}>
      <div style={containerStyle}>
        <div style={frameStyle}>
          {showBrowserChrome && browserType === "safari" && (
            <>
              <SafariStatusBar headerColor={headerColor ?? "#1a1a1a"} />
              <SafariUrlBar headerColor={headerColor ?? "#1a1a1a"} />
            </>
          )}
          {showBrowserChrome && browserType === "chrome" && (
            <>
              <ChromeStatusBar />
              <ChromeUrlBar />
            </>
          )}
          <div ref={contentRef} style={contentStyle} className="relative overflow-hidden">
            <ViewportContainerContext.Provider value={{ container: contentContainer }}>
              {children}
            </ViewportContainerContext.Provider>
          </div>
          {showBrowserChrome && browserType === "safari" && (
            <SafariBottomBar headerColor={headerColor ?? "#1a1a1a"} />
          )}
          {showBrowserChrome && browserType === "chrome" && <ChromeBottomBar />}
        </div>
      </div>
    </div>
  );
});
