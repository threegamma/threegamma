import {
  ADAPTIVE_THINKING_MODEL_KEYS,
  LOOM_AGENT_EFFORT_LABELS,
  LOOM_AGENT_EFFORT_LEVELS,
  LOOM_AGENT_MODEL_KEYS,
  LOOM_AGENT_MODEL_LABELS,
  type LoomAgentEffort,
  type LoomAgentModelKey,
} from "@fifth-door/loom";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useIsAdmin } from "@/lib/auth";
import { readSessionDefaults, writeSessionDefaults } from "./session-defaults";

interface NewSessionDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (
    modelKey: LoomAgentModelKey,
    effort?: LoomAgentEffort,
    disableThinking?: boolean,
    agentType?: string,
  ) => void;
  defaultModelKey: LoomAgentModelKey;
}

export function NewSessionDialog({
  isOpen,
  onClose,
  onSubmit,
  defaultModelKey: _defaultModelKey,
}: NewSessionDialogProps) {
  const isAdmin = useIsAdmin();
  const initialDefaults = readSessionDefaults();

  const [modelKey, setModelKey] = useState<LoomAgentModelKey>(initialDefaults.modelKey);
  const [effort, setEffort] = useState(initialDefaults.effort);
  const [disableThinking, setDisableThinking] = useState(initialDefaults.disableThinking);
  const [useOrchestrated, setUseOrchestrated] = useState(
    initialDefaults.agentType === "orchestrated",
  );

  useEffect(() => {
    writeSessionDefaults({
      modelKey,
      effort,
      disableThinking,
      agentType: useOrchestrated ? "orchestrated" : undefined,
    });
  }, [modelKey, effort, disableThinking, useOrchestrated]);

  const isAnthropicModel = !modelKey.startsWith("GPT_");
  const supportsAdaptiveThinking = ADAPTIVE_THINKING_MODEL_KEYS.includes(modelKey);

  const handleSubmit = () => {
    onSubmit(
      modelKey,
      effort,
      isAdmin ? disableThinking : false,
      isAdmin && useOrchestrated ? "orchestrated" : undefined,
    );
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New Session</DialogTitle>
        </DialogHeader>

        <DialogBody>
          <div className="mb-4">
            <label htmlFor="model-select" className="mb-2 block text-sm text-muted-foreground">
              Model
            </label>
            <Select
              value={modelKey}
              onValueChange={(value) => setModelKey(value as LoomAgentModelKey)}
            >
              <SelectTrigger
                id="model-select"
                className="w-full bg-background text-foreground focus-visible:ring-blue-500"
              >
                <SelectValue placeholder="Select model" />
              </SelectTrigger>
              <SelectContent>
                {LOOM_AGENT_MODEL_KEYS.map((key) => (
                  <SelectItem key={key} value={key}>
                    {LOOM_AGENT_MODEL_LABELS[key]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="mt-1 text-xs text-muted-foreground">
              Model is locked for the session after creation
            </p>
          </div>

          {isAnthropicModel && (
            <div className="mb-4">
              <label htmlFor="effort-select" className="mb-2 block text-sm text-muted-foreground">
                {supportsAdaptiveThinking ? "Thinking Mode" : "Thinking Budget"}
              </label>
              <Select value={effort} onValueChange={(value) => setEffort(value as LoomAgentEffort)}>
                <SelectTrigger
                  id="effort-select"
                  className="w-full bg-background text-foreground focus-visible:ring-blue-500"
                >
                  <SelectValue placeholder="Select thinking mode" />
                </SelectTrigger>
                <SelectContent>
                  {LOOM_AGENT_EFFORT_LEVELS.map((level) => (
                    <SelectItem key={level} value={level}>
                      {LOOM_AGENT_EFFORT_LABELS[level]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="mt-1 text-xs text-muted-foreground">
                {supportsAdaptiveThinking
                  ? "Opus 4.6 uses adaptive thinking for Low/Medium/High. Non-adaptive uses fixed budget thinking."
                  : "This model uses budget thinking. Choose the budget profile that fits speed vs depth."}
              </p>
            </div>
          )}

          {isAdmin && (
            <div className="mb-4 rounded-lg border border-dashed border-border p-3">
              <div className="mb-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Developer Options
                </p>
                <p className="text-xs text-muted-foreground">
                  Only visible to admins. End users will not see these settings.
                </p>
              </div>

              <label className="flex cursor-pointer items-center gap-3">
                <input
                  type="checkbox"
                  checked={useOrchestrated}
                  onChange={(e) => setUseOrchestrated(e.target.checked)}
                  className="h-4 w-4 rounded border-border text-blue-600 focus:ring-blue-500"
                />
                <div>
                  <span className="text-sm text-foreground">Orchestrated Agent</span>
                  <p className="text-xs text-muted-foreground">
                    Uses the PM + Engineer pipeline. PM creates a spec first, then the engineer
                    implements it.
                  </p>
                </div>
              </label>

              <label className="flex cursor-pointer items-center gap-3">
                <input
                  type="checkbox"
                  checked={disableThinking}
                  onChange={(e) => setDisableThinking(e.target.checked)}
                  className="h-4 w-4 rounded border-border text-blue-600 focus:ring-blue-500"
                />
                <div>
                  <span className="text-sm text-foreground">Disable Thinking</span>
                  <p className="text-xs text-muted-foreground">
                    Anthropic only. Sends thinking mode as disabled for this session.
                  </p>
                </div>
              </label>
            </div>
          )}
        </DialogBody>

        <DialogFooter className="flex-row justify-start gap-3 border-t border-border pt-4">
          <Button onClick={onClose} variant="outline" className="flex-1">
            Cancel
          </Button>
          <Button onClick={handleSubmit} className="flex-1 font-heading">
            Start Session
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
