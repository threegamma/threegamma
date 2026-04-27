import { cn } from "../lib/utils";

export type CardSize = "default" | "compact";

export const CARD_DIMENSIONS: Record<CardSize, { width: number; height: number }> = {
  default: { width: 80, height: 112 },
  compact: { width: 56, height: 78 },
};

export interface CardProps {
  /** Content to show on the front face */
  front?: React.ReactNode;
  /** Content to show on the back face */
  back?: React.ReactNode;
  /** When true, shows the back face instead of front */
  faceDown?: boolean;
  /** Raw children — use instead of front/back for full control */
  children?: React.ReactNode;
  size?: CardSize;
  playable?: boolean;
  onClick?: () => void;
  className?: string;
}

/**
 * Card wrapper that sets size and handles playable state.
 * Use front/back/faceDown for standard two-sided cards,
 * or children for full control over content.
 */
export function Card({
  front,
  back,
  faceDown,
  children,
  size = "default",
  playable,
  onClick,
  className,
}: CardProps) {
  const { width, height } = CARD_DIMENSIONS[size];

  return (
    <div
      role={playable ? "button" : undefined}
      tabIndex={playable ? 0 : undefined}
      onClick={playable ? onClick : undefined}
      style={{ width, height }}
      className={cn(
        "shrink-0 rounded-lg border-3 transition-colors duration-200",
        playable ? "border-game-interactive cursor-pointer" : "border-transparent",
        className,
      )}
    >
      {children ?? (faceDown ? back : front)}
    </div>
  );
}

export interface CardFallbackProps {
  className?: string;
}

/**
 * Placeholder that fills its parent Card when no image is available.
 */
export function CardFallback({ className }: CardFallbackProps) {
  return <div className={cn("w-full h-full rounded-md bg-game-secondary", className)} />;
}

export interface EmptyCardSlotProps {
  size?: CardSize;
  className?: string;
}

/**
 * Dashed placeholder showing where a card can go.
 * Stands alone (not inside Card), so it needs its own size.
 */
export function EmptyCardSlot({ size = "default", className }: EmptyCardSlotProps) {
  const { width, height } = CARD_DIMENSIONS[size];
  return (
    <div
      className={cn("rounded-md border-2 border-dashed border-game-border", className)}
      style={{ width, height }}
    />
  );
}
