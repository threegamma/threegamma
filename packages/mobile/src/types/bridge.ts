interface HapticFeedbackMessage {
  type: "HAPTIC_FEEDBACK";
  payload: {
    style: "light" | "medium" | "heavy";
  };
}

interface ShareMessage {
  type: "SHARE";
  payload: {
    title: string;
    message: string;
    url?: string;
  };
}

interface OpenExternalMessage {
  type: "OPEN_EXTERNAL";
  payload: {
    url: string;
  };
}

interface RegisterPushTokenMessage {
  type: "REGISTER_PUSH_TOKEN";
  payload: {
    token: string;
  };
}

interface AnalyticsEventMessage {
  type: "ANALYTICS_EVENT";
  payload: {
    event: string;
    properties?: Record<string, unknown>;
  };
}

export type BridgeMessage =
  | HapticFeedbackMessage
  | ShareMessage
  | OpenExternalMessage
  | RegisterPushTokenMessage
  | AnalyticsEventMessage;

export interface NativeToWebMessage {
  type: "PUSH_NOTIFICATION" | "APP_STATE_CHANGE" | "DEEP_LINK";
  payload: unknown;
}
