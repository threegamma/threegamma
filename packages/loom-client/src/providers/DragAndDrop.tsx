import { Feedback } from "@dnd-kit/dom";
import { DragDropProvider, useDraggable as useDraggableBase } from "@dnd-kit/react";
import type React from "react";

export type DragEndEvent = Parameters<
  NonNullable<React.ComponentProps<typeof DragDropProvider>["onDragEnd"]>
>[0];

export type DragStartEvent = Parameters<
  NonNullable<React.ComponentProps<typeof DragDropProvider>["onDragStart"]>
>[0];

export type DragMoveEvent = Parameters<
  NonNullable<React.ComponentProps<typeof DragDropProvider>["onDragMove"]>
>[0];

export type DragOverEvent = Parameters<
  NonNullable<React.ComponentProps<typeof DragDropProvider>["onDragOver"]>
>[0];

export interface DragAndDropProviderProps {
  children: React.ReactNode;
  onDragEnd: (event: DragEndEvent) => void;
  onDragStart?: (event: DragStartEvent) => void;
  onDragMove?: (event: DragMoveEvent) => void;
  onDragOver?: (event: DragOverEvent) => void;
  /** Drop animation config. Default: `null` (no snap-back animation). */
  dropAnimation?: { duration?: number; easing?: string } | null;
}

export function DragAndDropProvider({
  children,
  onDragEnd,
  onDragStart,
  onDragMove,
  onDragOver,
  dropAnimation = null,
}: DragAndDropProviderProps) {
  return (
    <DragDropProvider
      plugins={(defaults) =>
        defaults.map((p) =>
          (p as { plugin?: unknown }).plugin === Feedback || p === Feedback
            ? Feedback.configure({ dropAnimation })
            : p,
        )
      }
      onDragEnd={onDragEnd}
      onDragStart={onDragStart}
      onDragMove={onDragMove}
      onDragOver={onDragOver}
    >
      {children}
    </DragDropProvider>
  );
}

type UseDraggableInput = Parameters<typeof useDraggableBase>[0];
type UseDraggableReturn = ReturnType<typeof useDraggableBase>;

/** Wrapper around `@dnd-kit/react`'s `useDraggable` with `feedback: "move"` as the default. */
export function useDraggable(input: UseDraggableInput): UseDraggableReturn {
  return useDraggableBase({ feedback: "move", ...input });
}
