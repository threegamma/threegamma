import { describe, expect, it } from "vitest";
import { parseComponentSource } from "./components";

describe("parseComponentSource", () => {
  describe("inline style token extraction", () => {
    it("extracts direct var(--game-*) from style props", () => {
      const map = parseComponentSource(`
        export function MyButton() {
          return (
            <button style={{ color: "var(--game-text)", backgroundColor: "var(--game-background)" }}>
              Click
            </button>
          );
        }
      `);

      const entry = map.get("MyButton")?.get("");
      expect(entry).toBeTruthy();
      expect(entry!.textClasses).toContain("text-game-text");
      expect(entry!.bgClasses).toContainEqual({ name: "bg-game-background", opacity: 100 });
    });

    it("extracts var(--game-*) from nullish coalescing fallback", () => {
      const map = parseComponentSource(`
        export function KeyButton({ textColor, backgroundColor }: { textColor?: string; backgroundColor?: string }) {
          return (
            <button style={{
              color: textColor ?? "var(--game-text)",
              backgroundColor: backgroundColor ?? "var(--game-background)",
            }}>
              Key
            </button>
          );
        }
      `);

      const entry = map.get("KeyButton")?.get("");
      expect(entry).toBeTruthy();
      expect(entry!.textClasses).toContain("text-game-text");
      expect(entry!.bgClasses).toContainEqual({ name: "bg-game-background", opacity: 100 });
    });

    it("extracts var(--game-*) from logical OR fallback", () => {
      const map = parseComponentSource(`
        export function KeyButton({ textColor }: { textColor?: string }) {
          return (
            <button style={{ color: textColor || "var(--game-contrast)" }}>
              Key
            </button>
          );
        }
      `);

      const entry = map.get("KeyButton")?.get("");
      expect(entry).toBeTruthy();
      expect(entry!.textClasses).toContain("text-game-contrast");
    });

    it("extracts both branches of ternary in style props", () => {
      const map = parseComponentSource(`
        export function Display({ hasValue }: { hasValue: boolean }) {
          return (
            <span style={{
              color: hasValue ? "var(--game-text)" : "var(--game-text-muted)",
            }}>
              text
            </span>
          );
        }
      `);

      const entry = map.get("Display")?.get("");
      expect(entry).toBeTruthy();
      expect(entry!.textClasses).toContain("text-game-text");
      expect(entry!.textClasses).toContain("text-game-text-muted");
    });

    it("ignores non-game var() references", () => {
      const map = parseComponentSource(`
        export function Thing() {
          return (
            <div style={{ color: "var(--custom-color)", backgroundColor: "red" }}>
              text
            </div>
          );
        }
      `);

      const entry = map.get("Thing")?.get("");
      expect(entry).toBeUndefined();
    });

    it("ignores non-color CSS properties", () => {
      const map = parseComponentSource(`
        export function Thing() {
          return (
            <div style={{ border: "1px solid var(--game-border)", padding: "10px" }}>
              text
            </div>
          );
        }
      `);

      const entry = map.get("Thing")?.get("");
      expect(entry).toBeUndefined();
    });

    it("pairs bg and text from the same style object", () => {
      const map = parseComponentSource(`
        export function MyKey() {
          return (
            <button style={{
              backgroundColor: "var(--game-background)",
              color: "var(--game-text)",
            }}>
              A
            </button>
          );
        }
      `);

      const entry = map.get("MyKey")?.get("");
      expect(entry).toBeTruthy();
      expect(entry!.bgClasses.length).toBeGreaterThan(0);
      expect(entry!.textClasses.length).toBeGreaterThan(0);
    });

    it("marks bg-only style objects as allBgClasses without pairing", () => {
      const map = parseComponentSource(`
        export function Container() {
          return (
            <div style={{ backgroundColor: "var(--game-primary)" }}>
              <span style={{ color: "var(--game-contrast)" }}>text</span>
            </div>
          );
        }
      `);

      const entry = map.get("Container")?.get("");
      expect(entry).toBeTruthy();
      expect(entry!.allBgClasses).toContainEqual({ name: "bg-game-primary", opacity: 100 });
      expect(entry!.textClasses).toContain("text-game-contrast");
    });
  });

  describe("merged static + inline extraction", () => {
    it("merges Tailwind classes with inline style tokens", () => {
      const map = parseComponentSource(`
        export function Hybrid() {
          return (
            <div className="bg-game-primary text-game-contrast">
              <span style={{ color: "var(--game-text-muted)" }}>subtitle</span>
            </div>
          );
        }
      `);

      const entry = map.get("Hybrid")?.get("");
      expect(entry).toBeTruthy();
      expect(entry!.textClasses).toContain("text-game-contrast");
      expect(entry!.textClasses).toContain("text-game-text-muted");
      expect(entry!.bgClasses).toContainEqual({ name: "bg-game-primary", opacity: 100 });
    });
  });

  describe("static class extraction (existing behavior)", () => {
    it("extracts Tailwind game-* classes from className strings", () => {
      const map = parseComponentSource(`
        export function Badge() {
          return (
            <div className="bg-game-primary text-game-contrast px-2">
              badge
            </div>
          );
        }
      `);

      const entry = map.get("Badge")?.get("");
      expect(entry).toBeTruthy();
      expect(entry!.bgClasses).toContainEqual({ name: "bg-game-primary", opacity: 100 });
      expect(entry!.textClasses).toContain("text-game-contrast");
    });

    it("returns nothing for components without game-* classes or inline styles", () => {
      const map = parseComponentSource(`
        export function Plain() {
          return <div className="flex p-4">plain</div>;
        }
      `);

      expect(map.has("Plain")).toBe(false);
    });
  });

  describe("keyboard-like pattern", () => {
    it("extracts tokens from a KeyButton-like component with fallback defaults", () => {
      const map = parseComponentSource(`
        interface KeyButtonProps {
          children: React.ReactNode;
          onClick: () => void;
          backgroundColor?: string;
          textColor?: string;
        }

        export function KeyButton({ children, onClick, backgroundColor, textColor }: KeyButtonProps) {
          return (
            <button
              onClick={onClick}
              className="flex items-center justify-center"
              style={{
                backgroundColor: backgroundColor ?? "var(--game-background)",
                color: textColor ?? "var(--game-text)",
                border: "1px solid var(--game-border)",
              }}
            >
              {children}
            </button>
          );
        }

        export function KeyboardDisplay({ value, placeholder }: { value: string; placeholder?: string }) {
          return (
            <div style={{ backgroundColor: "var(--game-background)" }}>
              <span style={{ color: value ? "var(--game-text)" : "var(--game-text-muted)" }}>
                {value || placeholder}
              </span>
            </div>
          );
        }
      `);

      const keyButton = map.get("KeyButton")?.get("");
      expect(keyButton).toBeTruthy();
      expect(keyButton!.textClasses).toContain("text-game-text");
      expect(keyButton!.bgClasses).toContainEqual({ name: "bg-game-background", opacity: 100 });

      const display = map.get("KeyboardDisplay")?.get("");
      expect(display).toBeTruthy();
      expect(display!.textClasses).toContain("text-game-text");
      expect(display!.textClasses).toContain("text-game-text-muted");
      expect(display!.allBgClasses).toContainEqual({ name: "bg-game-background", opacity: 100 });
    });
  });
});
