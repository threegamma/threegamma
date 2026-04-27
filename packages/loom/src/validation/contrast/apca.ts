/**
 * APCA (Advanced Perceptual Contrast Algorithm) Implementation
 * Based on APCA-W3 specification: https://github.com/Myndex/apca-w3
 *
 * APCA is a perceptual contrast algorithm that models how human vision perceives
 * lightness differences. Unlike WCAG 2.x contrast ratios, APCA accounts for:
 * - Polarity: dark-on-light vs light-on-dark text read differently
 * - Spatial frequency: text size affects perceived contrast
 * - Soft black clamp: very dark colors need special handling
 *
 * The output is Lc (Lightness Contrast), ranging from -108 to +106.
 * Positive = dark text on light background (BoW: Black on White)
 * Negative = light text on dark background (WoB: White on Black)
 */

const APCA_COEFFICIENTS = {
  // sRGB coefficients for luminance (Y) calculation
  Rco: 0.2126729, // Red coefficient
  Gco: 0.7151522, // Green coefficient (highest - human eyes most sensitive to green)
  Bco: 0.072175, // Blue coefficient (lowest)

  // Gamma for sRGB linearization
  mainTRC: 2.4,

  // Exponents for contrast calculation (different for text vs background)
  normBG: 0.56, // Background exponent for normal polarity (BoW)
  normTXT: 0.57, // Text exponent for normal polarity (BoW)
  revBG: 0.62, // Background exponent for reverse polarity (WoB)
  revTXT: 0.65, // Text exponent for reverse polarity (WoB)

  // Soft black clamp: prevents near-black colors from causing divide-by-zero issues
  blkThrs: 0.022, // Black threshold
  blkClmp: Math.SQRT2, // Black clamp exponent

  // Scaling factors
  scaleBoW: 1.14, // Scale for black-on-white
  scaleWoB: 1.14, // Scale for white-on-black

  // Low contrast offsets and clipping
  loBoWoffset: 0.027, // Low contrast offset for BoW
  loWoBoffset: 0.027, // Low contrast offset for WoB
  loClip: 0.1, // Minimum contrast to report (below this = 0)
  deltaYmin: 0.0005, // Minimum luminance difference to calculate
};

/** Parse hex color (#RGB or #RRGGBB) to [R, G, B] values 0-255 */
function hexToRGB(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16),
      parseInt(clean[1] + clean[1], 16),
      parseInt(clean[2] + clean[2], 16),
    ];
  }
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

/**
 * Convert sRGB color to luminance (Y).
 * Applies gamma correction and soft black clamp to handle near-black colors.
 */
function sRGBtoY(rgb: [number, number, number]): number {
  const { Rco, Gco, Bco, mainTRC, blkThrs, blkClmp } = APCA_COEFFICIENTS;

  // Linearize sRGB values (remove gamma encoding)
  const linearize = (val: number) => (val / 255) ** mainTRC;

  // Calculate luminance using weighted RGB coefficients
  const Y = Rco * linearize(rgb[0]) + Gco * linearize(rgb[1]) + Bco * linearize(rgb[2]);

  // Apply soft black clamp for very dark colors
  if (Y < blkThrs) {
    return Y + (blkThrs - Y) ** blkClmp;
  }
  return Y;
}

/**
 * Calculate APCA Lc (Lightness Contrast) between text and background colors.
 *
 * @param textHex - Text color in hex format (#RGB or #RRGGBB)
 * @param bgHex - Background color in hex format
 * @returns Lc value: positive for dark-on-light, negative for light-on-dark
 */
export function calcAPCA(textHex: string, bgHex: string): number {
  const {
    normBG,
    normTXT,
    revBG,
    revTXT,
    scaleBoW,
    scaleWoB,
    loBoWoffset,
    loWoBoffset,
    loClip,
    deltaYmin,
  } = APCA_COEFFICIENTS;

  // Convert colors to luminance
  const Ytxt = sRGBtoY(hexToRGB(textHex));
  const Ybg = sRGBtoY(hexToRGB(bgHex));

  // Colors too similar - no meaningful contrast
  if (Math.abs(Ybg - Ytxt) < deltaYmin) return 0;

  // Polarity determines which formula to use
  if (Ybg > Ytxt) {
    // BoW (Black on White): dark text on light background
    const SAPC = (Ybg ** normBG - Ytxt ** normTXT) * scaleBoW;
    return SAPC < loClip ? 0 : (SAPC - loBoWoffset) * 100;
  } else {
    // WoB (White on Black): light text on dark background
    const SAPC = (Ybg ** revBG - Ytxt ** revTXT) * scaleWoB;
    return SAPC > -loClip ? 0 : (SAPC + loWoBoffset) * 100;
  }
}

/**
 * APCA Lc thresholds for game UI readability.
 *
 * These are minimum absolute Lc values (we use Math.abs on the result):
 * - Lc 45+: Body text, labels, buttons - most game UI falls here
 * - Lc 30+: Large/bold text (18px+ or 14px+ bold) - more forgiving
 *
 * For reference, APCA guidelines recommend Lc 60+ for body text,
 * but games use larger text sizes and bold weights so Lc 40 is sufficient.
 */
export const APCA_LC_NORMAL = 40;
export const APCA_LC_LARGE = 30;
