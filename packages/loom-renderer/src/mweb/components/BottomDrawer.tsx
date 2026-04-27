import type { ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useViewportContainer } from "../context/ViewportContainerContext";

interface BottomDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  children: ReactNode;
}

/**
 * Shared bottom drawer primitive with slide-up/slide-down animation.
 * Portals to the viewport container when available (for PhoneFrame preview),
 * otherwise portals to document.body (for real mobile).
 */
export function BottomDrawer({ isOpen, onClose, children }: BottomDrawerProps) {
  const [isVisible, setIsVisible] = useState(false);
  const [isAnimatingOut, setIsAnimatingOut] = useState(false);
  const animationTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const viewportContainer = useViewportContainer();

  useEffect(() => {
    if (isOpen) {
      if (animationTimeoutRef.current) {
        clearTimeout(animationTimeoutRef.current);
        animationTimeoutRef.current = null;
      }
      setIsVisible(true);
      setIsAnimatingOut(false);
    } else if (isVisible && !isAnimatingOut) {
      setIsAnimatingOut(true);
      animationTimeoutRef.current = setTimeout(() => {
        setIsVisible(false);
        setIsAnimatingOut(false);
        animationTimeoutRef.current = null;
      }, 250);
    }
  }, [isOpen, isVisible, isAnimatingOut]);

  useEffect(() => {
    return () => {
      if (animationTimeoutRef.current) {
        clearTimeout(animationTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isVisible) return;

    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };

    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [isVisible, onClose]);

  if (!isVisible) return null;

  const animationClass = isAnimatingOut ? "animate-slide-down" : "animate-slide-up";
  const portalTarget = viewportContainer ?? document.body;
  const positionClass = viewportContainer ? "absolute" : "fixed";

  return createPortal(
    <>
      {/* Backdrop */}
      <div
        className={`${positionClass} inset-0 bg-black/50 z-40 transition-opacity duration-200 ${
          isAnimatingOut ? "opacity-0" : "opacity-100"
        }`}
        onClick={onClose}
      />

      {/* Drawer */}
      <div
        className={`${positionClass} bottom-0 left-0 right-0 z-50 bg-white rounded-t-2xl pb-safe flex flex-col ${animationClass}`}
      >
        {children}
      </div>
    </>,
    portalTarget,
  );
}
