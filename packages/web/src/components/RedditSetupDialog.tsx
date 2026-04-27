import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { orpc } from "@/lib/api";

interface RedditSetupDialogProps {
  gameId: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type SetupPhase = "enter-subreddit" | "guided-setup";
type GuidedStep = 1 | 2 | 3;

function VerificationStatus({ status }: { status: "pending" | "verified" | null | undefined }) {
  if (status === "verified") {
    return (
      <div className="flex items-center gap-2 p-3 bg-green-50 dark:bg-green-950 rounded-lg border border-green-200 dark:border-green-800">
        <Check className="w-4 h-4 text-green-600" />
        <span className="text-sm font-medium text-green-700 dark:text-green-400">
          Connected! Your game is live on Reddit.
        </span>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2 p-3 bg-muted rounded-lg">
      <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
      <span className="text-sm text-muted-foreground">Waiting for connection...</span>
    </div>
  );
}

function StepIndicator({ currentStep, totalSteps }: { currentStep: number; totalSteps: number }) {
  return (
    <div className="flex items-center justify-center gap-2">
      {Array.from({ length: totalSteps }, (_, i) => (
        <div
          key={i}
          className={`w-2 h-2 rounded-full transition-colors ${
            i + 1 === currentStep ? "bg-primary" : "bg-muted-foreground/30"
          }`}
        />
      ))}
    </div>
  );
}

export function RedditSetupDialog({ gameId, open, onOpenChange }: RedditSetupDialogProps) {
  const [phase, setPhase] = useState<SetupPhase>("enter-subreddit");
  const [guidedStep, setGuidedStep] = useState<GuidedStep>(1);
  const [subredditName, setSubredditName] = useState("");
  const [apiKey, setApiKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [showAltInstructions, setShowAltInstructions] = useState(false);

  const queryClient = useQueryClient();

  const statusQuery = useQuery(
    orpc.subredditMapping.checkStatus.queryOptions({
      input: { gameId },
      // Poll on all guided steps
      refetchInterval: open && phase === "guided-setup" ? 5000 : false,
    }),
  );

  // When dialog opens with existing pending mapping, go straight to guided setup
  useEffect(() => {
    if (open && statusQuery.data?.connected && statusQuery.data.status === "pending") {
      setSubredditName(statusQuery.data.subredditName || "");
      setPhase("guided-setup");
    }
  }, [open, statusQuery.data]);

  const createMutation = useMutation(
    orpc.subredditMapping.create.mutationOptions({
      onSuccess: (data) => {
        setApiKey(data.apiKey);
        setPhase("guided-setup");
        setGuidedStep(1);
        queryClient.invalidateQueries({
          queryKey: orpc.subredditMapping.checkStatus.key({ input: { gameId } }),
        });
      },
      onError: (error) => {
        toast.error("Failed to create Reddit connection", {
          description: error.message,
        });
      },
    }),
  );

  const regenerateKeyMutation = useMutation(
    orpc.subredditMapping.regenerateApiKey.mutationOptions({
      onSuccess: (data) => {
        setApiKey(data.apiKey);
        toast.success("New API key generated");
        queryClient.invalidateQueries({
          queryKey: orpc.subredditMapping.checkStatus.key({ input: { gameId } }),
        });
      },
      onError: (error) => {
        toast.error("Failed to regenerate API key", {
          description: error.message,
        });
      },
    }),
  );

  const handleSubmitSubreddit = () => {
    if (!subredditName.trim()) {
      toast.error("Please enter a subreddit name");
      return;
    }
    createMutation.mutate({
      gameId,
      subredditName: subredditName.trim().replace(/^r\//, ""),
    });
  };

  const handleCopyApiKey = async () => {
    if (!apiKey) return;
    await navigator.clipboard.writeText(apiKey);
    setCopied(true);
    toast.success("API key copied to clipboard");
    setTimeout(() => setCopied(false), 2000);
  };

  const handleRegenerateKey = () => {
    regenerateKeyMutation.mutate({ gameId });
  };

  const handleClose = () => {
    onOpenChange(false);
    setTimeout(() => {
      setPhase("enter-subreddit");
      setGuidedStep(1);
      setSubredditName("");
      setApiKey(null);
      setShowAltInstructions(false);
    }, 200);
  };

  const displaySubreddit = subredditName || statusQuery.data?.subredditName || "";
  const isVerified = statusQuery.data?.status === "verified";

  // Verified state - show success
  if (isVerified && phase !== "enter-subreddit") {
    return (
      <Dialog open={open} onOpenChange={handleClose}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Check className="w-5 h-5 text-green-500" />
              Connected to Reddit!
            </DialogTitle>
            <DialogDescription>Your game is live on r/{displaySubreddit}</DialogDescription>
          </DialogHeader>
          <DialogBody className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Your game is now available on Reddit. Any updates you publish will automatically be
              reflected there.
            </p>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" asChild>
                <a
                  href={`https://reddit.com/r/${displaySubreddit}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  View Subreddit <ExternalLink className="w-3 h-3 ml-1" />
                </a>
              </Button>
              <Button className="flex-1" onClick={handleClose}>
                Done
              </Button>
            </div>
          </DialogBody>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl sm:max-w-2xl w-full">
        {/* Phase 1: Enter subreddit name */}
        {phase === "enter-subreddit" && !statusQuery.data?.connected && (
          <>
            <DialogHeader>
              <DialogTitle>Publish to Reddit</DialogTitle>
              <DialogDescription>
                Connect your game to a subreddit you moderate to let your community play it.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="subreddit">Subreddit Name</Label>
                <div className="flex gap-2">
                  <span className="flex items-center px-3 bg-muted rounded-l-md border border-r-0 text-muted-foreground">
                    r/
                  </span>
                  <Input
                    id="subreddit"
                    placeholder="yoursubreddit"
                    value={subredditName}
                    onChange={(e) => setSubredditName(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleSubmitSubreddit()}
                    className="rounded-l-none"
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  You must be a moderator of this subreddit to install the Fifth Door app.
                </p>
              </div>
              <Button
                className="w-full"
                onClick={handleSubmitSubreddit}
                disabled={createMutation.isPending || !subredditName.trim()}
              >
                {createMutation.isPending ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Creating connection...
                  </>
                ) : (
                  "Continue"
                )}
              </Button>
            </div>
          </>
        )}

        {/* Phase 2: Guided setup steps */}
        {(phase === "guided-setup" || statusQuery.data?.status === "pending") && (
          <>
            <DialogHeader>
              <DialogTitle>Set Up Reddit Connection</DialogTitle>
              <DialogDescription>
                Follow these steps to publish your game to r/{displaySubreddit}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              {/* Step content - scrollable */}
              <div className="max-h-[500px] overflow-y-auto pr-1">
                {/* Step 1: Install the app */}
                {guidedStep === 1 && (
                  <div className="space-y-4">
                    <div className="text-center">
                      <div className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-primary text-primary-foreground text-sm font-medium mb-3">
                        1
                      </div>
                      <h3 className="font-semibold text-lg">Install the Fifth Door app</h3>
                      <p className="text-sm text-muted-foreground mt-1">
                        Install the app on r/{displaySubreddit} from the Reddit Developer Platform.
                      </p>
                    </div>

                    <Button variant="outline" className="w-full" asChild>
                      <a
                        href="https://developers.reddit.com/apps/fifth-door"
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Install Fifth Door App <ExternalLink className="w-4 h-4 ml-2" />
                      </a>
                    </Button>

                    {/* Screenshots */}
                    <div className="space-y-3">
                      <img
                        src="/images/reddit-setup/reddit-app-install-1.png"
                        alt="Install the Fifth Door app"
                        className="rounded-lg border w-full"
                      />
                      <img
                        src="/images/reddit-setup/reddit-app-install-2.png"
                        alt="Approve installation"
                        className="rounded-lg border w-full"
                      />
                      <img
                        src="/images/reddit-setup/reddit-app-install-3.png"
                        alt="Select target subreddit"
                        className="rounded-lg border w-full"
                      />
                    </div>
                  </div>
                )}

                {/* Step 2: Set API key */}
                {guidedStep === 2 && (
                  <div className="space-y-4">
                    <div className="text-center">
                      <div className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-primary text-primary-foreground text-sm font-medium mb-3">
                        2
                      </div>
                      <h3 className="font-semibold text-lg">Set your API key</h3>
                      <p className="text-sm text-muted-foreground mt-1">
                        Copy this key and paste it in the Fifth Door app settings on Reddit.
                      </p>
                    </div>

                    {/* API Key section */}
                    {apiKey ? (
                      <div className="space-y-3">
                        <div className="flex gap-2">
                          <Input value={apiKey} readOnly className="font-mono text-sm" />
                          <Button variant="outline" size="icon" onClick={handleCopyApiKey}>
                            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <p className="text-sm text-muted-foreground text-center">
                          Lost your API key? Generate a new one.
                        </p>
                        <Button
                          variant="outline"
                          className="w-full"
                          onClick={handleRegenerateKey}
                          disabled={regenerateKeyMutation.isPending}
                        >
                          {regenerateKeyMutation.isPending ? (
                            <>
                              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                              Generating...
                            </>
                          ) : (
                            <>
                              <RefreshCw className="w-4 h-4 mr-2" />
                              Generate New API Key
                            </>
                          )}
                        </Button>
                      </div>
                    )}

                    {/* Happy path screenshot */}
                    <div>
                      <p className="text-xs text-muted-foreground mb-2 text-center">
                        After installing, you'll see the settings screen:
                      </p>
                      <img
                        src="/images/reddit-setup/reddit-app-install-4.png"
                        alt="Set API key in settings screen"
                        className="rounded-lg border w-full"
                      />
                    </div>

                    {/* Unhappy path - expandable */}
                    <div>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="w-full text-muted-foreground"
                        onClick={() => setShowAltInstructions(!showAltInstructions)}
                      >
                        {showAltInstructions ? "Hide" : "Can't find the settings screen?"}
                      </Button>
                      {showAltInstructions && (
                        <div className="space-y-2 pt-2">
                          <p className="text-sm text-muted-foreground">
                            If you closed the install window, you can find the settings here:
                          </p>
                          <ol className="text-sm text-muted-foreground list-decimal list-inside space-y-1">
                            <li>Go to your subreddit r/{displaySubreddit}</li>
                            <li>Open Mod Tools</li>
                            <li>Click "Installed Apps"</li>
                            <li>Find "fifth-door" and click Settings</li>
                            <li>Paste your API key in the "Fifth Door API Key" field</li>
                          </ol>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Step 3: Create game post */}
                {guidedStep === 3 && (
                  <div className="space-y-4">
                    <div className="text-center">
                      <div className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-primary text-primary-foreground text-sm font-medium mb-3">
                        3
                      </div>
                      <h3 className="font-semibold text-lg">Create your first game post</h3>
                      <p className="text-sm text-muted-foreground mt-1">
                        When you're ready to publish, create a game post from your subreddit.
                      </p>
                    </div>

                    <img
                      src="/images/reddit-setup/reddit-app-install-5.png"
                      alt="Create a new post"
                      className="rounded-lg border w-full"
                    />

                    <div className="text-sm text-muted-foreground text-center space-y-2">
                      <p>
                        In r/{displaySubreddit}, open the mod menu (⋮) and select{" "}
                        <strong>"Create a new post"</strong>.
                      </p>
                      <p className="text-xs">
                        Your game won't be posted automatically — you control when it goes live.
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Verification status - shown on all steps */}
              <VerificationStatus status={statusQuery.data?.status} />

              {/* Step indicator */}
              <StepIndicator currentStep={guidedStep} totalSteps={3} />

              {/* Navigation buttons */}
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={() => setGuidedStep((s) => (s > 1 ? ((s - 1) as GuidedStep) : s))}
                  disabled={guidedStep === 1}
                  className="flex-1"
                >
                  <ChevronLeft className="w-4 h-4 mr-1" />
                  Back
                </Button>
                {guidedStep < 3 ? (
                  <Button
                    onClick={() => setGuidedStep((s) => (s < 3 ? ((s + 1) as GuidedStep) : s))}
                    className="flex-1"
                  >
                    Next
                    <ChevronRight className="w-4 h-4 ml-1" />
                  </Button>
                ) : (
                  <Button onClick={handleClose} className="flex-1">
                    Done
                  </Button>
                )}
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
