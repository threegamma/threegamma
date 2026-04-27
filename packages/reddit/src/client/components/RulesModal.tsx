import { useEffect, useRef } from "react";

interface RulesModalProps {
  isOpen: boolean;
  onClose: () => void;
  gameTitle: string;
  gameRules: {
    overview: string;
    goal: string;
    gameplay: string[];
    end: string;
  };
}

/**
 * Modal displaying game rules in a mobile-friendly format.
 * Styled to match the mweb renderer theme with the header color as accent.
 */
export function RulesModal({
  isOpen,
  onClose,
  gameTitle,
  gameRules,
}: RulesModalProps) {
  const modalRef = useRef<HTMLDivElement>(null);

  // Close on escape key
  useEffect(() => {
    if (!isOpen) return;

    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };

    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [isOpen, onClose]);

  // Prevent body scroll when modal is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div className="fixed inset-0 bg-black/60 z-50" onClick={onClose} />

      {/* Modal */}
      <div
        ref={modalRef}
        className="fixed inset-x-4 top-8 bottom-8 z-50 flex flex-col bg-white rounded-2xl shadow-2xl overflow-hidden"
      >
        {/* Hero section with gradient overlay */}
        <div className="relative h-48 shrink-0" style={{ backgroundColor: "var(--game-header)" }}>
          {/* Decorative gradient overlay - gives depth to the solid color */}
          <div
            className="absolute inset-0"
            style={{
              background: "linear-gradient(135deg, color-mix(in srgb, var(--game-header) 93%, transparent) 0%, color-mix(in srgb, var(--game-header) 53%, transparent) 50%, color-mix(in srgb, var(--game-header) 80%, transparent) 100%)",
            }}
          />

          {/* Decorative shapes */}
          <div className="absolute inset-0 overflow-hidden">
            <div
              className="absolute -top-12 -right-12 w-48 h-48 rounded-full opacity-20"
              style={{ backgroundColor: "white" }}
            />
            <div
              className="absolute bottom-4 left-8 w-24 h-24 rounded-full opacity-10"
              style={{ backgroundColor: "white" }}
            />
          </div>

          {/* Close button */}
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 left-4 w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center transition-colors z-10"
          >
            <svg
              className="w-5 h-5 text-white"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>

          {/* Game title overlay */}
          <div className="absolute bottom-0 left-0 right-0 p-6 z-10">
            <h2 className="text-2xl font-bold text-white">{gameTitle}</h2>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Goal section */}
          <section>
            <h3 className="text-lg font-semibold text-slate-900 mb-2">Goal</h3>
            <p className="text-slate-600">{gameRules.goal}</p>
          </section>

          {/* Gameplay section */}
          <section>
            <h3 className="text-lg font-semibold text-slate-900 mb-2">Gameplay</h3>
            <ul className="space-y-2">
              {gameRules.gameplay.map((step, index) => (
                <li key={index} className="flex items-start gap-2 text-slate-600">
                  <span className="w-1.5 h-1.5 rounded-full shrink-0 mt-2 bg-black" />
                  <span>{step}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* End section */}
          <section>
            <h3 className="text-lg font-semibold text-slate-900 mb-2">End</h3>
            <p className="text-slate-600">{gameRules.end}</p>
          </section>
        </div>

        {/* Footer with action button */}
        <div className="shrink-0 p-4 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="w-full py-3 rounded-xl font-semibold text-white transition-opacity hover:opacity-90"
            style={{ backgroundColor: "var(--game-button)" }}
          >
            Got it!
          </button>
        </div>
      </div>
    </>
  );
}
