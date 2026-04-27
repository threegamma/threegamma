import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface DeleteSessionDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  sessionTitle: string;
}

export function DeleteSessionDialog({
  isOpen,
  onClose,
  onConfirm,
  sessionTitle,
}: DeleteSessionDialogProps) {
  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete Chat</DialogTitle>
        </DialogHeader>
        <DialogBody>
          <p className="text-muted-foreground">
            Are you sure you want to delete{" "}
            <strong className="text-foreground">"{sessionTitle}"</strong>?
          </p>
          <p className="text-sm text-muted-foreground mt-2">This action cannot be undone.</p>
        </DialogBody>
        <DialogFooter className="flex-row justify-start gap-3 pt-4 border-t border-border">
          <Button onClick={onClose} variant="secondary" className="flex-1">
            Cancel
          </Button>
          <Button
            onClick={() => {
              onConfirm();
              onClose();
            }}
            variant="destructive"
            className="flex-1"
          >
            Delete
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
