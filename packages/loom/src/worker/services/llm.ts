import type { WorkerProgressEvent, WorkerRequest } from "../DenoPoolManager";
import type { MethodRegistry } from "./types";

type LLMSvc = WorkerRequest["actualServices"]["llm"];

export const llmMethods: MethodRegistry<LLMSvc> = {
  call: async (args, svc, context) => {
    const callId = args[0] as string;
    if (context?.onProgress) {
      context.onProgress({ stage: "llm_call", callId });
    }

    // Wire progress callback for retry notifications if supported
    const hasProgressCallback =
      "setProgressCallback" in svc &&
      typeof (svc as Record<string, unknown>).setProgressCallback === "function";
    if (hasProgressCallback && context?.onProgress) {
      (
        svc as {
          setProgressCallback: (cb: ((event: WorkerProgressEvent) => void) | null) => void;
        }
      ).setProgressCallback(context.onProgress);
    }

    try {
      return await svc.call(callId, args[1] as Record<string, unknown>);
    } finally {
      if (hasProgressCallback) {
        (svc as { setProgressCallback: (cb: null) => void }).setProgressCallback(null);
      }
    }
  },
};
