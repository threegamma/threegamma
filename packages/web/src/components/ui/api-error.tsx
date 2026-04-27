import { toast } from "sonner";

interface ShowAPIErrorOptions {
  title?: string;
  message?: string;
}

let isErrorToastActive = false;

export function showAPIError({
  title = "Something went wrong",
  message = "An unexpected error occurred",
}: ShowAPIErrorOptions) {
  // If there's already an error toast showing, ignore this error to avoid bombarding the user.
  if (isErrorToastActive) {
    return;
  }

  isErrorToastActive = true;

  toast.error(title, {
    description: message,
    duration: 10000,
    onDismiss: () => {
      isErrorToastActive = false;
    },
    onAutoClose: () => {
      isErrorToastActive = false;
    },
  });
}
