import { ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface RateLimitExceeded {
  type: "session_monthly" | "user_monthly" | "user_per_minute";
  limit: number;
  current: number;
  resetAt?: string;
}

interface RateLimitDialogProps {
  rateLimitExceeded: RateLimitExceeded | null;
  onClose: () => void;
}

function getMessage(type: RateLimitExceeded["type"]): { title: string; description: string } {
  switch (type) {
    case "session_monthly":
      return {
        title: "Session Limit Reached",
        description:
          "This session has reached its monthly usage limit. Start a new session to continue building, or reach out if you need more capacity.",
      };
    case "user_monthly":
      return {
        title: "Monthly Limit Reached",
        description:
          "You've reached your monthly usage limit. Your limit will reset at the start of next month, or reach out if you need more capacity.",
      };
    case "user_per_minute":
      return {
        title: "Slow Down",
        description:
          "You're sending messages too quickly. Please wait a moment before trying again.",
      };
  }
}

export function RateLimitDialog({ rateLimitExceeded, onClose }: RateLimitDialogProps) {
  if (!rateLimitExceeded) return null;

  const { title, description } = getMessage(rateLimitExceeded.type);
  const isPerMinute = rateLimitExceeded.type === "user_per_minute";

  return (
    <Dialog open={!!rateLimitExceeded} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {!isPerMinute && (
          <DialogBody>
            <Button asChild variant="default" className="w-full">
              <a
                href="https://discord.gg/HCC76Zt82Y"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2"
              >
                <ExternalLink className="h-4 w-4" />
                Reach out on Discord
              </a>
            </Button>
          </DialogBody>
        )}
      </DialogContent>
    </Dialog>
  );
}

/**
 * Extract rate limit info from an oRPC error
 */
export function extractRateLimitExceeded(error: unknown): RateLimitExceeded | null {
  if (!error || typeof error !== "object") return null;

  const errorObj = error as Record<string, unknown>;
  const data = errorObj.data as Record<string, unknown> | undefined;

  if (!data || typeof data !== "object") return null;

  const rateLimitExceeded = data.rateLimitExceeded as RateLimitExceeded | undefined;

  if (
    rateLimitExceeded &&
    typeof rateLimitExceeded === "object" &&
    "type" in rateLimitExceeded &&
    "limit" in rateLimitExceeded &&
    "current" in rateLimitExceeded
  ) {
    return rateLimitExceeded;
  }

  return null;
}
