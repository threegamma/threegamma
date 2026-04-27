import type { LoomMessageImage } from "@fifth-door/schemas";
import { Crepe } from "@milkdown/crepe";
import { Milkdown, MilkdownProvider, useEditor } from "@milkdown/react";
import { cva } from "class-variance-authority";
import { ChevronDown, ChevronRight, Crosshair, Loader2, X } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import { cn } from "@/lib/utils";
import "@milkdown/crepe/theme/common/style.css";
import "@milkdown/crepe/theme/frame.css";
import "@/styles/milkdown-overrides.css";

// =============================================================================
// BUTTONS
// =============================================================================

const toggleButtonVariants = cva("rounded-lg transition-colors", {
  variants: {
    isActive: {
      true: "bg-primary text-primary-foreground",
      false: "bg-muted text-muted-foreground hover:bg-accent",
    },
    size: {
      sm: "px-3 py-1 text-sm",
      md: "px-4 py-2 text-sm",
    },
  },
  defaultVariants: {
    isActive: false,
    size: "md",
  },
});

interface ToggleButtonProps {
  isActive: boolean;
  onClick: () => void;
  children: ReactNode;
  size?: "sm" | "md";
  className?: string;
}

/**
 * Toggle button for pill-style selection UI (player switcher, game selector, etc.)
 */
export function ToggleButton({
  isActive,
  onClick,
  children,
  size = "md",
  className,
}: ToggleButtonProps) {
  return (
    <Button
      type="button"
      variant="ghost"
      onClick={onClick}
      className={cn("h-auto font-normal", toggleButtonVariants({ isActive, size }), className)}
    >
      {children}
    </Button>
  );
}

const selectButtonVariants = cva("text-left px-3 py-2 rounded-lg text-sm transition-colors", {
  variants: {
    selected: {
      true: "bg-muted text-foreground",
      false: "bg-card text-muted-foreground hover:bg-accent hover:text-foreground",
    },
    fullWidth: {
      true: "w-full",
      false: "",
    },
  },
  defaultVariants: {
    selected: false,
    fullWidth: true,
  },
});

interface SelectButtonProps {
  isSelected?: boolean;
  isActive?: boolean;
  onClick: () => void;
  children: ReactNode;
  fullWidth?: boolean;
  className?: string;
}

/**
 * Full-width selection button for lists (scenario selector, game list in sidebar, etc.)
 */
export function SelectButton({
  isSelected,
  isActive,
  onClick,
  children,
  fullWidth = true,
  className,
}: SelectButtonProps) {
  const selected = isSelected ?? isActive ?? false;

  return (
    <Button
      type="button"
      variant="ghost"
      onClick={onClick}
      className={cn(
        "h-auto justify-start font-normal",
        selectButtonVariants({ selected, fullWidth }),
        className,
      )}
    >
      {children}
    </Button>
  );
}

const tabButtonVariants = cva(
  "flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
  {
    variants: {
      isActive: {
        true: "bg-primary text-primary-foreground",
        false: "bg-muted text-muted-foreground hover:bg-accent",
      },
      disabled: {
        true: "bg-muted text-muted-foreground/50 cursor-not-allowed opacity-50",
        false: "",
      },
    },
    compoundVariants: [
      { disabled: true, isActive: true, class: "bg-muted text-muted-foreground/50" },
    ],
    defaultVariants: {
      isActive: false,
      disabled: false,
    },
  },
);

interface TabButtonProps {
  isActive: boolean;
  onClick: () => void;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
  disabled?: boolean;
}

/**
 * Tab-style toggle button for view mode switching.
 */
export function TabButton({
  isActive,
  onClick,
  icon,
  children,
  className,
  disabled = false,
}: TabButtonProps) {
  return (
    <Button
      type="button"
      variant="ghost"
      onClick={onClick}
      disabled={disabled}
      className={cn("h-auto", tabButtonVariants({ isActive, disabled }), className)}
    >
      {icon}
      {children}
    </Button>
  );
}

// =============================================================================
// FORM INPUTS
// =============================================================================

interface TextInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  onKeyDown?: (e: React.KeyboardEvent) => void;
  rows?: number;
  className?: string;
}

/**
 * Styled textarea input.
 */
export function TextInput({
  value,
  onChange,
  placeholder,
  disabled,
  onKeyDown,
  rows = 1,
  className = "",
}: TextInputProps) {
  return (
    <textarea
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={onKeyDown}
      placeholder={placeholder}
      rows={rows}
      disabled={disabled}
      className={`bg-card border border-border rounded-lg px-4 py-3 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none ${className}`}
      style={{ fieldSizing: "content" } as React.CSSProperties}
    />
  );
}

interface SelectInputProps {
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
  disabled?: boolean;
}

/**
 * Styled select dropdown.
 */
export function SelectInput({ value, onChange, options, disabled }: SelectInputProps) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      disabled={disabled}
      className="w-full bg-card border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500"
    >
      {options.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </select>
  );
}

// =============================================================================
// TEXT & LABELS
// =============================================================================

interface SectionLabelProps {
  children: ReactNode;
}

/**
 * Uppercase section label for nav sheets and control panels.
 */
export function SectionLabel({ children }: SectionLabelProps) {
  return <div className="text-xs text-muted-foreground uppercase tracking-wide">{children}</div>;
}

interface MutedTextProps {
  children: ReactNode;
  className?: string;
}

/**
 * Secondary/muted text with consistent contrast.
 */
export function MutedText({ children, className = "" }: MutedTextProps) {
  return <span className={`text-muted-foreground ${className}`}>{children}</span>;
}

// =============================================================================
// LAYOUT & FEEDBACK
// =============================================================================

interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  description?: string;
  children?: ReactNode;
}

/**
 * Centered placeholder for empty states.
 */
export function EmptyState({ icon, title, description, children }: EmptyStateProps) {
  return (
    <div className="text-center py-8">
      <div className="w-12 h-12 mx-auto mb-4 text-muted-foreground/50">{icon}</div>
      <h3 className="text-lg font-medium text-muted-foreground mb-2">{title}</h3>
      {description && (
        <p className="text-sm text-muted-foreground max-w-md mx-auto">{description}</p>
      )}
      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}

interface LoadingIndicatorProps {
  message?: string;
}

export function LoadingIndicator({ message = "Loading..." }: LoadingIndicatorProps) {
  return (
    <div className="flex items-center gap-2 text-muted-foreground">
      <LoadingSpinner size="sm" />
      <span className="text-sm">{message}</span>
    </div>
  );
}

interface ImageLightboxProps {
  url: string | null;
  onClose: () => void;
}

export function ImageLightbox({ url, onClose }: ImageLightboxProps) {
  if (!url) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={onClose}
        className="absolute top-4 right-4 text-white/80 hover:bg-transparent hover:text-white"
      >
        <X className="w-6 h-6" />
      </Button>
      <img
        src={url}
        alt="Preview"
        className="max-w-full max-h-full object-contain rounded-lg"
        onClick={(e) => e.stopPropagation()}
      />
    </div>
  );
}

// =============================================================================
// CHAT COMPONENTS
// =============================================================================

interface UserBubbleProps {
  children: ReactNode;
  attachedElementLabel?: string | null;
  images?: LoomMessageImage[] | null;
  onImageClick?: (url: string) => void;
}

/**
 * Chat bubble for user messages.
 */
export function UserBubble({
  children,
  attachedElementLabel,
  images,
  onImageClick,
}: UserBubbleProps) {
  return (
    <div className="flex flex-col items-end gap-2">
      {images && images.length > 0 && (
        <div className="flex gap-2 flex-wrap justify-end max-w-[85%]">
          {images.map((img, i) => (
            <Button
              key={img.url}
              type="button"
              variant="ghost"
              onClick={() => onImageClick?.(img.url)}
              className="block h-auto p-0 hover:bg-transparent"
            >
              <img
                src={img.url}
                alt={`Attached ${i + 1}`}
                className="max-w-[200px] max-h-[200px] rounded-lg object-cover cursor-pointer hover:opacity-90 transition-opacity"
              />
            </Button>
          ))}
        </div>
      )}
      <div className="max-w-[85%] bg-muted text-foreground rounded-xl px-4 py-2.5">
        <p className="whitespace-pre-wrap text-[17px] leading-relaxed font-body">{children}</p>
        {attachedElementLabel && (
          <div className="mt-1.5 flex justify-end">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-brand-primary/20 text-brand-primary rounded text-xs">
              <Crosshair className="w-3 h-3" />
              {attachedElementLabel}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

interface AssistantMessageProps {
  content: string;
}

function escapeDollarSigns(content: string): string {
  return content.replace(/\$/g, "\\$");
}

interface MilkdownContentProps {
  content: string;
}

type MilkdownDoc = { content: unknown };
type MilkdownParser = (markdown: string) => MilkdownDoc | null;
type MilkdownView = {
  state: {
    doc: { content: { size: number } };
    tr: { replaceWith: (from: number, to: number, content: unknown) => unknown };
  };
  dispatch: (transaction: unknown) => void;
};
type MilkdownEditor = {
  action: <T>(action: (ctx: { get: <V>(sliceName: string) => V }) => T) => T;
};

function replaceMilkdownContent(editor: MilkdownEditor, markdown: string): void {
  editor.action((ctx) => {
    const parser = ctx.get<MilkdownParser>("parser");
    const view = ctx.get<MilkdownView>("editorView");
    const doc = parser(markdown);
    if (!doc) return;

    const { state } = view;
    view.dispatch(state.tr.replaceWith(0, state.doc.content.size, doc.content));
  });
}

function MilkdownContent({ content }: MilkdownContentProps) {
  const initialContentRef = useRef(escapeDollarSigns(content));
  const lastAppliedContentRef = useRef(initialContentRef.current);
  const crepeRef = useRef<Crepe | null>(null);

  const { loading } = useEditor((root) => {
    const crepe = new Crepe({
      root,
      defaultValue: initialContentRef.current,
    });

    crepe.setReadonly(true);
    crepeRef.current = crepe;

    return crepe;
  }, []);

  useEffect(() => {
    if (loading) return;

    const escapedContent = escapeDollarSigns(content);
    if (escapedContent === lastAppliedContentRef.current) return;

    const editor = crepeRef.current?.editor;
    if (!editor) return;

    replaceMilkdownContent(editor as unknown as MilkdownEditor, escapedContent);
    lastAppliedContentRef.current = escapedContent;
  }, [content, loading]);

  return <Milkdown />;
}

/**
 * Assistant message with markdown rendering.
 */
export function AssistantMessage({ content }: AssistantMessageProps) {
  return (
    <div className="text-foreground pl-2 pr-4 assistant-prose">
      <div className="prose prose-sm max-w-none text-[17px] leading-[1.75] font-display prose-p:my-2 prose-headings:my-3">
        <MilkdownProvider>
          <MilkdownContent content={content} />
        </MilkdownProvider>
      </div>
    </div>
  );
}

interface ToolCallItemProps {
  label: string;
  detail?: string | null;
  argSummary?: string | null;
  outputSummary?: string[] | null;
  isInProgress?: boolean;
  success?: boolean;
  durationMs?: number;
}

export function formatDuration(ms: number): string {
  if (ms < 60000) {
    return `${(ms / 1000).toFixed(1)}s`;
  }
  const minutes = Math.floor(ms / 60000);
  const seconds = Math.round((ms % 60000) / 1000);
  return `${minutes}m ${seconds}s`;
}

/**
 * Tool call indicator - shows spinner when in progress, checkmark when complete.
 */
export function ToolCallItem({
  label,
  detail,
  argSummary,
  outputSummary,
  isInProgress = false,
  success,
  durationMs,
}: ToolCallItemProps) {
  const [expanded, setExpanded] = useState(false);
  const hasExpandable = outputSummary && outputSummary.length > 0;
  const isFailed = !isInProgress && !success;

  return (
    <div className="text-muted-foreground text-xs min-w-0">
      <div className="flex items-center gap-1.5">
        {isInProgress ? (
          <Loader2 className="w-3 h-3 shrink-0 animate-spin text-primary" />
        ) : isFailed ? (
          <span className="text-xs shrink-0 text-red-500">✗</span>
        ) : (
          <span className="text-xs shrink-0 text-primary">✓</span>
        )}
        {detail && (
          <code
            className={cn(
              "rounded bg-muted px-1 py-0.5 shrink-0 font-mono text-[11px]",
              isFailed ? "text-red-500/80" : "text-muted-foreground",
            )}
          >
            {detail}
          </code>
        )}
        {durationMs !== undefined && !isInProgress && (
          <span className="text-muted-foreground/50 text-[11px]">
            ({formatDuration(durationMs)})
          </span>
        )}
        <span className={cn("shrink-0", isFailed && "text-red-500/80")}>{label}</span>
        {argSummary && (
          <span className="truncate text-muted-foreground/60 font-mono text-[11px]">
            {argSummary}
          </span>
        )}
        {hasExpandable && (
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setExpanded(!expanded)}
            className="shrink-0 h-3 w-3 p-0 text-muted-foreground/50 hover:text-muted-foreground hover:bg-transparent"
          >
            {expanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
          </Button>
        )}
      </div>
      {expanded && hasExpandable && (
        <div
          className={cn(
            "ml-[18px] mt-0.5 flex flex-col gap-0 font-mono text-[11px]",
            isFailed ? "text-red-500/60" : "text-muted-foreground/60",
          )}
        >
          {outputSummary.map((line) => (
            <span key={line}>{line}</span>
          ))}
        </div>
      )}
    </div>
  );
}
