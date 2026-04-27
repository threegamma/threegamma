import { useState } from "react";
import { Button } from "@/components/ui/button";

type ConsentStatus = "granted" | "denied" | "pending";

const CONSENT_KEY = "fd_cookie_consent";

function getConsentStatus(): ConsentStatus {
  if (typeof window === "undefined") return "pending";
  const stored = localStorage.getItem(CONSENT_KEY);
  if (stored === "granted" || stored === "denied") return stored;
  return "pending";
}

function setConsent(status: "granted" | "denied") {
  localStorage.setItem(CONSENT_KEY, status);
  if (status === "granted") {
    window.posthog?.opt_in_capturing();
  } else {
    window.posthog?.opt_out_capturing();
  }
}

export function CookieBanner() {
  const [status, setStatus] = useState<ConsentStatus>(getConsentStatus);

  if (status !== "pending") return null;

  const accept = () => {
    setConsent("granted");
    setStatus("granted");
  };

  const decline = () => {
    setConsent("denied");
    setStatus("denied");
  };

  return (
    <div className="fixed inset-x-0 bottom-0 z-50 animate-in fade-in slide-in-from-bottom-4 duration-300">
      <div className="border-t border-border bg-card px-4 shadow-lg sm:px-6">
        <div className="mx-auto flex max-w-4xl flex-col items-center gap-4 py-4 sm:flex-row sm:justify-between sm:gap-6 sm:py-2">
          <div className="flex flex-col items-center gap-3 text-center sm:flex-row sm:items-center sm:gap-4 sm:text-left">
            <img src="/images/cookie.png" alt="" className="size-16 shrink-0 sm:size-24" />
            <p className="text-sm text-foreground sm:text-base">
              We use cookies to understand how you use Fifth Door and to help us improve. You can
              accept all cookies or continue with essential cookies only.
            </p>
          </div>
          <div className="flex w-full shrink-0 gap-2 sm:w-auto">
            <Button className="flex-1 sm:flex-none" onClick={accept}>
              Accept all
            </Button>
            <Button className="flex-1 sm:flex-none" variant="outline" onClick={decline}>
              Essential only
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
