import { Icon } from "@iconify/react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BatteryIcon, SignalBarsIcon } from "./StatusBarIcons";

/** Heights in CSS pixels for Chrome browser chrome elements (measured from iOS Chrome) */
export const CHROME_STATUS_BAR_HEIGHT = 50;
export const CHROME_URL_BAR_HEIGHT = 56;
export const CHROME_BOTTOM_BAR_HEIGHT = 80;

/** Chrome gray background color */
export const CHROME_GRAY = "#f2f2f7";

/**
 * Chrome-style status bar component (gray background with dark icons)
 */
export function ChromeStatusBar() {
  return (
    <div
      className="flex items-center justify-between pl-11 pr-6 pt-3"
      style={{ width: "100%", height: CHROME_STATUS_BAR_HEIGHT, backgroundColor: CHROME_GRAY }}
    >
      {/* Time */}
      <div className="text-[16px] font-semibold text-black">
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
        <SignalBarsIcon className="w-[17px] h-[12px] text-black" />
        <Icon icon="ion:wifi" className="w-[16px] h-[16px] text-black" />
        <BatteryIcon className="w-[25px] h-[12px] text-black" />
      </div>
    </div>
  );
}

/**
 * Chrome-style address bar component (gray background with rounded pill)
 */
export function ChromeUrlBar() {
  return (
    <div
      className="flex items-center justify-center px-3"
      style={{
        width: "100%",
        height: CHROME_URL_BAR_HEIGHT,
        backgroundColor: CHROME_GRAY,
        paddingTop: "6px",
        paddingBottom: "10px",
      }}
    >
      {/* URL bar container */}
      <div className="flex-1 flex items-center h-[40px] bg-white rounded-full px-3 gap-2">
        {/* QR/Camera icon on left */}
        <Icon icon="mdi:qrcode-scan" className="w-5 h-5 text-gray-400 shrink-0" />

        {/* URL text in center */}
        <div className="flex-1 flex items-center justify-center text-[15px] text-gray-800 font-normal truncate">
          localhost:3001
        </div>

        {/* Share icon on right */}
        <Icon icon="mdi:share-variant-outline" className="w-5 h-5 text-gray-400 shrink-0" />
      </div>
    </div>
  );
}

/**
 * Chrome-style bottom navigation bar component (gray background with icons)
 */
export function ChromeBottomBar() {
  return (
    <div
      className="flex flex-col"
      style={{
        width: "100%",
        height: CHROME_BOTTOM_BAR_HEIGHT,
        backgroundColor: CHROME_GRAY,
      }}
    >
      {/* Navigation icons row */}
      <div className="flex items-center justify-evenly h-[50px] px-4">
        {/* Back arrow */}
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="text-gray-400 hover:bg-transparent"
        >
          <ChevronLeft className="w-6 h-6" strokeWidth={2} />
        </Button>

        {/* Forward arrow */}
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="text-gray-400 hover:bg-transparent"
        >
          <ChevronRight className="w-6 h-6" strokeWidth={2} />
        </Button>

        {/* Plus/New tab button */}
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="text-gray-500 hover:bg-transparent"
        >
          <Icon icon="mdi:plus" className="w-7 h-7" />
        </Button>

        {/* Tabs indicator (square with number) */}
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="text-gray-500 hover:bg-transparent"
        >
          <div className="w-6 h-6 border-2 border-gray-500 rounded flex items-center justify-center">
            <span className="text-xs font-medium text-gray-500">1</span>
          </div>
        </Button>

        {/* Menu dots */}
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="text-gray-500 hover:bg-transparent"
        >
          <Icon icon="mdi:dots-horizontal" className="w-7 h-7" />
        </Button>
      </div>

      {/* Home indicator bar */}
      <div className="flex items-center justify-center pb-2 pt-1">
        <div className="w-32 h-1 bg-gray-300 rounded-full" />
      </div>
    </div>
  );
}
