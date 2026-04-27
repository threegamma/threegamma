// PostHog utility functions
declare global {
  interface Window {
    posthog: {
      identify: (id: string, properties?: Record<string, unknown>) => void;
      reset: () => void;
      capture: (event: string, properties?: Record<string, unknown>) => void;
      opt_in_capturing: () => void;
      opt_out_capturing: () => void;
      get_explicit_consent_status: () => "granted" | "denied" | "pending";
    };
  }
}

export const identifyUser = (user: {
  id: string;
  email?: string;
  name?: string;
}): Promise<void> => {
  if (typeof window !== "undefined" && window.posthog) {
    window.posthog.identify(user.id, {
      email: user.email,
      name: user.name,
    });
  }
  return Promise.resolve();
};

export const resetUser = () => {
  if (typeof window !== "undefined" && window.posthog) {
    window.posthog.reset();
  }
};

export const captureEvent = (event: string, properties?: Record<string, unknown>) => {
  if (typeof window !== "undefined" && window.posthog) {
    window.posthog.capture(event, properties);
  }
};
