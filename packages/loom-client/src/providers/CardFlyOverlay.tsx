import { AnimatePresence, motion } from "framer-motion";
import type React from "react";
import { createContext, useCallback, useContext, useRef, useState } from "react";

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface FlyingCard {
  id: string;
  from: Rect;
  to: Rect;
  content: React.ReactNode;
  onComplete?: () => void;
  fadeOut?: boolean;
}

interface CardFlyContextValue {
  fly: (card: Omit<FlyingCard, "id">) => void;
  registerTarget: (name: string, ref: React.RefObject<HTMLElement | null>) => void;
  getTargetRect: (name: string) => Rect | null;
}

const CardFlyContext = createContext<CardFlyContextValue | null>(null);

export function useCardFly() {
  const ctx = useContext(CardFlyContext);
  if (!ctx) throw new Error("useCardFly must be used within CardFlyProvider");
  return ctx;
}

let flyIdCounter = 0;

export function CardFlyProvider({ children }: { children: React.ReactNode }) {
  const [flying, setFlying] = useState<FlyingCard[]>([]);
  const targets = useRef<Map<string, React.RefObject<HTMLElement | null>>>(new Map());

  const fly = useCallback((card: Omit<FlyingCard, "id">) => {
    const id = `fly-${++flyIdCounter}`;
    setFlying((prev) => [...prev, { ...card, id }]);
  }, []);

  const registerTarget = useCallback((name: string, ref: React.RefObject<HTMLElement | null>) => {
    targets.current.set(name, ref);
  }, []);

  const getTargetRect = useCallback((name: string): Rect | null => {
    const ref = targets.current.get(name);
    if (!ref?.current) return null;
    const r = ref.current.getBoundingClientRect();
    return { x: r.x, y: r.y, width: r.width, height: r.height };
  }, []);

  const handleComplete = useCallback((id: string, onComplete?: () => void) => {
    onComplete?.();
    setFlying((prev) => prev.filter((f) => f.id !== id));
  }, []);

  return (
    <CardFlyContext.Provider value={{ fly, registerTarget, getTargetRect }}>
      {children}
      <AnimatePresence>
        {flying.map((card) => (
          <motion.div
            key={card.id}
            initial={{
              position: "fixed",
              left: card.from.x,
              top: card.from.y,
              width: card.from.width,
              height: card.from.height,
              zIndex: 9999,
              pointerEvents: "none",
              opacity: 1,
            }}
            animate={{
              left: card.to.x,
              top: card.to.y,
              width: card.to.width,
              height: card.to.height,
              opacity: card.fadeOut ? 0 : 1,
            }}
            exit={{ opacity: 0, transition: { duration: 0 } }}
            transition={{
              type: "spring",
              stiffness: 400,
              damping: 30,
              ...(card.fadeOut && { opacity: { duration: 0.25, delay: 0.1 } }),
            }}
            onAnimationComplete={() => handleComplete(card.id, card.onComplete)}
            style={{ position: "fixed", zIndex: 9999, pointerEvents: "none" }}
          >
            {card.content}
          </motion.div>
        ))}
      </AnimatePresence>
    </CardFlyContext.Provider>
  );
}
