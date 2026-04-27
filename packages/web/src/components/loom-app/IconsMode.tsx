import { type IconKey, Icons } from "@fifth-door/loom";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { PageContainer } from "@/components/ui/page-container";
import { ICON_CATEGORIES, ICON_CATEGORY_ORDER } from "./iconCategories";

/** Map icon library prefixes to display names */
const LIBRARY_DISPLAY_NAMES: Record<string, string> = {
  mdi: "MDI",
  "game-icons": "Game Icons",
  "streamline-plump": "Streamline Plump",
  streamline: "Streamline",
  mingcute: "Mingcute",
};

/** Extract the library prefix from an Iconify identifier */
function getIconLibrary(iconIdentifier: string): string {
  const colonIndex = iconIdentifier.indexOf(":");
  if (colonIndex === -1) return "unknown";
  return iconIdentifier.substring(0, colonIndex);
}

/** Get display name for a library prefix */
function getLibraryDisplayName(prefix: string): string {
  return LIBRARY_DISPLAY_NAMES[prefix] || prefix.charAt(0).toUpperCase() + prefix.slice(1);
}

const PRESET_COLORS = [
  { name: "Black", value: "#000000" },
  { name: "Red", value: "#ef4444" },
  { name: "Orange", value: "#f97316" },
  { name: "Yellow", value: "#eab308" },
  { name: "Green", value: "#22c55e" },
  { name: "Blue", value: "#3b82f6" },
  { name: "Purple", value: "#a855f7" },
  { name: "Pink", value: "#ec4899" },
];

/**
 * Displays all available icons from the Icons.ts SDK file, organized by category.
 */
export function IconsMode() {
  const [hoveredIcon, setHoveredIcon] = useState<IconKey | null>(null);
  const [iconColor, setIconColor] = useState("#000000");
  const [searchQuery, setSearchQuery] = useState("");
  const [libraryFilter, setLibraryFilter] = useState<string>("all");

  // Get unique libraries from all icons
  const availableLibraries = useMemo(() => {
    const libraries = new Set<string>();
    for (const iconIdentifier of Object.values(Icons)) {
      libraries.add(getIconLibrary(iconIdentifier));
    }
    return Array.from(libraries).sort();
  }, []);

  const filteredCategories = ICON_CATEGORY_ORDER.map((category) => {
    const iconKeys = ICON_CATEGORIES[category];
    const filtered = iconKeys.filter((iconKey) => {
      const matchesSearch = iconKey.toLowerCase().includes(searchQuery.toLowerCase());
      if (!matchesSearch) return false;

      if (libraryFilter === "all") return true;

      const iconIdentifier = Icons[iconKey];
      const iconLibrary = getIconLibrary(iconIdentifier);
      return iconLibrary === libraryFilter;
    });
    return { category, icons: filtered };
  }).filter((cat) => cat.icons.length > 0);

  return (
    <PageContainer className="min-h-0 max-w-none px-0 py-0">
      <div className={`h-full flex bg-background`}>
        {/* Left sidebar with color picker */}
        <div
          className={`w-20 shrink-0 bg-card border-r border-border p-4 flex flex-col items-center gap-4`}
        >
          <span
            className={`text-xs text-muted-foreground`}
            style={{ writingMode: "vertical-rl", transform: "rotate(180deg)" }}
          >
            Color
          </span>
          <div className="flex flex-col items-center gap-2">
            {PRESET_COLORS.map((preset) => (
              <Button
                key={preset.value}
                type="button"
                variant="outline"
                size="icon"
                onClick={() => setIconColor(preset.value)}
                className={`size-8 rounded-full border-2 p-0 shadow-none transition-transform hover:scale-110 ${
                  iconColor === preset.value ? "scale-110 border-white" : "border-transparent"
                }`}
                style={{ backgroundColor: preset.value }}
                title={preset.name}
                aria-label={preset.name}
              />
            ))}
            <input
              type="color"
              value={iconColor}
              onChange={(e) => setIconColor(e.target.value)}
              className="w-8 h-8 rounded cursor-pointer border-0 bg-transparent"
              title="Custom color"
            />
          </div>
        </div>

        {/* Main content area */}
        <div className="flex-1 overflow-auto p-4 md:p-6 lg:p-8">
          <div className="max-w-5xl mx-auto">
            <h2 className={`text-xl font-heading text-foreground mb-2`}>Icons</h2>

            <div className="mb-6 flex gap-3">
              <input
                type="text"
                placeholder="Search icons..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className={`flex-1 px-4 py-2 rounded-lg border border-border bg-card text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-blue-500`}
              />
              <select
                value={libraryFilter}
                onChange={(e) => setLibraryFilter(e.target.value)}
                className={`px-4 py-2 rounded-lg border border-border bg-card text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer`}
              >
                <option value="all">All Libraries</option>
                {availableLibraries.map((lib) => (
                  <option key={lib} value={lib}>
                    {getLibraryDisplayName(lib)}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-8">
              {filteredCategories.map(({ category, icons }) => (
                <div key={category}>
                  <h3
                    className={`text-sm font-medium text-muted-foreground mb-3 uppercase tracking-wide`}
                  >
                    {category} ({icons.length})
                  </h3>
                  <div className="grid grid-cols-4 gap-3 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10">
                    {icons.map((iconKey) => (
                      <div
                        key={iconKey}
                        className={`flex flex-col items-center gap-2 p-3 rounded-lg transition-colors cursor-default ${
                          hoveredIcon === iconKey ? "bg-primary" : "hover:bg-accent"
                        }`}
                        onMouseEnter={() => setHoveredIcon(iconKey)}
                        onMouseLeave={() => setHoveredIcon(null)}
                      >
                        <Icon
                          icon={iconKey as IconKey}
                          className="w-7 h-7"
                          style={{ color: iconColor }}
                        />
                        <span
                          className={`text-xs text-center truncate w-full text-muted-foreground`}
                        >
                          {iconKey}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
              {filteredCategories.length === 0 && (
                <div className={`text-center py-12 text-muted-foreground`}>
                  No icons found matching "{searchQuery}"
                </div>
              )}
            </div>

            {hoveredIcon && (
              <div
                className={`fixed bottom-6 left-1/2 -translate-x-1/2 px-4 py-2 rounded-lg bg-card border border-border shadow-lg`}
              >
                <code className={`text-sm text-foreground`}>{Icons[hoveredIcon]}</code>
              </div>
            )}
          </div>
        </div>
      </div>
    </PageContainer>
  );
}
