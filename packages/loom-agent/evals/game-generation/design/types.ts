export const DIMENSIONS = [
  "information_clarity",
  "action_affordances",
  "layout_and_space",
  "visual_coherence",
  "thematic_fit",
] as const;

export type Dimension = (typeof DIMENSIONS)[number];

export interface DimensionScore {
  score: number;
  reasoning: string;
}

export interface DesignOutput {
  /** Overall design score (mean of dimensions, normalized 0-1) */
  score: number;
  /** Per-dimension scores (0-10 scale from judge) */
  dimensions: Record<Dimension, DimensionScore>;
  /** Number of screenshots judged */
  screenshotCount: number;
}
