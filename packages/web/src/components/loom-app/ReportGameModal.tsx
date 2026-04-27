import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { orpcClient } from "@/lib/api";

const REPORT_REASONS = [
  "Inappropriate or offensive content",
  "Spam or misleading description",
  "Harmful or malicious",
  "Other",
] as const;

interface ReportGameModalProps {
  isOpen: boolean;
  onClose: () => void;
  matchId?: number | null;
  gameId?: number | null;
  onReportSubmitted: () => void;
}

export function ReportGameModal({
  isOpen,
  onClose,
  matchId,
  gameId,
  onReportSubmitted,
}: ReportGameModalProps) {
  const [selectedReason, setSelectedReason] = useState<string | null>(null);
  const [detailText, setDetailText] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const effectiveReason =
    selectedReason === "Other"
      ? detailText.trim()
      : detailText.trim()
        ? `${selectedReason} — ${detailText.trim()}`
        : selectedReason;
  const canSubmit =
    selectedReason !== null && (selectedReason !== "Other" || detailText.trim().length > 0);

  const handleSubmit = async () => {
    if (!effectiveReason) return;
    setIsSubmitting(true);
    try {
      await orpcClient.matches.reportGame({
        matchId: matchId ?? undefined,
        gameId: gameId ?? undefined,
        reason: effectiveReason,
      });
      toast.success("Thanks for your report. We'll review it shortly.");
      onReportSubmitted();
    } catch {
      toast.error("Failed to submit report. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    setSelectedReason(null);
    setDetailText("");
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Report Game</DialogTitle>
          <DialogDescription>
            Select a reason for reporting this game. Your report will be reviewed by our team.
          </DialogDescription>
        </DialogHeader>

        <DialogBody className="flex flex-col gap-2">
          {REPORT_REASONS.map((reason) => (
            <Button
              key={reason}
              type="button"
              variant="outline"
              onClick={() => setSelectedReason(reason)}
              className={`h-auto w-full justify-start rounded-lg px-4 py-3 text-left text-sm font-normal ${
                selectedReason === reason
                  ? "border-orange-400 bg-orange-50 text-orange-900 hover:bg-orange-50 hover:text-orange-900"
                  : "border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50"
              }`}
            >
              {reason}
            </Button>
          ))}
          {selectedReason !== null && (
            <textarea
              value={detailText}
              onChange={(e) => setDetailText(e.target.value)}
              placeholder={
                selectedReason === "Other"
                  ? "Please describe the issue..."
                  : "Add any additional details (optional)..."
              }
              rows={3}
              className="mt-1 w-full rounded-lg border border-slate-200 px-4 py-3 text-sm text-slate-700 placeholder:text-slate-400 focus:border-orange-400 focus:outline-none focus:ring-1 focus:ring-orange-400 resize-none"
            />
          )}
        </DialogBody>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={handleClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={handleSubmit}
            disabled={!canSubmit || isSubmitting}
          >
            {isSubmitting ? "Submitting..." : "Submit Report"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
