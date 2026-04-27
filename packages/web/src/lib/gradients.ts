/**
 * Shared gradient styles for consistent theming across the application.
 * Use these in className strings with the cn() utility.
 */

export const gradients = {
  // Purple-Blue gradient - Primary AI/Assistant theme
  purpleBlue: {
    base: "bg-gradient-to-br from-blue-500 via-purple-500 to-purple-600",
    hover: "hover:from-blue-600 hover:via-purple-600 hover:to-purple-700",
    text: "bg-gradient-to-br from-blue-500 via-purple-500 to-purple-600 bg-clip-text text-transparent",
  },
  // Add more gradients as needed
} as const;

/**
 * Gradient-related utilities that work well with gradients
 */
export const gradientEffects = {
  // Shadow effects
  shadow: "shadow-lg hover:shadow-2xl",
  // Scale and transition effects
  scale: "hover:scale-105 transition-all duration-200",
  // Combined effects for buttons
  button: "shadow-lg hover:shadow-2xl hover:scale-105 transition-all duration-200",
} as const;

/**
 * Helper to get a complete gradient button style
 */
export function getGradientButtonClasses(gradient: keyof typeof gradients = "purpleBlue") {
  return `${gradients[gradient].base} ${gradients[gradient].hover} ${gradientEffects.button} border-0`;
}
