import { DEVICE_PRESETS, type DevicePreset } from "@fifth-door/loom-renderer";
import { ChevronDown, Monitor } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { BrowserType } from "./IframePreview";

interface DeviceSelectorProps {
  selectedDevice: DevicePreset;
  onDeviceChange: (device: DevicePreset) => void;
  variant?: "toolbar" | "floating";
}

export function DeviceSelector({
  selectedDevice,
  onDeviceChange,
  variant = "toolbar",
}: DeviceSelectorProps) {
  if (variant === "floating") {
    return (
      <div className="flex items-center gap-1.5 bg-black/50 backdrop-blur-sm rounded-lg px-2 py-1.5">
        <Monitor className="w-4 h-4 text-foreground/70" />
        <select
          value={selectedDevice.name}
          onChange={(e) => {
            const device = DEVICE_PRESETS.find((d) => d.name === e.target.value);
            if (device) onDeviceChange(device);
          }}
          className="bg-transparent text-foreground text-xs border-none outline-none cursor-pointer"
        >
          {DEVICE_PRESETS.map((device) => (
            <option key={device.name} value={device.name} className="bg-card">
              {device.name}
            </option>
          ))}
        </select>
      </div>
    );
  }

  // Toolbar variant - custom dropdown to show only name when selected
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="bg-muted font-normal hover:bg-accent"
        >
          <Monitor className="w-4 h-4 text-muted-foreground" />
          <span>{selectedDevice.name}</span>
          <ChevronDown className="w-3 h-3 text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="bg-card border-border">
        {DEVICE_PRESETS.map((device) => (
          <DropdownMenuItem
            key={device.name}
            onClick={() => onDeviceChange(device)}
            className={`cursor-pointer hover:bg-accent ${
              selectedDevice.name === device.name ? "bg-muted" : ""
            }`}
          >
            <span className="text-foreground">{device.name}</span>
            <span className="ml-2 text-muted-foreground text-xs">
              {device.width} × {device.height}
            </span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

interface BrowserTypeSelectorProps {
  browserType: BrowserType;
  onBrowserTypeChange: (type: BrowserType) => void;
  variant?: "toolbar" | "floating";
}

export function BrowserTypeSelector({
  browserType,
  onBrowserTypeChange,
  variant = "toolbar",
}: BrowserTypeSelectorProps) {
  if (variant === "floating") {
    return (
      <div className="flex items-center gap-1.5 bg-black/50 backdrop-blur-sm rounded-lg px-2 py-1.5">
        <select
          value={browserType}
          onChange={(e) => onBrowserTypeChange(e.target.value as BrowserType)}
          className="bg-transparent text-foreground text-xs border-none outline-none cursor-pointer"
          title="Browser chrome type"
        >
          <option value="safari" className="bg-card">
            Safari
          </option>
          <option value="chrome" className="bg-card">
            Chrome
          </option>
          <option value="none" className="bg-card">
            No Browser
          </option>
        </select>
      </div>
    );
  }

  // Toolbar variant
  return (
    <select
      value={browserType}
      onChange={(e) => onBrowserTypeChange(e.target.value as BrowserType)}
      className="bg-muted text-foreground text-sm rounded-md px-2 py-1 border border-border"
      title="Browser chrome type"
    >
      <option value="safari">Safari</option>
      <option value="chrome">Chrome</option>
      <option value="none">No Browser</option>
    </select>
  );
}
