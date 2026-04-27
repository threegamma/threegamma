import { Palette } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover";

interface TableColorPickerProps {
  currentColor: string | null | undefined;
  onColorChange: (color: string | null) => void;
}

interface BrandColor {
  name: string;
  label: string;
  value: string;
}

const BRAND_COLORS: BrandColor[] = [
  { name: "beige", label: "Beige", value: "--brand-accent-beige-hex" },
  { name: "goldenrod", label: "Goldenrod", value: "--brand-secondary-hex" },
  { name: "slateGrey", label: "Slate Grey", value: "--brand-accent-slate-grey-hex" },
  { name: "rosewood", label: "Rosewood", value: "--brand-accent-rosewood-hex" },
  { name: "celadonGreen", label: "Celadon Green", value: "--table-celadon-green-hex" },
  { name: "offWhite", label: "Off White", value: "--table-off-white-hex" },
  { name: "white", label: "White", value: "--brand-white-hex" },
];

// Fallback hex values if CSS custom properties fail to load
const FALLBACK_COLORS: Record<string, string> = {
  beige: "#d4cab9",
  goldenrod: "#e3b77f",
  slateGrey: "#78959c",
  rosewood: "#82605d",
  celadonGreen: "#a8dcab",
  offWhite: "#f2f0ef",
  white: "#ffffff",
};

export function TableColorPicker({ currentColor, onColorChange }: TableColorPickerProps) {
  const [customColor, setCustomColor] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [resolvedColors, setResolvedColors] = useState<BrandColor[]>([]);

  // Read hex values from CSS custom properties on mount
  useEffect(() => {
    const loadColors = () => {
      const rootStyles = getComputedStyle(document.documentElement);

      const colors = BRAND_COLORS.map((color) => {
        let hex = rootStyles.getPropertyValue(color.value).trim();

        // Use fallback if CSS variable is empty or invalid
        if (!hex || !/^#[0-9A-Fa-f]{6}$/i.test(hex)) {
          hex = FALLBACK_COLORS[color.name];
        }
        return { ...color, value: hex };
      });

      setResolvedColors(colors);
    };
    loadColors();
  }, []);

  const handleColorSelect = (hex: string) => {
    // Validate it's a proper hex color before sending
    if (hex && /^#[0-9A-Fa-f]{6}$/i.test(hex)) {
      onColorChange(hex);
    } else {
      console.warn("[TableColorPicker] Invalid hex color:", hex);
    }
  };

  const handleCustomColorSubmit = () => {
    if (customColor && /^#[0-9A-Fa-f]{6}$/.test(customColor)) {
      onColorChange(customColor);
      setCustomColor("");
    }
  };

  const defaultColor = resolvedColors.find((c) => c.name === "beige")?.value || "#d4cab9";
  const ForestHex = resolvedColors.find((c) => c.name === "forest")?.value || "#074030";

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8 border-slate-300 flex-shrink-0"
          title="Change table color"
        >
          <Palette className="w-4 h-4" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-4" align="start">
        <div className="space-y-4">
          <div className="text-sm font-semibold">Table Color</div>

          {/* Preset colors grid */}
          <div className="grid grid-cols-4 gap-2">
            {resolvedColors.map((color) => {
              const isSelected = currentColor?.toUpperCase() === color.value?.toUpperCase();

              return (
                <Button
                  key={color.name}
                  type="button"
                  variant="outline"
                  size="icon"
                  className="group relative size-12 rounded-md border-2 p-0 shadow-none transition-all hover:scale-110"
                  style={{
                    backgroundColor: color.value,
                    borderColor: isSelected ? ForestHex : "#e5e7eb",
                  }}
                  onClick={() => color.value && handleColorSelect(color.value)}
                  title={color.label}
                >
                  {isSelected && (
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="size-3 rounded-full border border-slate-900 bg-white" />
                    </div>
                  )}
                </Button>
              );
            })}
          </div>

          {/* Custom color input */}
          <div className="space-y-2">
            <div className="text-xs text-slate-600">Custom hex color:</div>
            <div className="flex gap-2">
              <Input
                value={customColor}
                onChange={(e) => setCustomColor(e.target.value)}
                placeholder={defaultColor}
                className="text-sm"
                pattern="^#[0-9A-Fa-f]{6}$"
              />
              <Button
                size="sm"
                onClick={handleCustomColorSubmit}
                disabled={!customColor || !/^#[0-9A-Fa-f]{6}$/.test(customColor)}
              >
                Apply
              </Button>
            </div>
          </div>

          {/* Reset button */}
          {currentColor && (
            <Button
              variant="outline"
              size="sm"
              className="w-full"
              onClick={() => handleColorSelect(defaultColor)}
            >
              Reset to Default
            </Button>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
