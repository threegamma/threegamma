import { ArrowUp, ChevronDown, ChevronRight, Trash2 } from "lucide-react";
import React from "react";
import { Button } from "@/components/ui/button";
import type { QueuedMessage } from "./types";

interface QueuedMessagesSectionProps {
  queuedMessages: QueuedMessage[];
  onRemoveFromQueue: (id: number) => void;
  onSendNow: (id: number) => void;
}

export function QueuedMessagesSection({
  queuedMessages,
  onRemoveFromQueue,
  onSendNow,
}: QueuedMessagesSectionProps) {
  const [isExpanded, setIsExpanded] = React.useState(true);

  if (queuedMessages.length === 0) return null;

  return (
    <div className="mb-3">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => setIsExpanded(!isExpanded)}
        className="justify-start gap-1 px-0 text-muted-foreground"
      >
        {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
        <span>{queuedMessages.length} Queued</span>
      </Button>

      {isExpanded && (
        <div className="mt-2 space-y-1">
          {queuedMessages.map((message, index) => {
            const isFirst = index === 0;
            return (
              <div
                key={message.id}
                className="flex items-center gap-2 pl-5 py-1 text-sm text-muted-foreground"
              >
                <span className="w-2 h-2 rounded-full border-border border shrink-0" />
                <span className="flex-1 truncate">{message.content}</span>
                {isFirst && (
                  <span className="text-xs text-muted-foreground flex items-center">
                    <span className="mr-1 translate-y-[2px]">↵</span>
                    <span>to send now</span>
                  </span>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => onSendNow(message.id)}
                  className="size-7 text-muted-foreground"
                  title="Send now"
                >
                  <ArrowUp className="w-4 h-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => onRemoveFromQueue(message.id)}
                  className="size-7 text-muted-foreground hover:text-red-400"
                  title="Remove from queue"
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
