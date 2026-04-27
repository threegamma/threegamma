import { useViewportContainer } from "@fifth-door/loom-renderer";
import type { GameDescription } from "@fifth-door/schemas";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";

interface RulesModalProps {
  isOpen: boolean;
  onClose: () => void;
  gameTitle: string;
  gameDescription: GameDescription;
}

export function RulesModal({ isOpen, onClose, gameTitle, gameDescription }: RulesModalProps) {
  const viewportContainer = useViewportContainer();

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        showCloseButton={false}
        container={viewportContainer}
        className="w-full max-w-[calc(100%-3rem)] md:max-w-md p-0 overflow-hidden rounded-2xl bg-white border-0"
      >
        {/* Hero section with gradient overlay */}
        <div className="relative h-30 shrink-0" style={{ backgroundColor: "var(--game-header)" }}>
          {/* Decorative gradient overlay - gives depth to the solid color */}
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(135deg, color-mix(in srgb, var(--game-header) 93%, transparent) 0%, color-mix(in srgb, var(--game-header) 53%, transparent) 50%, color-mix(in srgb, var(--game-header) 80%, transparent) 100%)",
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
          <Button
            type="button"
            onClick={onClose}
            variant="ghost"
            size="icon"
            className="absolute top-4 left-4 z-10 h-8 w-8 rounded-full bg-white/20 text-white hover:bg-white/30 hover:text-white"
          >
            <X className="w-5 h-5 text-white" />
            <span className="sr-only">Close</span>
          </Button>

          {/* Game title overlay */}
          <div className="absolute bottom-0 left-0 right-0 p-6 z-10">
            <h2 className="text-2xl font-display font-bold text-white">{gameTitle}</h2>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 max-h-90">
          {/* Goal section */}
          <section>
            <h3 className="text-lg font-semibold text-slate-900 mb-1">Goal</h3>
            <p className="text-slate-600">{gameDescription.goal}</p>
          </section>

          {/* Gameplay section */}
          <section>
            <h3 className="text-lg font-semibold text-slate-900 mb-1">Gameplay</h3>
            <ul className="space-y-1">
              {gameDescription.gameplay.map((step, index) => (
                <li key={index} className="flex items-start gap-2 text-slate-600">
                  <span className="w-1.5 h-1.5 rounded-full shrink-0 mt-2 bg-black" />
                  <span>{step}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* End section */}
          <section>
            <h3 className="text-lg font-semibold text-slate-900 mb-1">End</h3>
            <p className="text-slate-600">{gameDescription.end}</p>
          </section>
        </div>

        {/* Footer with action button */}
        <div className="shrink-0 p-4 border-t border-slate-100">
          <Button
            type="button"
            onClick={onClose}
            className="w-full rounded-xl py-3 font-semibold text-white hover:opacity-90"
            style={{ backgroundColor: "var(--game-button)", color: "white" }}
          >
            Got it!
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
