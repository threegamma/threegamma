import Color from "color";

/**
 * Determines the optimal text color (black or white) based on the background color
 * using WCAG contrast ratio calculations
 */
export function getContrastTextColor(backgroundColor: string): string {
  try {
    const color = Color(backgroundColor);
    const luminance = color.luminosity();

    // If luminance is greater than 0.5, use dark text, otherwise use light text
    // This follows WCAG guidelines for contrast ratios
    return luminance > 0.5 ? "#000000" : "#FFFFFF";
  } catch {
    // Default to black text if color parsing fails
    return "#000000";
  }
}

/**
 * Get the dominant color from a gradient or complex background
 * For gradients, we'll use the first color mentioned
 */
export function extractPrimaryColor(className: string): string {
  // Extract Tailwind color classes
  const colorMatches = className.match(/(?:from-|to-|bg-)(\w+)-(\d+)/g);

  if (!colorMatches || colorMatches.length === 0) {
    return "#FFFFFF"; // Default to white
  }

  // Get the first color (usually the "from" color in gradients)
  const firstColor = colorMatches[0];
  const [, colorName, shade] = firstColor.match(/(?:from-|to-|bg-)(\w+)-(\d+)/) || [];

  // Map Tailwind colors to rough hex values
  // This is a simplified mapping - in production you might want to use the actual Tailwind color palette
  const colorMap: Record<string, Record<string, string>> = {
    green: {
      "700": "#15803d",
      "800": "#166534",
      "900": "#14532d",
    },
    amber: {
      "50": "#fffbeb",
      "100": "#fef3c7",
      "200": "#fde68a",
    },
    slate: {
      "700": "#334155",
      "800": "#1e293b",
      "900": "#0f172a",
    },
    gray: {
      "50": "#f9fafb",
      "100": "#f3f4f6",
    },
  };

  return colorMap[colorName]?.[shade] || "#FFFFFF";
}
