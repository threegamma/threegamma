import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAuthModal } from "@/contexts/AuthModalContext";
import { SignInContent } from "./SignInContent";

export function SignInModal() {
  const { isOpen, closeAuthModal } = useAuthModal();

  const currentPath = window.location.pathname + window.location.search;

  const handleSuccess = () => {
    closeAuthModal();
    window.location.reload();
  };

  const handleOpenChange = (open: boolean) => {
    if (!open) {
      closeAuthModal();
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Sign In</DialogTitle>
          <DialogDescription>Sign in to your account to continue</DialogDescription>
        </DialogHeader>
        <DialogBody>
          <SignInContent
            redirectTo={currentPath}
            onSuccess={handleSuccess}
            onNavigateAway={closeAuthModal}
            analyticsSource="modal"
            inputIdPrefix="modal"
            dividerBgClass="bg-card"
          />
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
