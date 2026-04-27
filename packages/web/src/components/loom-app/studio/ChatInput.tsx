import {
  ArrowUpCircle,
  Database,
  Gamepad2,
  Globe,
  Image,
  Loader2,
  MessageSquare,
  RefreshCw,
  Send,
  Square,
  X,
} from "lucide-react";
import type React from "react";
import { useState } from "react";
import {
  CostSummaryDisplay,
  EMPTY_MULTI_MODEL_TOKEN_SUMMARY,
} from "@/components/chat/TokenUsageSummary";
import { Button } from "@/components/ui/button";
import { useIsAdmin } from "@/lib/auth";
import type { InspectedElement } from "@/lib/element-inspector";
import { cn } from "@/lib/utils";
import { ImageLightbox, TabButton } from "../primitives";
import { InspectedElementCard } from "./InspectedElementCard";
import { QueuedMessagesSection } from "./QueuedMessagesSection";
import type {
  LastError,
  QueuedMessage,
  SessionState,
  SessionUsageSnapshot,
  ViewMode,
} from "./types";

export interface PendingImage {
  file: File;
  preview: string;
}

interface ChatInputProps {
  inputValue: string;
  onInputChange: (value: string) => void;
  onSend: () => void;
  onRetry?: () => void;
  onStop?: () => void;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  sessionState: SessionState;
  error: string | null;
  lastError?: LastError | null;
  hasActiveSession: boolean;
  hasGame: boolean;
  isMobile: boolean;
  isDraftSession?: boolean;
  /** When set (admin sync), cost UI uses full-session DB-wide totals */
  sessionUsageSnapshot?: SessionUsageSnapshot;
  modelKey?: string | null;
  queuedMessages?: QueuedMessage[];
  onQueueMessage?: (content: string) => void;
  onRemoveFromQueue?: (id: number) => void;
  onSendNow?: (id: number) => void;
  onSendNextQueued?: () => void;
  sdkVersionStale?: boolean;
  isCheckingSdkVersion?: boolean;
  isResyncingSdk?: boolean;
  onResyncSdk?: () => void;
  inspectedElement?: InspectedElement | null;
  onDismissInspectedElement?: () => void;
  pendingImages: PendingImage[];
  onImageAttach: (files: File[]) => void;
  onImageDismiss: (index: number) => void;
  codeWorkInProgress?: boolean;
}

export function ChatInput({
  inputValue,
  onInputChange,
  onSend,
  onRetry,
  onStop,
  viewMode,
  onViewModeChange,
  sessionState,
  error,
  lastError,
  hasActiveSession,
  hasGame,
  isMobile,
  isDraftSession = false,
  sessionUsageSnapshot,
  modelKey,
  queuedMessages = [],
  onQueueMessage,
  onRemoveFromQueue,
  onSendNow,
  onSendNextQueued,
  sdkVersionStale = false,
  isCheckingSdkVersion = false,
  isResyncingSdk = false,
  onResyncSdk,
  inspectedElement,
  onDismissInspectedElement,
  pendingImages,
  onImageAttach,
  onImageDismiss,
  codeWorkInProgress = false,
}: ChatInputProps) {
  const isAdmin = useIsAdmin();
  const isProcessing = sessionState === "processing" || sessionState === "generating";
  const hasQueuedMessages = queuedMessages.length > 0;

  const tokenSummary =
    isAdmin && sessionUsageSnapshot
      ? (sessionUsageSnapshot.tokenSummary ??
        (sessionUsageSnapshot.imageSummary || sessionUsageSnapshot.timingSummary
          ? EMPTY_MULTI_MODEL_TOKEN_SUMMARY
          : null))
      : null;
  const imageUsageSummary =
    isAdmin && sessionUsageSnapshot ? sessionUsageSnapshot.imageSummary : null;
  const timingSummary = isAdmin && sessionUsageSnapshot ? sessionUsageSnapshot.timingSummary : null;
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();

      if (!inputValue.trim()) {
        // No input - if we have queued messages and not building, send the next one
        if (hasQueuedMessages && onSendNextQueued && !codeWorkInProgress) {
          onSendNextQueued();
        }
        return;
      }

      if (isProcessing && onQueueMessage) {
        // Agent is processing - queue the message (allowed even during builds)
        onQueueMessage(inputValue.trim());
      } else if (!codeWorkInProgress) {
        // Agent is not processing and not building - send immediately
        onSend();
      }
    }
  };

  const handleSendClick = () => {
    if (hasQueuedMessages && onSendNextQueued && !inputValue.trim() && !codeWorkInProgress) {
      // Has queued messages and no new input and not building - send next queued
      onSendNextQueued();
    } else if (isProcessing && inputValue.trim() && onQueueMessage) {
      // If processing and has input, queue it (allowed even during builds)
      onQueueMessage(inputValue.trim());
    } else if (!codeWorkInProgress) {
      // Normal send (only if not building)
      onSend();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const files = Array.from(e.clipboardData.files).filter((f) => f.type.startsWith("image/"));
    if (files.length > 0) {
      e.preventDefault();
      onImageAttach(files);
    }
  };

  return (
    <div
      className={`shrink-0 border-t border-border pt-4 ${isMobile && hasActiveSession ? "pb-0" : "pb-4"}`}
    >
      <div className="max-w-3xl mx-auto px-4 md:px-8">
        {/* Cost tracking for admins */}
        {tokenSummary && (
          <CostSummaryDisplay
            tokenSummary={tokenSummary}
            imageSummary={imageUsageSummary}
            timingSummary={timingSummary}
            modelKey={modelKey}
            className="mb-3"
          />
        )}

        {error && (
          <div className="mb-3 p-2 bg-red-900/50 border border-red-700 rounded text-red-300 text-sm">
            {error}
          </div>
        )}

        {/* Retry banner for recoverable errors */}
        {lastError?.recoverable && onRetry && (
          <div className="mb-3 p-3 bg-amber-900/50 border border-amber-700 rounded flex items-center justify-between gap-3">
            <span className="text-amber-200 text-sm">{lastError.message}</span>
            <Button
              type="button"
              variant="default"
              size="sm"
              onClick={onRetry}
              className="border-0 bg-amber-700 text-amber-100 hover:bg-amber-600"
            >
              <RefreshCw className="w-4 h-4" />
              Retry
            </Button>
          </div>
        )}

        {/* Queued messages section */}
        {onRemoveFromQueue && onSendNow && (
          <QueuedMessagesSection
            queuedMessages={queuedMessages}
            onRemoveFromQueue={onRemoveFromQueue}
            onSendNow={onSendNow}
          />
        )}

        {/* Unified input container */}
        <div className={`bg-card border border-border rounded-xl overflow-hidden`}>
          {/* Text input area */}
          <textarea
            value={inputValue}
            onChange={(e) => onInputChange(e.target.value)}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
            placeholder={
              codeWorkInProgress
                ? "Working on it..."
                : isProcessing
                  ? "Add a follow-up..."
                  : "Type here..."
            }
            rows={1}
            className={`w-full bg-transparent px-4 pt-3 pb-2 text-foreground placeholder:text-muted-foreground focus:outline-none resize-none min-h-[44px] max-h-32 overflow-y-auto`}
            style={{ fieldSizing: "content" } as React.CSSProperties}
            disabled={!hasActiveSession}
          />

          {/* Action bar */}
          <div className={`flex items-center justify-between px-3 py-2 border-t border-border`}>
            {/* Left side: pending images, inspected element, or SDK status */}
            <div className="flex items-center gap-2 min-w-0">
              {/* Pending image previews */}
              {pendingImages.length > 0 && (
                <div className="flex gap-1.5">
                  {pendingImages.map((img, index) => (
                    <div key={img.preview} className="relative group">
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => setLightboxImage(img.preview)}
                        className="block h-auto p-0 hover:bg-transparent"
                      >
                        <img
                          src={img.preview}
                          alt={`Pending ${index + 1}`}
                          className="w-12 h-12 object-cover rounded border border-border hover:border-primary transition-colors cursor-pointer"
                        />
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={() => onImageDismiss(index)}
                        className="absolute -top-1 -right-1 size-5 rounded-full opacity-0 transition-opacity group-hover:opacity-100"
                      >
                        <X className="w-2.5 h-2.5 text-muted-foreground" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
              {inspectedElement && onDismissInspectedElement ? (
                <InspectedElementCard
                  element={inspectedElement}
                  onDismiss={onDismissInspectedElement}
                />
              ) : isCheckingSdkVersion ? (
                <span className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium text-muted-foreground bg-muted">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Checking game version…
                </span>
              ) : sdkVersionStale && onResyncSdk ? (
                <Button
                  type="button"
                  variant="default"
                  size="sm"
                  onClick={onResyncSdk}
                  disabled={isResyncingSdk}
                  className="gap-1.5 text-xs text-emerald-100 shadow-[0_0_8px_rgba(16,185,129,0.35)] bg-linear-to-r from-emerald-600 to-green-500 hover:from-emerald-500 hover:to-green-400 hover:shadow-[0_0_12px_rgba(16,185,129,0.5)]"
                  title="Your game is built for an old engine version. Click here to update to the latest version."
                >
                  <ArrowUpCircle
                    className={`w-3.5 h-3.5 ${isResyncingSdk ? "animate-spin" : ""}`}
                  />
                  {isResyncingSdk ? "Updating…" : "Update game to latest version"}
                </Button>
              ) : (
                <span className={`text-xs text-muted-foreground`}>
                  {isProcessing && inputValue.trim() ? "↵ to queue" : ""}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {(isProcessing || codeWorkInProgress) && onStop && (
                <Button onClick={onStop} title="Stop agent" size="icon">
                  <Square className="w-6 h-6 text-white" />
                </Button>
              )}
              <Button
                size="icon"
                onClick={handleSendClick}
                disabled={
                  (!inputValue.trim() && !hasQueuedMessages && pendingImages.length === 0) ||
                  !hasActiveSession ||
                  (codeWorkInProgress && !(isProcessing && inputValue.trim()))
                }
                className={`p-2 rounded-lg`}
                title={isProcessing && hasQueuedMessages ? "Send queued messages" : "Send"}
              >
                <Send className={`w-5 h-5 text-primary-foreground`} />
              </Button>
            </div>
          </div>
        </div>

        {/* View mode toggle - desktop */}
        {!isMobile && hasActiveSession && (
          <div className="mt-3 flex gap-2">
            <TabButton
              isActive={viewMode === "chat"}
              onClick={() => onViewModeChange("chat")}
              icon={<MessageSquare className="w-4 h-4" />}
              className="flex-1"
            >
              Chat
            </TabButton>
            <TabButton
              isActive={viewMode === "data"}
              onClick={() => onViewModeChange("data")}
              icon={<Database className="w-4 h-4" />}
              className="flex-1"
              disabled={isDraftSession}
            >
              Content
            </TabButton>
            <TabButton
              isActive={viewMode === "assets"}
              onClick={() => onViewModeChange("assets")}
              icon={<Image className="w-4 h-4" />}
              className="flex-1"
              disabled={isDraftSession}
            >
              Assets
            </TabButton>
            <TabButton
              isActive={viewMode === "publish"}
              onClick={() => onViewModeChange("publish")}
              icon={<Globe className="w-4 h-4" />}
              className="flex-1"
              disabled={isDraftSession}
            >
              Publish
            </TabButton>
          </div>
        )}
      </div>

      {/* Mobile bottom tab bar */}
      {isMobile && hasActiveSession && (
        <div
          className={`flex justify-around items-center border-t border-border bg-card mt-4 pb-safe`}
        >
          <MobileTabButton
            isActive={viewMode === "chat"}
            onClick={() => onViewModeChange("chat")}
            icon={<MessageSquare className="w-5 h-5" />}
            label="Chat"
          />
          <MobileTabButton
            isActive={viewMode === "data"}
            onClick={() => onViewModeChange("data")}
            icon={<Database className="w-5 h-5" />}
            label="Content"
            disabled={isDraftSession}
          />
          <MobilePlayButton
            isActive={viewMode === "game"}
            onClick={() => onViewModeChange("game")}
            icon={<Gamepad2 className="w-6 h-6" />}
            label="Play"
            disabled={!hasGame}
          />
          <MobileTabButton
            isActive={viewMode === "assets"}
            onClick={() => onViewModeChange("assets")}
            icon={<Image className="w-5 h-5" />}
            label="Assets"
            disabled={isDraftSession}
          />
          <MobileTabButton
            isActive={viewMode === "publish"}
            onClick={() => onViewModeChange("publish")}
            icon={<Globe className="w-5 h-5" />}
            label="Publish"
            disabled={isDraftSession}
          />
        </div>
      )}

      <ImageLightbox url={lightboxImage} onClose={() => setLightboxImage(null)} />
    </div>
  );
}

interface MobileTabButtonProps {
  isActive: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  disabled?: boolean;
}

function MobileTabButton({
  isActive,
  onClick,
  icon,
  label,
  disabled = false,
}: MobileTabButtonProps) {
  return (
    <Button
      type="button"
      variant="ghost"
      onClick={onClick}
      disabled={disabled}
      className={`h-auto flex-col gap-0.5 px-4 py-2 font-normal hover:bg-transparent ${
        disabled
          ? "cursor-not-allowed opacity-40"
          : isActive
            ? "text-primary hover:text-primary"
            : "text-muted-foreground"
      }`}
    >
      {icon}
      <span className="text-[10px] font-medium">{label}</span>
    </Button>
  );
}

interface MobilePlayButtonProps {
  isActive: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  disabled?: boolean;
}

function MobilePlayButton({
  isActive,
  onClick,
  icon,
  label,
  disabled = false,
}: MobilePlayButtonProps) {
  return (
    <Button
      variant={isActive ? "default" : "secondary"}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "flex-col gap-0.5 h-auto py-1.5 px-3.5 my-1 rounded-xl",
        isActive && "ring-2 ring-primary ring-offset-2 ring-offset-card",
        !isActive && "bg-foreground/80 text-background hover:bg-foreground/70",
      )}
    >
      {icon}
      <span className="text-[11px] font-semibold">{label}</span>
    </Button>
  );
}
