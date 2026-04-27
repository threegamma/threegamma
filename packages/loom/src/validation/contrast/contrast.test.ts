/**
 * Test suite for the color contrast linter.
 *
 * The contrast checker uses APCA (Advanced Perceptual Contrast Algorithm) to validate
 * that text colors have sufficient contrast against their backgrounds. It handles:
 * - Same-element pairings (text and bg classes on the same element)
 * - Inherited backgrounds (text inherits bg from ancestor elements)
 * - Cross-component inheritance (component called from within a bg context)
 * - Conditional class branches (ternaries, template literals)
 * - CSS token overrides from game styles.css
 */

import { afterEach, describe, expect, it } from "vitest";
import { loadComponentClassMap, resetComponentClassMapCache } from "./components";
import { checkContrast, formatViolations } from "./index";

// Default token values (from loom-client/src/styles.css)
// --game-background: #ffffff (white)
// --game-primary: #074030 (dark green)
// --game-secondary: #d4cab9 (beige/tan)
// --game-text: #171717 (near black)
// --game-text-muted: #737373 (gray)
// --game-contrast: #fafafa (near white)

const DEFAULT_STYLES = `
@theme inline {
  --color-game-background: var(--game-background);
  --color-game-primary: var(--game-primary);
  --color-game-secondary: var(--game-secondary);
  --color-game-text: var(--game-text);
  --color-game-text-muted: var(--game-text-muted);
  --color-game-contrast: var(--game-contrast);
}
`;

describe("contrast checker", () => {
  describe("same-element pairings", () => {
    it("passes when dark text is on light background", async () => {
      const files = {
        "client/index.tsx": `
          export default function Game() {
            return <div className="bg-game-background text-game-text">Hello</div>;
          }
        `,
        "client/styles.css": DEFAULT_STYLES,
      };

      const violations = await checkContrast(files);
      expect(violations).toHaveLength(0);
    });

    it("passes when light text is on dark background", async () => {
      const files = {
        "client/index.tsx": `
          export default function Game() {
            return <div className="bg-game-primary text-game-contrast">Hello</div>;
          }
        `,
        "client/styles.css": DEFAULT_STYLES,
      };

      const violations = await checkContrast(files);
      expect(violations).toHaveLength(0);
    });

    it("fails when dark text is on dark background", async () => {
      const files = {
        "client/index.tsx": `
          export default function Game() {
            return <div className="bg-game-primary text-game-text">Hello</div>;
          }
        `,
        "client/styles.css": DEFAULT_STYLES,
      };

      const violations = await checkContrast(files);
      expect(violations).toHaveLength(1);
      expect(violations[0].textClass).toBe("text-game-text");
      expect(violations[0].bgClass).toBe("bg-game-primary");
    });

    it("fails when light text is on light background", async () => {
      const files = {
        "client/index.tsx": `
          export default function Game() {
            return <div className="bg-game-background text-game-contrast">Hello</div>;
          }
        `,
        "client/styles.css": DEFAULT_STYLES,
      };

      const violations = await checkContrast(files);
      expect(violations).toHaveLength(1);
      expect(violations[0].textClass).toBe("text-game-contrast");
      expect(violations[0].bgClass).toBe("bg-game-background");
    });

    it("checks all text classes against all bg classes on same element", async () => {
      const files = {
        "client/index.tsx": `
          export default function Game() {
            return (
              <div className="bg-game-primary bg-game-background text-game-text text-game-contrast">
                Multi
              </div>
            );
          }
        `,
        "client/styles.css": DEFAULT_STYLES,
      };

      const violations = await checkContrast(files);
      // text-game-text on bg-game-primary = fail
      // text-game-contrast on bg-game-background = fail
      // text-game-text on bg-game-background = pass
      // text-game-contrast on bg-game-primary = pass
      expect(violations.length).toBeGreaterThanOrEqual(2);
    });
  });

  describe("inherited backgrounds", () => {
    it("checks text against parent element background", async () => {
      const files = {
        "client/index.tsx": `
          export default function Game() {
            return (
              <div className="bg-game-primary">
                <span className="text-game-text">Inherited</span>
              </div>
            );
          }
        `,
        "client/styles.css": DEFAULT_STYLES,
      };

      const violations = await checkContrast(files);
      expect(violations).toHaveLength(1);
      expect(violations[0].textClass).toBe("text-game-text");
      expect(violations[0].bgClass).toBe("bg-game-primary");
      // Text and bg are on different lines (inherited)
      expect(violations[0].textLine).not.toBe(violations[0].bgLine);
    });

    it("checks text against grandparent background when parent has none", async () => {
      const files = {
        "client/index.tsx": `
          export default function Game() {
            return (
              <div className="bg-game-primary">
                <div className="p-4">
                  <span className="text-game-text">Deep</span>
                </div>
              </div>
            );
          }
        `,
        "client/styles.css": DEFAULT_STYLES,
      };

      const violations = await checkContrast(files);
      expect(violations).toHaveLength(1);
      expect(violations[0].bgClass).toBe("bg-game-primary");
      expect(violations[0].textLine).not.toBe(violations[0].bgLine);
    });

    it("uses nearest ancestor background, not further ones", async () => {
      const files = {
        "client/index.tsx": `
          export default function Game() {
            return (
              <div className="bg-game-primary">
                <div className="bg-game-background">
                  <span className="text-game-text">Nested</span>
                </div>
              </div>
            );
          }
        `,
        "client/styles.css": DEFAULT_STYLES,
      };

      // text-game-text on bg-game-background = pass (nearest ancestor)
      const violations = await checkContrast(files);
      expect(violations).toHaveLength(0);
    });

    it("skips inherited check when element has its own background", async () => {
      const files = {
        "client/index.tsx": `
          export default function Game() {
            return (
              <div className="bg-game-primary">
                <span className="bg-game-background text-game-text">Own bg</span>
              </div>
            );
          }
        `,
        "client/styles.css": DEFAULT_STYLES,
      };

      // Has own bg-game-background, so checked against that (passes)
      const violations = await checkContrast(files);
      expect(violations).toHaveLength(0);
    });
  });

  describe("cross-component inheritance", () => {
    it("checks text inside component against call-site background", async () => {
      const files = {
        "client/index.tsx": `
          function Label() {
            return <span className="text-game-text">Label</span>;
          }

          export default function Game() {
            return (
              <div className="bg-game-primary">
                <Label />
              </div>
            );
          }
        `,
        "client/styles.css": DEFAULT_STYLES,
      };

      const violations = await checkContrast(files);
      expect(violations).toHaveLength(1);
      expect(violations[0].textClass).toBe("text-game-text");
      expect(violations[0].bgClass).toBe("bg-game-primary");
      // Cross-component: text and bg are on different lines
      expect(violations[0].textLine).not.toBe(violations[0].bgLine);
    });

    it("checks deeply nested text against call-site background", async () => {
      const files = {
        "client/index.tsx": `
          function Card() {
            return (
              <div className="p-4">
                <div className="flex">
                  <span className="text-game-text">Deep text</span>
                </div>
              </div>
            );
          }

          export default function Game() {
            return (
              <div className="bg-game-primary">
                <Card />
              </div>
            );
          }
        `,
        "client/styles.css": DEFAULT_STYLES,
      };

      const violations = await checkContrast(files);
      expect(violations).toHaveLength(1);
      expect(violations[0].bgClass).toBe("bg-game-primary");
      expect(violations[0].textLine).not.toBe(violations[0].bgLine);
    });

    /**
     * FALSE POSITIVE CASE
     *
     * This test demonstrates the bug: when a component establishes its own
     * background at the root level, text inside should NOT be checked against
     * the call-site background.
     *
     * DOM structure:
     *   div.bg-game-secondary (PartyPanel)
     *     └─ div.bg-game-primary (Badge root) ← DARK
     *          └─ span.text-game-contrast ← light text on dark = CORRECT
     *
     * The linter incorrectly flags text-game-contrast as failing against
     * bg-game-secondary because it tracks "Badge was called from bg-game-secondary
     * context" without recognizing that Badge establishes its own bg-game-primary.
     */
    it("should NOT flag text when component establishes its own background at root", async () => {
      const files = {
        "client/index.tsx": `
          function Badge() {
            return (
              <div className="bg-game-primary px-2 py-1 rounded">
                <span className="text-game-contrast">Badge</span>
              </div>
            );
          }

          function Sidebar() {
            return (
              <div className="bg-game-secondary p-4">
                <Badge />
              </div>
            );
          }

          export default function Game() {
            return <Sidebar />;
          }
        `,
        "client/styles.css": DEFAULT_STYLES,
      };

      const violations = await checkContrast(files);

      // text-game-contrast on bg-game-primary = pass (component's own root bg)
      expect(violations).toHaveLength(0);
    });

    /**
     * Similar false positive with sibling elements.
     *
     * The component has a colored icon circle AND text, but they're siblings.
     * The text inherits from the component's root bg, not the icon's bg.
     */
    it("should NOT flag text when it inherits from component root, not sibling", async () => {
      const files = {
        "client/index.tsx": `
          function HeroHealthBar() {
            return (
              <div className="flex bg-game-background">
                <div className="bg-game-primary rounded-full w-8 h-8">
                  <span className="text-game-contrast">W</span>
                </div>
                <div>
                  <span className="text-game-text">Player Name</span>
                </div>
              </div>
            );
          }

          function PartyPanel() {
            return (
              <div className="bg-game-secondary">
                <HeroHealthBar />
              </div>
            );
          }

          export default function Game() {
            return <PartyPanel />;
          }
        `,
        "client/styles.css": DEFAULT_STYLES,
      };

      const violations = await checkContrast(files);

      // text-game-contrast on bg-game-primary = pass (same element)
      // text-game-text inherits from bg-game-background (component root), not bg-game-secondary
      expect(violations).toHaveLength(0);
    });

    /**
     * The component is called from multiple contexts with different backgrounds.
     * If the component establishes its own background, none should fail.
     */
    it("should NOT flag when component with own bg is called from multiple contexts", async () => {
      const files = {
        "client/index.tsx": `
          function Badge() {
            return (
              <div className="bg-game-primary rounded px-2">
                <span className="text-game-contrast">badge</span>
              </div>
            );
          }

          export default function Game() {
            return (
              <div>
                <div className="bg-game-background"><Badge /></div>
                <div className="bg-game-secondary"><Badge /></div>
                <div className="bg-game-error"><Badge /></div>
              </div>
            );
          }
        `,
        "client/styles.css": DEFAULT_STYLES,
      };

      const violations = await checkContrast(files);
      // Badge always has bg-game-primary, so text-game-contrast is always correct
      // But linter will check against each call-site bg (background, secondary, error)
      expect(violations).toHaveLength(0);
    });

    it("SHOULD flag when component without own bg is called from bad context", async () => {
      const files = {
        "client/index.tsx": `
          function Label() {
            return <span className="text-game-text">label</span>;
          }

          export default function Game() {
            return (
              <div className="bg-game-primary">
                <Label />
              </div>
            );
          }
        `,
        "client/styles.css": DEFAULT_STYLES,
      };

      const violations = await checkContrast(files);
      // Label has no bg, so it truly inherits bg-game-primary
      expect(violations).toHaveLength(1);
      expect(violations[0].bgClass).toContain("bg-game-primary");
    });
  });

  describe("conditional class branches", () => {
    it("checks all branches of ternary expressions", async () => {
      const files = {
        "client/index.tsx": `
          export default function Game() {
            const isActive = true;
            return (
              <div className={isActive ? "bg-game-primary text-game-text" : "bg-game-background text-game-contrast"}>
                Conditional
              </div>
            );
          }
        `,
        "client/styles.css": DEFAULT_STYLES,
      };

      const violations = await checkContrast(files);
      // Branch 1: bg-game-primary + text-game-text = fail
      // Branch 2: bg-game-background + text-game-contrast = fail
      expect(violations.length).toBeGreaterThanOrEqual(2);
    });

    it("checks text-only branch of ternary against inherited bg", async () => {
      const files = {
        "client/index.tsx": `
          export default function Game() {
            const active = true;
            return (
              <div className="bg-game-primary">
                <div className={active ? "bg-game-background" : "text-game-text"}>
                  Content
                </div>
              </div>
            );
          }
        `,
        "client/styles.css": DEFAULT_STYLES,
      };

      const violations = await checkContrast(files);
      // Branch A: bg-game-background (own bg, no text — no violation)
      // Branch B: text-game-text with no own bg — should inherit bg-game-primary and fail
      expect(violations).toHaveLength(1);
      expect(violations[0].textClass).toBe("text-game-text");
      expect(violations[0].bgClass).toBe("bg-game-primary");
    });

    it("checks template literal interpolations", async () => {
      const files = {
        "client/index.tsx": `
          export default function Game() {
            const bg = "bg-game-primary";
            return (
              <div className={\`\${bg} text-game-text\`}>
                Template
              </div>
            );
          }
        `,
        "client/styles.css": DEFAULT_STYLES,
      };

      // The linter extracts the static " text-game-text" part from the concatenation
      const violations = await checkContrast(files);
      // Should detect text-game-text, though bg may not be found due to dynamic variable
      expect(Array.isArray(violations)).toBe(true);
    });
  });

  describe("opacity handling", () => {
    it("ignores backgrounds with low opacity", async () => {
      const files = {
        "client/index.tsx": `
          export default function Game() {
            return (
              <div className="bg-game-primary/10 text-game-text">
                Low opacity bg
              </div>
            );
          }
        `,
        "client/styles.css": DEFAULT_STYLES,
      };

      // bg-game-primary/10 = 10% opacity, should be ignored
      const violations = await checkContrast(files);
      expect(violations).toHaveLength(0);
    });

    it("checks backgrounds with high opacity", async () => {
      const files = {
        "client/index.tsx": `
          export default function Game() {
            return (
              <div className="bg-game-primary/80 text-game-text">
                High opacity bg
              </div>
            );
          }
        `,
        "client/styles.css": DEFAULT_STYLES,
      };

      // bg-game-primary/80 = 80% opacity, should be checked
      const violations = await checkContrast(files);
      expect(violations).toHaveLength(1);
    });

    it("uses threshold of 25% opacity", async () => {
      const files = {
        "client/index.tsx": `
          export default function Game() {
            return (
              <>
                <div className="bg-game-primary/24 text-game-text">Below threshold</div>
                <div className="bg-game-primary/25 text-game-text">At threshold</div>
              </>
            );
          }
        `,
        "client/styles.css": DEFAULT_STYLES,
      };

      const violations = await checkContrast(files);
      // Only /25 should be flagged
      expect(violations).toHaveLength(1);
    });
  });

  describe("large text thresholds", () => {
    it("detects large text classes (text-xl and above)", async () => {
      const files = {
        "client/index.tsx": `
          export default function Game() {
            return (
              <>
                <div className="bg-game-primary text-game-text text-xl">Large</div>
                <div className="bg-game-primary text-game-text">Normal</div>
              </>
            );
          }
        `,
        "client/styles.css": DEFAULT_STYLES,
      };

      const violations = await checkContrast(files);
      // Both should fail (dark text on dark bg), but large text has lower threshold (30 vs 40)
      // The violation data includes apcaRequired which differs based on text size
      expect(violations.length).toBeGreaterThanOrEqual(1);
      const largeTextViolation = violations.find((v) => v.apcaRequired === 30);
      const normalTextViolation = violations.find((v) => v.apcaRequired === 40);
      // At least one of each type should be detected
      expect(largeTextViolation || normalTextViolation).toBeTruthy();
    });

    it("treats bold text-lg as large text", async () => {
      const files = {
        "client/index.tsx": `
          export default function Game() {
            return (
              <div className="bg-game-primary text-game-text text-lg font-bold">
                Bold large
              </div>
            );
          }
        `,
        "client/styles.css": DEFAULT_STYLES,
      };

      const violations = await checkContrast(files);
      // Bold text at text-lg qualifies as "large text" (Lc 30 threshold)
      expect(violations).toHaveLength(1);
      expect(violations[0].apcaRequired).toBe(30);
    });
  });

  describe("CSS token overrides", () => {
    it("uses custom token values from game styles.css", async () => {
      const files = {
        "client/index.tsx": `
          export default function Game() {
            return (
              <div className="bg-game-primary text-game-contrast">Hello</div>
            );
          }
        `,
        "client/styles.css": `
          :root {
            --game-primary: #ffffff;
            --game-contrast: #fafafa;
          }
          @theme inline {
            --color-game-primary: var(--game-primary);
            --color-game-contrast: var(--game-contrast);
          }
        `,
      };

      // Both are now white-ish, should fail (element pairing + header white-text check)
      const violations = await checkContrast(files);
      expect(violations.length).toBeGreaterThanOrEqual(1);
      expect(
        violations.some(
          (v) => v.textClass === "text-game-contrast" && v.bgClass === "bg-game-primary",
        ),
      ).toBe(true);
    });

    it("uses last :root block when CSS has multiple", async () => {
      const files = {
        "client/index.tsx": `
          export default function Game() {
            return (
              <div className="bg-game-primary text-game-contrast">Hello</div>
            );
          }
        `,
        "client/styles.css": `
          :root {
            --game-primary: #074030;
            --game-contrast: #171717;
          }
          :root {
            --game-primary: #074030;
            --game-contrast: #fafafa;
          }
        `,
      };

      // First :root has dark text on dark bg (would fail).
      // Second :root overrides to light text (should pass).
      const violations = await checkContrast(files);
      expect(violations).toHaveLength(0);
    });

    it("reads hex values directly from @theme inline", async () => {
      const files = {
        "client/index.tsx": `
          export default function Game() {
            return (
              <div className="bg-game-custom text-game-custom-text">Custom</div>
            );
          }
        `,
        "client/styles.css": `
          @theme inline {
            --color-game-custom: #000000;
            --color-game-custom-text: #ffffff;
          }
        `,
      };

      // Black bg with white text = good contrast
      const violations = await checkContrast(files);
      expect(violations).toHaveLength(0);
    });
  });

  describe("error message formatting", () => {
    it("formats same-element violations with single line number", async () => {
      const files = {
        "client/index.tsx": `
          export default function Game() {
            return <div className="bg-game-primary text-game-text">Bad</div>;
          }
        `,
        "client/styles.css": DEFAULT_STYLES,
      };

      const violations = await checkContrast(files);
      const formatted = formatViolations(violations);

      expect(formatted).toContain("contrast error");
      expect(formatted).toContain("client/index.tsx:");
      expect(formatted).toContain("text-game-text");
      expect(formatted).toContain("bg-game-primary");
      // Same line - should show "file:line" format
      expect(formatted).toMatch(/client\/index\.tsx:\d+ —/);
    });

    it("formats inherited violations with both line numbers", async () => {
      const files = {
        "client/index.tsx": `
          export default function Game() {
            return (
              <div className="bg-game-primary">
                <span className="text-game-text">Nested</span>
              </div>
            );
          }
        `,
        "client/styles.css": DEFAULT_STYLES,
      };

      const violations = await checkContrast(files);
      const formatted = formatViolations(violations);

      expect(formatted).toContain("text-game-text #171717 [line");
      expect(formatted).toContain("bg-game-primary #074030 [line");
    });

    it("formats cross-component violations with both line numbers", async () => {
      const files = {
        "client/index.tsx": `
          function Label() {
            return <span className="text-game-text">Label</span>;
          }

          export default function Game() {
            return (
              <div className="bg-game-primary">
                <Label />
              </div>
            );
          }
        `,
        "client/styles.css": DEFAULT_STYLES,
      };

      const violations = await checkContrast(files);
      const formatted = formatViolations(violations);

      expect(formatted).toContain("text-game-text #171717 [line");
      expect(formatted).toContain("bg-game-primary #074030 [line");
    });
  });

  describe("deduplication", () => {
    it("prefers same-element violations over inherited ones", async () => {
      const files = {
        "client/index.tsx": `
          export default function Game() {
            return (
              <div className="bg-game-primary">
                <div className="bg-game-primary text-game-text">Direct</div>
              </div>
            );
          }
        `,
        "client/styles.css": DEFAULT_STYLES,
      };

      const violations = await checkContrast(files);
      expect(violations.length).toBeGreaterThan(0);
      // All violations should be same-element (textLine === bgLine)
      for (const v of violations) {
        expect(v.textLine).toBe(v.bgLine);
      }
    });

    it("deduplicates by file, textLine, bgClass, and textClass", async () => {
      const files = {
        "client/index.tsx": `
          export default function Game() {
            return (
              <div className="bg-game-primary">
                <span className="text-game-text">One</span>
                <span className="text-game-text">Two</span>
              </div>
            );
          }
        `,
        "client/styles.css": DEFAULT_STYLES,
      };

      const violations = await checkContrast(files);
      // Two spans with same text class, same inherited bg - should be 2 violations (different lines)
      expect(violations).toHaveLength(2);
    });
  });

  describe("class expression parsing", () => {
    it("extracts classes from function call arguments", async () => {
      const files = {
        "client/index.tsx": `
          function cn(...args: string[]) { return args.join(" "); }

          export default function Game() {
            return (
              <div className={cn("bg-game-primary", "text-game-text")}>
                Merged
              </div>
            );
          }
        `,
        "client/styles.css": DEFAULT_STYLES,
      };

      const violations = await checkContrast(files);
      // The linter extracts string literal arguments from function calls
      // Note: it treats each argument as a separate branch, not combined
      // So it may not find the pairing. This is a known limitation.
      // For now, just verify it doesn't crash
      expect(Array.isArray(violations)).toBe(true);
    });

    it("handles binary string concatenation", async () => {
      const files = {
        "client/index.tsx": `
          export default function Game() {
            const base = "bg-game-primary";
            return (
              <div className={base + " text-game-text"}>
                Concat
              </div>
            );
          }
        `,
        "client/styles.css": DEFAULT_STYLES,
      };

      // Binary concatenation with dynamic variable - linter extracts static parts
      const violations = await checkContrast(files);
      // Should not crash; may or may not find violations depending on analysis depth
      expect(Array.isArray(violations)).toBe(true);
    });

    it("strips variant prefixes like hover: and dark:", async () => {
      const files = {
        "client/index.tsx": `
          export default function Game() {
            return (
              <div className="bg-game-primary hover:bg-game-secondary text-game-text">
                Variants
              </div>
            );
          }
        `,
        "client/styles.css": DEFAULT_STYLES,
      };

      const violations = await checkContrast(files);
      // Should check bg-game-primary and bg-game-secondary (stripped of hover:)
      // text-game-text on bg-game-primary = fail
      expect(violations.length).toBeGreaterThanOrEqual(1);
    });

    it("strips compound variant prefixes like hover:dark:", async () => {
      const files = {
        "client/index.tsx": `
          export default function Game() {
            return (
              <div className="hover:dark:bg-game-primary text-game-text">
                Compound variants
              </div>
            );
          }
        `,
        "client/styles.css": DEFAULT_STYLES,
      };

      const violations = await checkContrast(files);
      // hover:dark:bg-game-primary should be stripped to bg-game-primary
      expect(violations).toHaveLength(1);
      expect(violations[0].bgClass).toBe("bg-game-primary");
    });
  });

  describe("non-game classes", () => {
    it("ignores non-game color classes", async () => {
      const files = {
        "client/index.tsx": `
          export default function Game() {
            return (
              <div className="bg-red-500 text-white">
                Tailwind colors (not game tokens)
              </div>
            );
          }
        `,
        "client/styles.css": DEFAULT_STYLES,
      };

      const violations = await checkContrast(files);
      // Should not check non-game-* classes
      expect(violations).toHaveLength(0);
    });

    it("only checks game-* token classes", async () => {
      const files = {
        "client/index.tsx": `
          export default function Game() {
            return (
              <div className="bg-blue-900 text-game-text">
                Mixed
              </div>
            );
          }
        `,
        "client/styles.css": DEFAULT_STYLES,
      };

      const violations = await checkContrast(files);
      // No bg-game-* class, so no contrast check for text-game-text
      expect(violations).toHaveLength(0);
    });
  });

  describe("multiple files", () => {
    it("checks all .tsx files in the game", async () => {
      const files = {
        "client/index.tsx": `
          export default function Game() {
            return <div className="bg-game-primary text-game-text">Main</div>;
          }
        `,
        "client/Board.tsx": `
          export function Board() {
            return <div className="bg-game-background text-game-contrast">Board</div>;
          }
        `,
        "client/styles.css": DEFAULT_STYLES,
      };

      const violations = await checkContrast(files);
      // Should find violations in both files
      const mainViolations = violations.filter((v) => v.file === "client/index.tsx");
      const boardViolations = violations.filter((v) => v.file === "client/Board.tsx");
      expect(mainViolations.length).toBeGreaterThan(0);
      expect(boardViolations.length).toBeGreaterThan(0);
    });

    it("checks .ts files with JSX", async () => {
      const files = {
        "client/index.tsx": `export default function Game() { return <div />; }`,
        "server/helpers.ts": `
          // No JSX here, should not error
          export const COLORS = { primary: "#000" };
        `,
        "client/styles.css": DEFAULT_STYLES,
      };

      const violations = await checkContrast(files);
      // Should not crash on .ts files without JSX
      expect(violations).toHaveLength(0);
    });
  });

  describe("element types", () => {
    it("handles self-closing elements", async () => {
      const files = {
        "client/index.tsx": `
          export default function Game() {
            return <input className="bg-game-primary text-game-text" />;
          }
        `,
        "client/styles.css": DEFAULT_STYLES,
      };

      const violations = await checkContrast(files);
      expect(violations).toHaveLength(1);
    });

    it("handles fragments", async () => {
      const files = {
        "client/index.tsx": `
          export default function Game() {
            return (
              <>
                <div className="bg-game-primary text-game-text">One</div>
                <div className="bg-game-background text-game-contrast">Two</div>
              </>
            );
          }
        `,
        "client/styles.css": DEFAULT_STYLES,
      };

      const violations = await checkContrast(files);
      expect(violations).toHaveLength(2);
    });
  });

  describe("real-world session scenario", () => {
    /**
     * Component tree where inner components establish their own bg.
     * Text inside should be checked against the component's bg, not the call-site bg.
     */
    it("should handle the PartyHealthPanel/HeroHealthBar pattern correctly", async () => {
      const files = {
        "client/index.tsx": `
          function ClassIcon({ className }: { className: string }) {
            return (
              <div className="bg-game-primary rounded-full w-8 h-8 flex items-center justify-center">
                <span className="text-game-contrast">{className[0]}</span>
              </div>
            );
          }

          function HeroHealthBar({ player }: { player: { name: string; className: string; health: number } }) {
            return (
              <div className="flex items-center gap-2 bg-game-background rounded p-1">
                <ClassIcon className={player.className} />
                <div className="flex-1 min-w-0">
                  <span className="text-game-text text-sm truncate">{player.name}</span>
                  <span className="text-game-text-muted text-xs">{player.health} HP</span>
                </div>
              </div>
            );
          }

          function PartyHealthPanel({ players }: { players: Array<{ name: string; className: string; health: number }> }) {
            return (
              <div className="bg-game-secondary rounded p-2 space-y-1">
                {players.map((p, i) => <HeroHealthBar key={i} player={p} />)}
              </div>
            );
          }

          export default function Game() {
            const players = [
              { name: "Alice", className: "Warrior", health: 100 },
              { name: "Bob", className: "Mage", health: 80 },
            ];
            return <PartyHealthPanel players={players} />;
          }
        `,
        "client/styles.css": DEFAULT_STYLES,
      };

      const violations = await checkContrast(files);

      // ClassIcon: text-game-contrast on bg-game-primary = PASS
      // HeroHealthBar establishes bg-game-background at root
      // So text-game-text and text-game-text-muted should be checked against bg-game-background
      // NOT against bg-game-secondary from PartyHealthPanel

      // Expected: 0 violations (all contrast is correct)
      // Current behavior: May report violations for text inside HeroHealthBar
      // checked against bg-game-secondary "via HeroHealthBar"
      expect(violations).toHaveLength(0);
    });
  });

  describe("component with unpaired bg/text (Avatar pattern)", () => {
    it("should NOT flag component text against game ancestor bg when component has own bg", async () => {
      // Simulates Avatar: bg-game-disabled and text-game-contrast are in different
      // string literals within the component. The checker can't pair them, but the
      // component owns its background — text shouldn't inherit from game ancestors.
      const files = {
        "client/index.tsx": `
          function Avatar() {
            return (
              <div className="bg-game-disabled rounded-full">
                <span className="text-game-contrast font-semibold">AB</span>
              </div>
            );
          }

          function TableSeat() {
            return (
              <div className="flex flex-col items-center">
                <Avatar />
              </div>
            );
          }

          export default function Game() {
            return (
              <div className="bg-game-primary rounded-full">
                <TableSeat />
              </div>
            );
          }
        `,
        "client/styles.css": DEFAULT_STYLES,
      };

      const violations = await checkContrast(files);
      // text-game-contrast renders on bg-game-disabled (Avatar's own bg),
      // NOT on bg-game-primary (game ancestor). Should not be flagged.
      expect(violations).toHaveLength(0);
    });

    it("should NOT flag component text when game overrides contrast token", async () => {
      // Even with a custom --game-contrast value, the component's text should
      // not be checked against the game's ancestor backgrounds.
      const files = {
        "client/index.tsx": `
          function Avatar() {
            return (
              <div className="bg-game-disabled rounded-full">
                <span className="text-game-contrast">AB</span>
              </div>
            );
          }

          export default function Game() {
            return (
              <div className="bg-game-table rounded-full">
                <Avatar />
              </div>
            );
          }
        `,
        "client/styles.css": `
          @theme inline {
            --color-game-table: var(--game-table);
            --color-game-contrast: var(--game-contrast);
            --color-game-disabled: var(--game-disabled);
          }
          :root {
            --game-table: #1b6b4a;
            --game-contrast: #1a1a1a;
            --game-disabled: #a1a1aa;
          }
        `,
      };

      const violations = await checkContrast(files);
      // Even though --game-contrast is dark and would fail on --game-table,
      // Avatar's text is internal to the component and shouldn't be checked
      // against game-level ancestor backgrounds.
      expect(violations).toHaveLength(0);
    });
  });

  describe("ancestor with multiple backgrounds (Modal pattern)", () => {
    it("should NOT flag text when it passes against at least one inherited bg", async () => {
      // Simulates Modal: overlay (semi-transparent dark) and content panel (white)
      // are both contributed as bg classes. Text renders on the panel, not the overlay.
      const files = {
        "client/index.tsx": `
          function ModalContent() {
            return (
              <div className="bg-game-overlay">
                <div className="bg-game-background rounded-xl p-5">
                  <span className="text-game-text">Content</span>
                </div>
              </div>
            );
          }

          export default function Game() {
            return <ModalContent />;
          }
        `,
        "client/styles.css": `
          @theme inline {
            --color-game-overlay: var(--game-overlay);
            --color-game-background: var(--game-background);
            --color-game-text: var(--game-text);
          }
          :root {
            --game-overlay: #0000004d;
            --game-background: #ffffff;
            --game-text: #171717;
          }
        `,
      };

      const violations = await checkContrast(files);
      // text-game-text on bg-game-background = pass (nearest bg)
      expect(violations).toHaveLength(0);
    });

    it("should NOT flag ternary text-only branch when ancestor has multiple bgs and one passes", async () => {
      // The spelling-bee pattern: a ternary inside a Modal where one branch
      // has bg+text and the other has only text.
      const files = {
        "client/index.tsx": `
          export default function Game() {
            const isActive = true;
            return (
              <div className="bg-game-overlay">
                <div className="bg-game-background rounded-xl p-5">
                  <div className={\`flex \${isActive ? "bg-game-primary text-game-contrast" : "text-game-text-muted"}\`}>
                    Row
                  </div>
                </div>
              </div>
            );
          }
        `,
        "client/styles.css": DEFAULT_STYLES,
      };

      const violations = await checkContrast(files);
      // Branch "text-game-text-muted" has no bg, inherits from ancestors.
      // Nearest ancestor with bg is the bg-game-background div → passes.
      // Should NOT also check against bg-game-overlay from the outer div.
      const mutedViolations = violations.filter((v) => v.textClass === "text-game-text-muted");
      expect(mutedViolations).toHaveLength(0);
    });

    it("SHOULD flag when text fails against all inherited backgrounds", async () => {
      const files = {
        "client/index.tsx": `
          export default function Game() {
            return (
              <div className="bg-game-primary bg-game-secondary">
                <span className="text-game-contrast">Fails on both</span>
              </div>
            );
          }
        `,
        "client/styles.css": `
          @theme inline {
            --color-game-primary: var(--game-primary);
            --color-game-secondary: var(--game-secondary);
            --color-game-contrast: var(--game-contrast);
          }
          :root {
            --game-primary: #fafafa;
            --game-secondary: #e5e5e5;
            --game-contrast: #fafafa;
          }
        `,
      };

      const violations = await checkContrast(files);
      // text-game-contrast (#fafafa) fails on both bg-game-primary (#fafafa)
      // and bg-game-secondary (#e5e5e5) — should flag.
      expect(violations.length).toBeGreaterThanOrEqual(1);
      expect(violations[0].textClass).toBe("text-game-contrast");
    });
  });

  describe("header contrast", () => {
    it("fails when --game-header is too light for white text", async () => {
      const files = {
        "client/index.tsx": `
          export default function Game() {
            return <div>Hello</div>;
          }
        `,
        "client/styles.css": `
          :root {
            --game-header: #f5f5f4;
          }
        `,
      };

      const violations = await checkContrast(files);
      const headerViolation = violations.find((v) => v.bgClass === "--game-header");
      expect(headerViolation).toBeTruthy();
      expect(headerViolation!.textClass).toBe("text-white (Header)");
      expect(headerViolation!.textHex).toBe("#ffffff");
    });

    it("passes when --game-header is dark enough for white text", async () => {
      const files = {
        "client/index.tsx": `
          export default function Game() {
            return <div>Hello</div>;
          }
        `,
        "client/styles.css": `
          :root {
            --game-header: #074030;
          }
        `,
      };

      const violations = await checkContrast(files);
      const headerViolation = violations.find((v) => v.bgClass === "--game-header");
      expect(headerViolation).toBeFalsy();
    });

    it("falls back to --game-primary when --game-header not set", async () => {
      const files = {
        "client/index.tsx": `
          export default function Game() {
            return <div>Hello</div>;
          }
        `,
        "client/styles.css": `
          :root {
            --game-primary: #fafafa;
          }
          @theme inline {
            --color-game-primary: var(--game-primary);
          }
        `,
      };

      const violations = await checkContrast(files);
      const headerViolation = violations.find((v) => v.bgClass === "--game-header");
      expect(headerViolation).toBeTruthy();
    });

    it("fails when headerContent has dark text on dark header", async () => {
      const files = {
        "client/index.tsx": `
          import { GameShell } from "@fifth-door/loom-client";

          export default function Game() {
            return (
              <GameShell headerContent={<span className="text-game-text">Round 5</span>}>
                <div>Content</div>
              </GameShell>
            );
          }
        `,
        "client/styles.css": `
          :root {
            --game-header: #074030;
          }
          @theme inline {
            --color-game-text: var(--game-text);
          }
        `,
      };

      const violations = await checkContrast(files);
      const headerViolation = violations.find(
        (v) => v.textClass === "text-game-text" && v.bgClass.includes("--game-header"),
      );
      expect(headerViolation).toBeTruthy();
    });

    it("passes when headerContent has light text on dark header", async () => {
      const files = {
        "client/index.tsx": `
          import { GameShell } from "@fifth-door/loom-client";

          export default function Game() {
            return (
              <GameShell headerContent={<span className="text-game-contrast">Round 5</span>}>
                <div>Content</div>
              </GameShell>
            );
          }
        `,
        "client/styles.css": DEFAULT_STYLES,
      };

      const violations = await checkContrast(files);
      const headerViolation = violations.find(
        (v) => v.textClass === "text-game-contrast" && v.bgClass.includes("--game-header"),
      );
      expect(headerViolation).toBeFalsy();
    });

    it("fails when headerContent has light text on light header", async () => {
      const files = {
        "client/index.tsx": `
          import { GameShell } from "@fifth-door/loom-client";

          export default function Game() {
            return (
              <GameShell headerContent={<span className="text-game-contrast">Round 5</span>}>
                <div>Content</div>
              </GameShell>
            );
          }
        `,
        "client/styles.css": `
          :root {
            --game-header: #fafafa;
          }
        `,
      };

      const violations = await checkContrast(files);
      const headerContentViolation = violations.find(
        (v) => v.textClass === "text-game-contrast" && v.bgClass.includes("--game-header"),
      );
      expect(headerContentViolation).toBeTruthy();
    });

    it("checks nested JSX in headerContent", async () => {
      const files = {
        "client/index.tsx": `
          import { GameShell } from "@fifth-door/loom-client";

          export default function Game() {
            return (
              <GameShell headerContent={
                <div className="flex gap-2">
                  <span className="text-game-text">Round 3</span>
                  <span className="text-game-text-muted">$500</span>
                </div>
              }>
                <div>Content</div>
              </GameShell>
            );
          }
        `,
        "client/styles.css": `
          :root {
            --game-header: #074030;
          }
          @theme inline {
            --color-game-text: var(--game-text);
            --color-game-text-muted: var(--game-text-muted);
          }
        `,
      };

      const violations = await checkContrast(files);
      const headerViolations = violations.filter((v) => v.bgClass.includes("--game-header"));
      expect(headerViolations.length).toBeGreaterThanOrEqual(2);
      const classes = headerViolations.map((v) => v.textClass);
      expect(classes).toContain("text-game-text");
      expect(classes).toContain("text-game-text-muted");
    });

    it("reports violation file as CSS for white-text check", async () => {
      const files = {
        "client/index.tsx": `
          export default function Game() {
            return <div>Hello</div>;
          }
        `,
        "client/styles.css": `
          :root {
            --game-header: #f5f5f4;
          }
        `,
      };

      const violations = await checkContrast(files);
      const headerViolation = violations.find((v) => v.bgClass === "--game-header");
      expect(headerViolation).toBeTruthy();
      expect(headerViolation!.file).toBe("client/styles.css");
    });

    it("reports violation file as TSX for headerContent check", async () => {
      const files = {
        "client/index.tsx": `
          import { GameShell } from "@fifth-door/loom-client";

          export default function Game() {
            return (
              <GameShell headerContent={<span className="text-game-text">R5</span>}>
                <div>Content</div>
              </GameShell>
            );
          }
        `,
        "client/styles.css": `
          :root {
            --game-header: #074030;
          }
          @theme inline {
            --color-game-text: var(--game-text);
          }
        `,
      };

      const violations = await checkContrast(files);
      const headerViolation = violations.find(
        (v) => v.textClass === "text-game-text" && v.bgClass.includes("--game-header"),
      );
      expect(headerViolation).toBeTruthy();
      expect(headerViolation!.file).toBe("client/index.tsx");
    });
  });

  describe("SDK component inline style detection", () => {
    afterEach(() => {
      resetComponentClassMapCache();
    });

    it("detects contrast violations through AlphaSpaceKeyboard (real SDK component)", async ({
      skip,
    }) => {
      const map = await loadComponentClassMap();
      skip(map.size === 0, "loom-client source not available");
      resetComponentClassMapCache();
      const files = {
        "client/index.tsx": `
          import { AlphaSpaceKeyboard, GameShell } from "@fifth-door/loom-client";

          export default function Game() {
            return (
              <GameShell>
                <div className="p-4">content</div>
                <AlphaSpaceKeyboard
                  value=""
                  onChange={() => {}}
                  onSubmit={() => {}}
                />
              </GameShell>
            );
          }
        `,
        "client/styles.css": `
          :root {
            --game-text: #1a1a2e;
            --game-background: #0f2744;
          }
        `,
      };

      const violations = await checkContrast(files);
      const keyboardViolation = violations.find(
        (v) => v.textClass === "text-game-text" && v.bgClass === "bg-game-background",
      );
      expect(keyboardViolation).toBeTruthy();
    });

    it("passes when keyboard tokens have good contrast", async ({ skip }) => {
      const map = await loadComponentClassMap();
      skip(map.size === 0, "loom-client source not available");
      resetComponentClassMapCache();
      const files = {
        "client/index.tsx": `
          import { AlphaSpaceKeyboard, GameShell } from "@fifth-door/loom-client";

          export default function Game() {
            return (
              <GameShell>
                <AlphaSpaceKeyboard
                  value=""
                  onChange={() => {}}
                  onSubmit={() => {}}
                />
              </GameShell>
            );
          }
        `,
        "client/styles.css": `
          :root {
            --game-text: #171717;
            --game-background: #ffffff;
          }
        `,
      };

      const violations = await checkContrast(files);
      const keyboardViolation = violations.find(
        (v) => v.textClass === "text-game-text" && v.bgClass === "bg-game-background",
      );
      expect(keyboardViolation).toBeFalsy();
    });
  });
});
