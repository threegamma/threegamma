import { Icon } from "@iconify/react";
import { ChevronLeft, ChevronRight, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BatteryIcon, SignalBarsIcon } from "./StatusBarIcons";

/** Heights in CSS pixels for Safari browser chrome elements (measured from iOS Safari) */
export const STATUS_BAR_HEIGHT = 50;
export const SAFARI_URL_BAR_HEIGHT = 70;
export const SAFARI_BOTTOM_BAR_HEIGHT = 95;

interface SafariChromeProps {
  headerColor: string;
}

/**
 * Safari-style iOS status bar component (time, signal, wifi, battery)
 */
export function SafariStatusBar({ headerColor }: SafariChromeProps) {
  return (
    <div
      className="flex items-center justify-between pl-11 pr-6 pt-3"
      style={{ width: "100%", height: STATUS_BAR_HEIGHT, backgroundColor: headerColor }}
    >
      {/* Time */}
      <div className="text-[16px] font-light text-white">
        {new Date()
          .toLocaleTimeString("en-US", {
            hour: "numeric",
            minute: "2-digit",
            hour12: true,
          })
          .replace(/ ?[AP]M$/i, "")}
      </div>

      {/* Right side indicators (cellular, wifi, battery) */}
      <div className="flex items-center gap-[5px]">
        <SignalBarsIcon className="w-[17px] h-[12px] text-white" />
        <Icon icon="ion:wifi" className="w-[16px] h-[16px] text-white" />
        <BatteryIcon className="w-[25px] h-[12px] text-white" />
      </div>
    </div>
  );
}

/**
 * Safari-style address bar component (dark pill/bubble)
 */
export function SafariUrlBar({ headerColor }: SafariChromeProps) {
  return (
    <div
      className="flex items-center justify-center px-2"
      style={{
        width: "100%",
        height: SAFARI_URL_BAR_HEIGHT,
        backgroundColor: headerColor,
        paddingBottom: "5px",
      }}
    >
      {/* Dark pill URL bar */}
      <div className="flex-1 max-w-[95%] flex items-center justify-between h-[43px] bg-black/50 backdrop-blur-xl rounded-[19px] px-3">
        {/* Tabs icon on left */}
        <Icon
          icon="material-symbols:page-menu-ios-outline-rounded"
          className="w-5 h-5 text-white opacity-30"
        />

        {/* URL text in center */}
        <div className="flex-1 flex items-center justify-center text-lg text-white font-light px-2">
          www.fifthdoor.com
        </div>

        {/* Refresh icon on right */}
        <Icon icon="mi:refresh" className="w-5 h-5 text-white opacity-30" />
      </div>
    </div>
  );
}

/**
 * Safari-style bottom navigation bar component (dark pill/bubble)
 */
export function SafariBottomBar({ headerColor }: SafariChromeProps) {
  return (
    <div
      className="flex flex-col items-center justify-center"
      style={{
        width: "100%",
        height: SAFARI_BOTTOM_BAR_HEIGHT,
        backgroundColor: headerColor,
      }}
    >
      {/* Dark pill navigation bar */}
      <div className="flex items-center w-full px-6">
        <div className="flex items-center justify-evenly bg-black/30 backdrop-blur-xl rounded-full h-[44px] w-full">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="text-white opacity-30 hover:bg-transparent hover:text-white"
          >
            <ChevronLeft className="w-6 h-6" strokeWidth={2.5} />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="text-white opacity-30 hover:bg-transparent hover:text-white"
          >
            <ChevronRight className="w-6 h-6" strokeWidth={2.5} />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="text-white opacity-30 hover:bg-transparent hover:text-white"
          >
            <Icon icon="material-symbols:ios-share-rounded" className="w-6 h-6" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="text-white opacity-30 hover:bg-transparent hover:text-white"
          >
            <Icon icon="lets-icons:book-open-alt" className="w-6 h-6" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="text-white opacity-30 hover:bg-transparent hover:text-white"
          >
            <Copy className="w-5 h-5" strokeWidth={2} />
          </Button>
        </div>
      </div>
    </div>
  );
}
