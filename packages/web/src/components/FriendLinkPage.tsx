import { useNavigate } from "@tanstack/react-router";
import { Check, Heart, Swords, UserPlus, UserX, XCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import { LogoBrand } from "@/components/ui/logo";
import { PageContainer } from "@/components/ui/page-container";
import { getErrorCode, orpcClient } from "@/lib/api";
import { useSession } from "@/lib/auth";

type FriendRequestResult =
  | { type: "sent" }
  | { type: "became_friends" }
  | { type: "already_friends" }
  | { type: "already_pending" }
  | { type: "self" }
  | { type: "not_found" }
  | { type: "error"; message: string };

interface FriendLinkPageProps {
  code: string;
  gameId?: number;
  puzzles?: boolean;
}

export function FriendLinkPage({ code, gameId, puzzles }: FriendLinkPageProps) {
  const { data: session, isPending: sessionPending } = useSession();
  const navigate = useNavigate();
  const isLoggedIn = !!session?.user;
  const isChallenge = gameId != null;

  if (sessionPending) {
    return (
      <FriendLinkLayout>
        <LoadingSpinner />
      </FriendLinkLayout>
    );
  }

  if (!isLoggedIn) {
    const params = new URLSearchParams();
    if (gameId) params.set("gameId", String(gameId));
    if (puzzles) params.set("puzzles", "true");
    const qs = params.toString();
    const signInRedirect = `/friend/${code}${qs ? `?${qs}` : ""}`;

    return (
      <FriendLinkLayout>
        <Card className="border-0 shadow-lg">
          <CardContent className="pt-8 pb-8 px-8 text-center">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-primary/10 mb-4">
              <UserPlus className="h-8 w-8 text-primary" />
            </div>
            <h2 className="text-xl font-bold mb-2">
              {isChallenge ? "Game Challenge" : "Friend Invite"}
            </h2>
            <p className="text-muted-foreground mb-6">Sign in to continue</p>
            <Button
              size="lg"
              className="w-full"
              onClick={() =>
                navigate({
                  to: "/sign-in",
                  search: { redirect: signInRedirect },
                })
              }
            >
              Sign in to continue
            </Button>
          </CardContent>
        </Card>
      </FriendLinkLayout>
    );
  }

  if (isChallenge) {
    return (
      <FriendLinkLayout>
        <ChallengeFlow code={code} gameId={gameId} />
      </FriendLinkLayout>
    );
  }

  return (
    <FriendLinkLayout>
      <StandardFriendFlow code={code} />
    </FriendLinkLayout>
  );
}

// --- Challenge flow (gameId present) ---

interface ChallengeFlowProps {
  code: string;
  gameId: number;
}

function ChallengeFlow({ code, gameId }: ChallengeFlowProps) {
  const navigate = useNavigate();
  const [senderName, setSenderName] = useState<string | null>(null);
  const [senderScore, setSenderScore] = useState<number | null>(null);
  const [gameTitle, setGameTitle] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    async function lookup() {
      try {
        const user = await orpcClient.friends.lookupByCode({ code, gameId });
        setSenderName(user.username ?? user.name);
        setSenderScore(user.lastScore ?? null);
        setGameTitle(user.gameTitle ?? null);
      } catch {
        setError("Invalid friend code");
      } finally {
        setLoading(false);
      }
    }
    lookup();
  }, [code, gameId]);

  const goToGame = () => {
    navigate({ to: "/discover/play/$gameId", params: { gameId: String(gameId) } });
  };

  const handleAcceptAndPlay = async () => {
    setSending(true);
    try {
      await orpcClient.friends.sendRequest({ code });
    } finally {
      setSending(false);
      goToGame();
    }
  };

  if (loading) {
    return (
      <Card className="border-0 shadow-lg">
        <CardContent className="py-12 text-center">
          <LoadingSpinner />
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="border-0 shadow-lg">
        <CardContent className="pt-8 pb-8 px-8 text-center">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-destructive/10 mb-4">
            <XCircle className="h-8 w-8 text-destructive" />
          </div>
          <h2 className="text-xl font-bold mb-1">{error}</h2>
          <div className="mb-6" />
          <Button className="w-full" onClick={goToGame}>
            Play game
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-0 shadow-lg">
      <CardContent className="pt-8 pb-8 px-8 text-center">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-primary/10 mb-4">
          <Swords className="h-8 w-8 text-primary" />
        </div>
        <h2 className="text-xl font-bold mb-1">
          {senderName} challenged you{gameTitle ? ` to ${gameTitle}` : ""}!
        </h2>
        {senderScore != null ? (
          <p className="text-muted-foreground mb-6">They scored {senderScore}. Can you beat it?</p>
        ) : (
          <p className="text-muted-foreground mb-6">Add them as a friend and play</p>
        )}
        <div className="space-y-2">
          <Button className="w-full" onClick={handleAcceptAndPlay} disabled={sending}>
            {sending ? "Adding friend..." : "Accept friend & play"}
          </Button>
          <Button className="w-full" variant="outline" onClick={goToGame}>
            Just play
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

// --- Standard friend flow (no gameId) ---

function StandardFriendFlow({ code }: { code: string }) {
  const navigate = useNavigate();
  const [result, setResult] = useState<FriendRequestResult | null>(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (result) return;

    async function sendRequest() {
      setSending(true);
      try {
        const result = await orpcClient.friends.sendRequest({ code });
        setResult(result.status === "accepted" ? { type: "became_friends" } : { type: "sent" });
      } catch (err: unknown) {
        const errorCode = getErrorCode(err);

        switch (errorCode) {
          case "SELF_NOT_ALLOWED":
            setResult({ type: "self" });
            break;
          case "ALREADY_FRIENDS":
            setResult({ type: "already_friends" });
            break;
          case "REQUEST_ALREADY_PENDING":
            setResult({ type: "already_pending" });
            break;
          case "USER_NOT_FOUND":
            setResult({ type: "not_found" });
            break;
          default:
            setResult({ type: "error", message: "Something went wrong" });
        }
      } finally {
        setSending(false);
      }
    }

    sendRequest();
  }, [code, result]);

  const onContinue = () => navigate({ to: "/" });
  const onGoFriends = () => navigate({ to: "/friends" });

  if (sending || !result) {
    return (
      <Card className="border-0 shadow-lg">
        <CardContent className="py-12 text-center">
          <LoadingSpinner />
          <p className="text-muted-foreground mt-4">Sending friend request...</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <FriendRequestResultView result={result} onContinue={onContinue} onGoFriends={onGoFriends} />
  );
}

// --- Shared components ---

function FriendLinkLayout({ children }: { children: React.ReactNode }) {
  return (
    <PageContainer className="justify-center bg-linear-to-b from-background to-muted/30">
      <div className="flex items-center justify-center">
        <div className="w-full max-w-sm">
          <LogoBrand className="mb-6" />
          {children}
        </div>
      </div>
    </PageContainer>
  );
}

interface FriendRequestResultViewProps {
  result: FriendRequestResult;
  onContinue: () => void;
  onGoFriends: () => void;
}

function FriendRequestResultView({
  result,
  onContinue,
  onGoFriends,
}: FriendRequestResultViewProps) {
  const content = getResultContent(result, { onContinue, onGoFriends });

  return (
    <Card className="border-0 shadow-lg">
      <CardContent className="pt-8 pb-8 px-8 text-center">
        <div
          className={`inline-flex items-center justify-center w-16 h-16 rounded-full ${content.iconBg} mb-4`}
        >
          {content.icon}
        </div>
        <h2 className="text-xl font-bold mb-1">{content.title}</h2>
        {content.description && <p className="text-muted-foreground mb-6">{content.description}</p>}
        {!content.description && <div className="mb-6" />}
        {content.actions}
      </CardContent>
    </Card>
  );
}

function getResultContent(
  result: FriendRequestResult,
  handlers: Pick<FriendRequestResultViewProps, "onContinue" | "onGoFriends">,
) {
  const { onContinue, onGoFriends } = handlers;

  switch (result.type) {
    case "sent":
      return {
        icon: <Check className="h-8 w-8 text-green-600" />,
        iconBg: "bg-green-100",
        title: "Friend request sent!",
        description: "They'll see your request soon.",
        actions: (
          <Button className="w-full" onClick={onContinue}>
            Continue
          </Button>
        ),
      };
    case "became_friends":
      return {
        icon: <Heart className="h-8 w-8 text-pink-500 fill-pink-500" />,
        iconBg: "bg-pink-100",
        title: "You're now friends!",
        description: "They had already sent you a request.",
        actions: (
          <Button className="w-full" onClick={onGoFriends}>
            View friends
          </Button>
        ),
      };
    case "already_friends":
      return {
        icon: <Heart className="h-8 w-8 text-pink-500 fill-pink-500" />,
        iconBg: "bg-pink-100",
        title: "You're already friends!",
        description: null,
        actions: (
          <Button className="w-full" onClick={onGoFriends}>
            View friends
          </Button>
        ),
      };
    case "already_pending":
      return {
        icon: <UserPlus className="h-8 w-8 text-amber-600" />,
        iconBg: "bg-amber-100",
        title: "Request already sent",
        description: "Waiting for them to accept.",
        actions: (
          <Button className="w-full" variant="outline" onClick={onContinue}>
            Continue
          </Button>
        ),
      };
    case "self":
      return {
        icon: <UserX className="h-8 w-8 text-muted-foreground" />,
        iconBg: "bg-muted",
        title: "That's your own code!",
        description: "Share it with friends so they can add you.",
        actions: (
          <Button className="w-full" variant="outline" onClick={onContinue}>
            Continue
          </Button>
        ),
      };
    case "not_found":
      return {
        icon: <XCircle className="h-8 w-8 text-destructive" />,
        iconBg: "bg-destructive/10",
        title: "Invalid code",
        description: "This friend code doesn't match any user.",
        actions: (
          <Button className="w-full" variant="outline" onClick={onContinue}>
            Continue
          </Button>
        ),
      };
    case "error":
      return {
        icon: <XCircle className="h-8 w-8 text-destructive" />,
        iconBg: "bg-destructive/10",
        title: "Something went wrong",
        description: result.message,
        actions: (
          <Button className="w-full" variant="outline" onClick={onContinue}>
            Continue
          </Button>
        ),
      };
  }
}
