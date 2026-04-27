import type { BuildStage } from "@fifth-door/schemas";
import { ArrowDown, MessageSquare, TriangleAlert } from "lucide-react";
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { formatDateWithTime } from "@/lib/formatDate";
import {
  AssistantMessage,
  EmptyState,
  ImageLightbox,
  LoadingIndicator,
  ToolCallItem,
  UserBubble,
} from "../primitives";
import { BuildProgress } from "./BuildProgress";
import { QuestionsCard } from "./QuestionCard";
import type { ActiveQuestions, ChatMessage, SessionState } from "./types";

interface TimeSeparatorProps {
  date: Date;
}

function TimeSeparator({ date }: TimeSeparatorProps) {
  return (
    <div className="flex justify-center py-2">
      <span className="text-xs text-muted-foreground/60">{formatDateWithTime(date)}</span>
    </div>
  );
}

interface ChatThreadProps {
  messages: ChatMessage[];
  sessionState: SessionState;
  currentStep: string | null;
  devMode?: boolean;
  inProgressToolId?: number | null;
  buildStage?: BuildStage | null;
  isStreamingText?: boolean;
  hasCompletedBuild?: boolean;
  onNearBottomChange?: (
    isNearBottom: boolean,
    scrollDirection: "up" | "down" | "none",
    scrollSource: "user" | "programmatic",
  ) => void;
  onScrollToBottom?: () => void;
  activeQuestions?: ActiveQuestions | null;
  onSubmitAnswers?: (answers: string[]) => void;
}

export interface ChatThreadHandle {
  scrollContainer: HTMLDivElement | null;
  bottomAnchor: HTMLDivElement | null;
  scrollToMessage: (messageId: number) => void;
  appendAssistantText: (messageId: number, delta: string) => void;
  clearAssistantStreamingText: () => void;
  startFakeStream: (messageId: number, fullText: string) => void;
}

export const ChatThread = forwardRef<ChatThreadHandle, ChatThreadProps>(
  (
    {
      messages,
      sessionState,
      currentStep,
      devMode = false,
      inProgressToolId,
      isStreamingText,
      hasCompletedBuild = false,
      buildStage,
      onNearBottomChange,
      onScrollToBottom,
      activeQuestions,
      onSubmitAnswers,
    },
    ref,
  ) => {
    const scrollContainerRef = useRef<HTMLDivElement>(null);
    const bottomAnchorRef = useRef<HTMLDivElement>(null);
    const contentRef = useRef<HTMLDivElement>(null);
    const messageRefs = useRef<Map<number, HTMLDivElement>>(new Map());
    const [showScrollButton, setShowScrollButton] = useState(false);
    const [streamedAssistantContentById, setStreamedAssistantContentById] = useState<
      Record<number, string>
    >({});
    const [lightboxImage, setLightboxImage] = useState<string | null>(null);
    const lastScrollTopRef = useRef(0);
    const lastUserScrollIntentAtRef = useRef(0);
    const isNearBottomRef = useRef(true);
    const pendingAssistantDeltasRef = useRef<Map<number, string>>(new Map());
    const pendingAssistantDeltaFrameRef = useRef<number | null>(null);
    const fakeStreamingIdsRef = useRef<Set<number>>(new Set());
    const fakeStreamTimersRef = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());

    const flushPendingAssistantDeltas = useCallback(() => {
      pendingAssistantDeltaFrameRef.current = null;
      const pending = pendingAssistantDeltasRef.current;
      if (pending.size === 0) return;

      setStreamedAssistantContentById((prev) => {
        let changed = false;
        const next = { ...prev };
        for (const [id, delta] of pending.entries()) {
          next[id] = (next[id] ?? "") + delta;
          changed = true;
        }
        pending.clear();
        return changed ? next : prev;
      });
    }, []);

    const appendAssistantText = useCallback(
      (messageId: number, delta: string) => {
        if (!delta) return;

        const pending = pendingAssistantDeltasRef.current;
        pending.set(messageId, (pending.get(messageId) ?? "") + delta);

        if (pendingAssistantDeltaFrameRef.current !== null) return;
        pendingAssistantDeltaFrameRef.current = requestAnimationFrame(flushPendingAssistantDeltas);
      },
      [flushPendingAssistantDeltas],
    );

    const clearAssistantStreamingText = useCallback(() => {
      pendingAssistantDeltasRef.current.clear();
      if (pendingAssistantDeltaFrameRef.current !== null) {
        cancelAnimationFrame(pendingAssistantDeltaFrameRef.current);
        pendingAssistantDeltaFrameRef.current = null;
      }
      for (const timer of fakeStreamTimersRef.current.values()) {
        clearTimeout(timer);
      }
      fakeStreamTimersRef.current.clear();
      fakeStreamingIdsRef.current.clear();
      setStreamedAssistantContentById({});
    }, []);

    const startFakeStream = useCallback(
      (messageId: number, fullText: string) => {
        const words = fullText.split(" ");
        if (words.length === 0) return;

        fakeStreamingIdsRef.current.add(messageId);
        setStreamedAssistantContentById((prev) => ({ ...prev, [messageId]: "" }));

        let i = 0;
        const tick = () => {
          if (i >= words.length) {
            fakeStreamingIdsRef.current.delete(messageId);
            fakeStreamTimersRef.current.delete(messageId);
            return;
          }
          const chunkSize = Math.min(2 + Math.floor(Math.random() * 2), words.length - i);
          const chunk = words.slice(i, i + chunkSize).join(" ");
          const isLast = i + chunkSize >= words.length;
          appendAssistantText(messageId, (i === 0 ? "" : " ") + chunk);
          i += chunkSize;
          if (!isLast) {
            const timer = setTimeout(tick, 30 + Math.random() * 40);
            fakeStreamTimersRef.current.set(messageId, timer);
          } else {
            fakeStreamingIdsRef.current.delete(messageId);
            fakeStreamTimersRef.current.delete(messageId);
          }
        };
        tick();
      },
      [appendAssistantText],
    );

    useEffect(
      () => () => {
        if (pendingAssistantDeltaFrameRef.current !== null) {
          cancelAnimationFrame(pendingAssistantDeltaFrameRef.current);
          pendingAssistantDeltaFrameRef.current = null;
        }
        for (const timer of fakeStreamTimersRef.current.values()) {
          clearTimeout(timer);
        }
      },
      [],
    );

    useEffect(() => {
      setStreamedAssistantContentById((prev) => {
        let changed = false;
        const next = { ...prev };
        const messagesById = new Map(messages.map((message) => [message.id, message]));

        for (const key of Object.keys(prev)) {
          const id = Number(key);
          if (fakeStreamingIdsRef.current.has(id)) continue;
          const message = messagesById.get(id);
          if (!message || message.content.trim().length > 0) {
            delete next[id];
            changed = true;
          }
        }

        return changed ? next : prev;
      });
    }, [messages]);

    useImperativeHandle(ref, () => ({
      get scrollContainer() {
        return scrollContainerRef.current;
      },
      get bottomAnchor() {
        return bottomAnchorRef.current;
      },
      scrollToMessage: (messageId: number) => {
        const element = messageRefs.current.get(messageId);
        if (element) {
          isProgrammaticScroll.current = true;
          element.scrollIntoView({ behavior: "smooth", block: "start" });
          // Reset flag after scroll animation completes
          setTimeout(() => {
            isProgrammaticScroll.current = false;
          }, 500);
        }
      },
      appendAssistantText,
      clearAssistantStreamingText,
      startFakeStream,
    }));

    const isProcessing = sessionState === "processing" || sessionState === "generating";
    const isProgrammaticScroll = useRef(false);

    const checkIfAtBottom = useCallback(() => {
      const container = scrollContainerRef.current;
      if (!container) {
        setShowScrollButton(false);
        isNearBottomRef.current = true;
        onNearBottomChange?.(true, "none", "programmatic");
        return;
      }
      const currentScrollTop = container.scrollTop;
      const previousScrollTop = lastScrollTopRef.current;
      let scrollDirection: "up" | "down" | "none" = "none";
      if (currentScrollTop < previousScrollTop - 1) scrollDirection = "up";
      if (currentScrollTop > previousScrollTop + 1) scrollDirection = "down";
      lastScrollTopRef.current = currentScrollTop;
      const scrollSource: "user" | "programmatic" =
        Date.now() - lastUserScrollIntentAtRef.current < 200 ? "user" : "programmatic";

      const thresholdPx = 100;
      const distanceFromBottom =
        container.scrollHeight - container.scrollTop - container.clientHeight;
      const isNearBottom = distanceFromBottom < thresholdPx;
      isNearBottomRef.current = isNearBottom;
      setShowScrollButton(!isNearBottom);
      onNearBottomChange?.(isNearBottom, scrollDirection, scrollSource);
    }, [onNearBottomChange]);

    useEffect(() => {
      const container = scrollContainerRef.current;
      if (!container) return;
      lastScrollTopRef.current = container.scrollTop;

      const markUserScrollIntent = () => {
        lastUserScrollIntentAtRef.current = Date.now();
      };

      const handleScroll = () => {
        checkIfAtBottom();
      };

      container.addEventListener("scroll", handleScroll);
      container.addEventListener("wheel", markUserScrollIntent, { passive: true });
      container.addEventListener("touchmove", markUserScrollIntent, { passive: true });
      container.addEventListener("mousedown", markUserScrollIntent);
      return () => {
        container.removeEventListener("scroll", handleScroll);
        container.removeEventListener("wheel", markUserScrollIntent);
        container.removeEventListener("touchmove", markUserScrollIntent);
        container.removeEventListener("mousedown", markUserScrollIntent);
      };
    }, [checkIfAtBottom]);

    // Check arrow visibility when messages change
    useEffect(() => {
      if (messages.length > 0) {
        checkIfAtBottom();
      }
    }, [messages.length, checkIfAtBottom]);

    const autoFollowToBottom = useCallback(() => {
      const container = scrollContainerRef.current;
      if (!container) return;
      container.scrollTop = container.scrollHeight;
    }, []);

    useEffect(() => {
      const container = scrollContainerRef.current;
      const content = contentRef.current;
      if (!container || !content) return;

      let frameId: number | null = null;
      const observer = new ResizeObserver(() => {
        if (!isNearBottomRef.current) return;
        if (frameId !== null) cancelAnimationFrame(frameId);
        frameId = requestAnimationFrame(() => {
          frameId = null;
          autoFollowToBottom();
        });
      });

      observer.observe(content);
      return () => {
        observer.disconnect();
        if (frameId !== null) cancelAnimationFrame(frameId);
      };
    }, [autoFollowToBottom]);

    const scrollToBottom = useCallback(() => {
      const container = scrollContainerRef.current;
      if (container) {
        container.scrollTo({ top: container.scrollHeight, behavior: "smooth" });
      }
    }, []);

    const visibleMessages = messages.filter((m) => {
      if (m.role === "attachment" || m.role === "system") return false;
      if (m.role === "tool" && !devMode) return false;
      if (m.buildProgress) return true;
      const content = streamedAssistantContentById[m.id] ?? m.content;
      if (m.role === "assistant" && !content.trim() && !m.imageUrl) return false;
      return true;
    });

    // Find the index of the last user message to split rendering
    const lastUserMessageIndex = visibleMessages.reduce(
      (lastIdx, msg, idx) => (msg.role === "user" ? idx : lastIdx),
      -1,
    );
    const setMessageRef = (id: number, el: HTMLDivElement | null) => {
      if (el) {
        messageRefs.current.set(id, el);
      } else {
        messageRefs.current.delete(id);
      }
    };

    const renderMessage = (message: ChatMessage) => {
      if (message.role === "user") {
        // Render AnswersCard for messages with questionsData
        if (message.questionsData) {
          return (
            <div key={message.id}>
              <TimeSeparator date={message.createdAt} />
              <div ref={(el) => setMessageRef(message.id, el)} className="scroll-mt-4">
                <QuestionsCard
                  questions={message.questionsData.questions}
                  completedAnswers={message.questionsData.answers}
                  onSubmit={() => {}}
                />
              </div>
            </div>
          );
        }
        return (
          <div key={message.id}>
            <TimeSeparator date={message.createdAt} />
            <div ref={(el) => setMessageRef(message.id, el)} className="scroll-mt-4">
              <UserBubble
                attachedElementLabel={message.attachedElementLabel}
                images={message.images}
                onImageClick={setLightboxImage}
              >
                {message.content}
              </UserBubble>
            </div>
          </div>
        );
      }
      if (message.buildProgress) {
        return (
          <div key={message.id}>
            <BuildProgress
              stage={message.buildProgress.completed ? null : (buildStage ?? null)}
              isEdit={message.buildProgress.isEdit}
              isRemix={message.buildProgress.isRemix}
              completed={message.buildProgress.completed}
            />
          </div>
        );
      }
      if (message.role === "tool") {
        const isThisToolInProgress = inProgressToolId === message.id;
        return (
          <div key={message.id} className="pl-2 -mt-2.5">
            <ToolCallItem
              label={message.userMessage || message.toolName || "Working..."}
              detail={devMode ? message.toolName : undefined}
              argSummary={devMode ? message.toolArgSummary : undefined}
              outputSummary={devMode ? message.toolOutputSummary : undefined}
              isInProgress={isThisToolInProgress}
              success={message.toolSuccess}
              durationMs={devMode ? message.toolDurationMs : undefined}
            />
          </div>
        );
      }
      return (
        <div
          key={message.id}
          className={
            message.isInternal ? "relative border-l-2 border-amber-500/70 pl-2" : "relative"
          }
        >
          {devMode && message.model && message.model.selected !== message.model.used && (
            <Tooltip>
              <TooltipTrigger asChild>
                <TriangleAlert className="absolute -left-5 top-[0.6rem] w-3.5 h-3.5 text-orange-500" />
              </TooltipTrigger>
              <TooltipContent>
                ✗ {message.model.selected} → ✓ {message.model.used}
              </TooltipContent>
            </Tooltip>
          )}
          {(streamedAssistantContentById[message.id] ?? message.content) && (
            <AssistantMessage
              content={streamedAssistantContentById[message.id] ?? message.content}
            />
          )}
          {message.imageUrl && (
            <div className="mt-3 rounded-lg overflow-hidden border border-border bg-card w-fit max-w-[280px]">
              <img
                src={message.imageUrl}
                alt="Generated cover art"
                className="w-full aspect-square object-cover"
              />
            </div>
          )}
        </div>
      );
    };

    // Split messages: before/including last user, and after last user
    const messagesBeforeAndIncludingUser = visibleMessages.slice(0, lastUserMessageIndex + 1);
    const messagesAfterUser = visibleMessages.slice(lastUserMessageIndex + 1);

    return (
      <div className="relative flex-1 min-h-0">
        <div
          ref={scrollContainerRef}
          className="h-full overflow-y-scroll overflow-x-hidden select-text"
          style={{ scrollbarGutter: "stable both-edges", overflowAnchor: "none" }}
        >
          {visibleMessages.length === 0 && sessionState === "ready" ? (
            <div className="h-full flex items-center justify-center">
              <EmptyState
                icon={<MessageSquare className="w-12 h-12" />}
                title="Start a conversation"
                description="Describe the game you want to create, or ask me for ideas."
              />
            </div>
          ) : (
            <div
              ref={contentRef}
              className={`max-w-3xl mx-auto px-4 md:px-8 py-4 ${devMode ? "space-y-4" : "space-y-2.5"}`}
            >
              {/* Messages before and including the last user message */}
              {messagesBeforeAndIncludingUser.map(renderMessage)}

              {/* Content after user message */}
              <div className={devMode ? "space-y-4" : "space-y-2.5"}>
                {messagesAfterUser.map(renderMessage)}

                {/* Active questions */}
                {activeQuestions && onSubmitAnswers && (
                  <QuestionsCard
                    questions={activeQuestions.questions}
                    completedAnswers={activeQuestions.answers}
                    onSubmit={onSubmitAnswers}
                  />
                )}

                {isProcessing && !devMode && !buildStage && (
                  <div className="pl-2">
                    <LoadingIndicator
                      message={
                        currentStep ||
                        (hasCompletedBuild ? "Working on your changes..." : "Thinking...")
                      }
                    />
                  </div>
                )}
                {isProcessing && devMode && !inProgressToolId && !isStreamingText && (
                  <div className="pl-2">
                    <LoadingIndicator message={currentStep || "Thinking..."} />
                  </div>
                )}
              </div>

              <div ref={bottomAnchorRef} />
            </div>
          )}
        </div>

        {showScrollButton && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => {
              scrollToBottom();
              onScrollToBottom?.();
            }}
            className={`absolute bottom-4 right-4 rounded-full shadow-lg ${
              isProcessing
                ? "bg-zinc-700 text-white/90 hover:bg-zinc-600"
                : "bg-zinc-800/60 text-white/50 hover:bg-zinc-700/80 hover:text-white"
            }`}
            aria-label="Scroll to bottom"
          >
            <ArrowDown className="w-5 h-5" />
          </Button>
        )}

        <ImageLightbox url={lightboxImage} onClose={() => setLightboxImage(null)} />
      </div>
    );
  },
);

ChatThread.displayName = "ChatThread";
