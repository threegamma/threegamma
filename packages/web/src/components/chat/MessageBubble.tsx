import { Crepe } from "@milkdown/crepe";
import { Milkdown, MilkdownProvider, useEditor } from "@milkdown/react";
import { cva } from "class-variance-authority";
import { cn } from "@/lib/utils";
import "@milkdown/crepe/theme/common/style.css";
import "@milkdown/crepe/theme/frame.css";
import "@/styles/milkdown-overrides.css";
import type { MessageResponse } from "@fifth-door/schemas";

// Extended interface for frontend use that allows temporary string IDs
interface FrontendMessage extends Omit<MessageResponse, "id"> {
  id: number | string; // Allow both for temporary messages
}

const messageVariants = cva("", {
  variants: {
    role: {
      assistant: "",
      user: "",
    },
  },
  defaultVariants: {
    role: "assistant",
  },
});

const bubbleVariants = cva("inline-block rounded-lg px-4 py-3 shadow-sm", {
  variants: {
    role: {
      assistant: "bg-muted/50 rounded-bl-none",
      user: "bg-primary text-primary-foreground rounded-br-none",
    },
  },
  defaultVariants: {
    role: "assistant",
  },
});

interface MessageBubbleProps {
  message: FrontendMessage;
  className?: string;
}

interface MilkdownMessageContentProps {
  content: string;
}

// Escape dollar signs to prevent Milkdown's math plugin from interpreting them
function escapeDollarSigns(content: string): string {
  return content.replace(/\$/g, "\\$");
}

function MilkdownMessageContent({ content }: MilkdownMessageContentProps) {
  const escapedContent = escapeDollarSigns(content);

  useEditor((root) => {
    const editor = new Crepe({
      root,
      defaultValue: escapedContent,
    });

    editor.setReadonly(true);

    return editor;
  });

  return <Milkdown />;
}

export function MessageBubble({ message, className }: MessageBubbleProps) {
  const isUser = message.role === "user";

  return (
    <div className={cn("w-full flex", isUser ? "justify-end" : "justify-start", className)}>
      <div className={cn("max-w-[70%]", messageVariants({ role: message.role }))}>
        <div className={bubbleVariants({ role: message.role })}>
          <div
            className={cn(
              "prose prose-sm max-w-none text-sm leading-relaxed",
              isUser && "prose-invert",
            )}
          >
            {/* Use Milkdown for both streaming and completed - key by content length to force updates during streaming */}
            <MilkdownProvider key={`${message.id}-${message.content.length}`}>
              <MilkdownMessageContent content={message.content} />
            </MilkdownProvider>
          </div>
        </div>
      </div>
    </div>
  );
}

export { messageVariants };
