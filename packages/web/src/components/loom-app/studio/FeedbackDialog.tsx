import { Loader2, MessageSquarePlus } from "lucide-react";
import React from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { orpcClient } from "@/lib/api";
import type { LoomSessionId, ViewMode } from "./types";

interface FeedbackMetadata {
  sessionId: LoomSessionId | null;
  gameId: number | null;
  matchId: number | null;
  matchState: Record<string, unknown> | null;
  renderer: "web" | "mweb";
  viewMode: ViewMode;
}

interface FeedbackDialogProps {
  isOpen: boolean;
  onClose: () => void;
  metadata: FeedbackMetadata;
}

export function FeedbackDialog({ isOpen, onClose, metadata }: FeedbackDialogProps) {
  const [feedbackText, setFeedbackText] = React.useState("");
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [submitted, setSubmitted] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleSubmit = async () => {
    if (!feedbackText.trim() || isSubmitting) return;

    setIsSubmitting(true);
    setError(null);

    try {
      await orpcClient.loom.submitFeedback({
        feedbackText: feedbackText.trim(),
        sessionId: metadata.sessionId,
        gameId: metadata.gameId,
        matchId: metadata.matchId,
        matchState: metadata.matchState,
        renderer: metadata.renderer,
        viewMode: metadata.viewMode,
      });
      setSubmitted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit feedback");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    setFeedbackText("");
    setSubmitted(false);
    setError(null);
    onClose();
  };

  if (submitted) {
    return (
      <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Feedback Sent</DialogTitle>
          </DialogHeader>
          <DialogBody>
            <div className="text-center py-4">
              <div
                className={`w-12 h-12 mx-auto mb-4 rounded-full bg-green-500/20 flex items-center justify-center`}
              >
                <MessageSquarePlus className="w-6 h-6 text-green-500" />
              </div>
              <p className="text-foreground">Thanks for the feedback!</p>
              <p className={`text-sm text-muted-foreground mt-2`}>
                Your input helps us improve the studio experience.
              </p>
            </div>
            <div className="flex justify-center mt-4">
              <Button onClick={handleClose}>Close</Button>
            </div>
          </DialogBody>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Share Feedback</DialogTitle>
        </DialogHeader>
        <DialogBody>
          <p className={`text-muted-foreground mb-3`}>
            Share anything on your mind — bugs, ideas, frustrations, or things you love. All
            feedback helps!
          </p>

          {error && (
            <div className="mb-3 p-2 bg-red-900/50 border border-red-700 rounded text-red-300 text-sm">
              {error}
            </div>
          )}

          <textarea
            value={feedbackText}
            onChange={(e) => setFeedbackText(e.target.value)}
            placeholder="What's on your mind?"
            rows={5}
            className="w-full bg-muted border border-border rounded-lg p-3 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            autoFocus
          />

          <p className={`text-xs text-muted-foreground mt-2`}>
            Context is automatically captured (current view, game, etc.)
          </p>
        </DialogBody>
        <DialogFooter className="flex-row justify-start gap-3 pt-4 border-t border-border">
          <Button onClick={handleClose} variant="secondary" className="flex-1">
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            className="flex-1"
            disabled={!feedbackText.trim() || isSubmitting}
          >
            {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
            {isSubmitting ? "Sending..." : "Send Feedback"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
