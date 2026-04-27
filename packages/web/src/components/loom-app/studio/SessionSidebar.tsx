import {
  ChevronDown,
  ChevronUp,
  Code,
  Gamepad2,
  Loader2,
  MessageSquare,
  MessageSquarePlus,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { formatRelativeDate } from "@/lib/formatDate";
import { SectionLabel, SelectButton } from "../primitives";
import type { ChatSession, LoomSessionId } from "./types";

interface SessionSidebarProps {
  sessions: ChatSession[];
  activeSessionId: LoomSessionId | null;
  onSelectSession: (id: LoomSessionId) => void;
  onNewSession: () => void;
  onDeleteSession: (session: ChatSession) => void;
  collapsible?: boolean;
  buttonsPosition?: "top" | "bottom";
  onFeedback?: () => void;
  searchQuery?: string;
  onSearchChange?: (query: string) => void;
  hasMore?: boolean;
  onLoadMore?: () => void;
  isLoadingMore?: boolean;
  isSearching?: boolean;
  headerAction?: ReactNode;
}

const SCROLL_PREFETCH_THRESHOLD_PX = 200;

export function SessionSidebar({
  sessions,
  activeSessionId,
  onSelectSession,
  onNewSession,
  onDeleteSession,
  collapsible = false,
  buttonsPosition = "top",
  onFeedback,
  searchQuery = "",
  onSearchChange,
  hasMore = false,
  onLoadMore,
  isLoadingMore = false,
  isSearching = false,
  headerAction,
}: SessionSidebarProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const COLLAPSED_COUNT = 3;
  const hasCollapsibleMore = sessions.length > COLLAPSED_COUNT;
  const visibleSessions =
    collapsible && !isExpanded ? sessions.slice(0, COLLAPSED_COUNT) : sessions;

  const isNearBottom = useCallback(() => {
    const container = scrollContainerRef.current;
    if (!container) return false;
    const { scrollTop, scrollHeight, clientHeight } = container;
    return scrollHeight - scrollTop - clientHeight < SCROLL_PREFETCH_THRESHOLD_PX;
  }, []);

  const checkScrollAndLoadMore = useCallback(() => {
    if (!hasMore || !onLoadMore || isLoadingMore) return;
    if (isNearBottom()) {
      onLoadMore();
    }
  }, [hasMore, onLoadMore, isLoadingMore, isNearBottom]);

  const prevIsLoadingMore = useRef(isLoadingMore);
  useEffect(() => {
    if (prevIsLoadingMore.current && !isLoadingMore) {
      requestAnimationFrame(() => checkScrollAndLoadMore());
    }
    prevIsLoadingMore.current = isLoadingMore;
  }, [isLoadingMore, checkScrollAndLoadMore]);

  const actionButtons = (
    <ActionButtons
      onNewSession={onNewSession}
      buttonsPosition={buttonsPosition}
      onFeedback={onFeedback}
      headerAction={headerAction}
    />
  );

  return (
    <div className="flex flex-col flex-1 min-h-0">
      {buttonsPosition === "top" && (
        <div className="p-3 border-b border-border">{actionButtons}</div>
      )}

      <div
        ref={scrollContainerRef}
        onScroll={checkScrollAndLoadMore}
        className="flex-1 overflow-y-auto p-2 space-y-4"
      >
        {onSearchChange && (
          <SessionSearchInput
            value={searchQuery}
            onChange={onSearchChange}
            isSearching={isSearching}
          />
        )}

        <div className="space-y-0.5">
          <div className="px-1">
            <SectionLabel>Sessions</SectionLabel>
          </div>

          {visibleSessions.map((session) => (
            <SessionItem
              key={session.id}
              session={session}
              isActive={activeSessionId === session.id}
              onSelect={onSelectSession}
              onDelete={onDeleteSession}
            />
          ))}

          {collapsible && hasCollapsibleMore && (
            <CollapsibleToggle
              isExpanded={isExpanded}
              onToggle={() => setIsExpanded(!isExpanded)}
              moreCount={sessions.length - COLLAPSED_COUNT}
            />
          )}

          {isLoadingMore && (
            <div className="flex items-center justify-center py-2">
              <Loader2 className="w-4 h-4 text-muted-foreground animate-spin" />
            </div>
          )}

          {sessions.length === 0 && !isSearching && (
            <p className="text-sm text-muted-foreground px-2">
              {searchQuery ? "No matching sessions" : "No sessions yet"}
            </p>
          )}
        </div>
      </div>

      {buttonsPosition === "bottom" && <div className="pt-4">{actionButtons}</div>}
    </div>
  );
}

interface ActionButtonsProps {
  onNewSession: () => void;
  buttonsPosition: "top" | "bottom";
  onFeedback?: () => void;
  headerAction?: ReactNode;
}

function ActionButtons({
  onNewSession,
  buttonsPosition,
  onFeedback,
  headerAction,
}: ActionButtonsProps) {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-1.5">
        <Button onClick={onNewSession} className="flex-1 gap-2">
          <Plus className="w-4 h-4" />
          <span className="font-heading">New Session</span>
        </Button>
        {headerAction}
      </div>
      {buttonsPosition === "bottom" && onFeedback && (
        <Button onClick={onFeedback} variant="outline" className="w-full gap-2">
          <MessageSquarePlus className="w-4 h-4" />
          Share Feedback
        </Button>
      )}
    </div>
  );
}

interface SessionSearchInputProps {
  value: string;
  onChange: (value: string) => void;
  isSearching: boolean;
}

function SessionSearchInput({ value, onChange, isSearching }: SessionSearchInputProps) {
  return (
    <div className="px-1">
      <div className="relative flex items-center">
        <Search className="absolute left-2.5 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Search sessions..."
          className="w-full bg-muted border border-border rounded-md pl-8 pr-8 py-1.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
        />
        {isSearching && (
          <Loader2 className="absolute right-2.5 w-3.5 h-3.5 text-muted-foreground animate-spin" />
        )}
      </div>
    </div>
  );
}

interface SessionItemProps {
  session: ChatSession;
  isActive: boolean;
  onSelect: (id: LoomSessionId) => void;
  onDelete: (session: ChatSession) => void;
}

function SessionItem({ session, isActive, onSelect, onDelete }: SessionItemProps) {
  return (
    <div className="group relative">
      <SelectButton isActive={isActive} onClick={() => onSelect(session.id)}>
        <div className="flex items-center gap-2 pr-6">
          {session.hasGame ? (
            <Gamepad2 className="w-4 h-4 text-green-400 shrink-0 self-start mt-0.5" />
          ) : (
            <MessageSquare className="w-4 h-4 text-muted-foreground shrink-0 self-start mt-0.5" />
          )}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1">
              <span className="truncate">{session.title}</span>
              {session.devMode && <Code className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
            </div>
            <p className="text-[10px] leading-tight text-muted-foreground truncate">
              {formatRelativeDate(new Date(session.updatedAt))}
            </p>
          </div>
        </div>
      </SelectButton>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={(e) => {
          e.stopPropagation();
          onDelete(session);
        }}
        className="absolute right-2 top-1/2 size-7 -translate-y-1/2 opacity-0 transition-all group-hover:opacity-100 hover:bg-red-900/30 hover:text-red-400"
        title="Delete chat"
      >
        <Trash2 className="w-3.5 h-3.5" />
      </Button>
    </div>
  );
}

interface CollapsibleToggleProps {
  isExpanded: boolean;
  onToggle: () => void;
  moreCount: number;
}

function CollapsibleToggle({ isExpanded, onToggle, moreCount }: CollapsibleToggleProps) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      onClick={onToggle}
      className="w-full justify-start gap-1 px-2 font-normal text-muted-foreground hover:text-foreground"
    >
      {isExpanded ? (
        <>
          <ChevronUp className="w-4 h-4" />
          Show less
        </>
      ) : (
        <>
          <ChevronDown className="w-4 h-4" />
          {moreCount} more sessions
        </>
      )}
    </Button>
  );
}
