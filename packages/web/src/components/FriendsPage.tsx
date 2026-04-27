import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Check, Gamepad2, Link2, UserPlus, Users, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { FriendCodeCard } from "@/components/FriendCodeCard";
import { FriendsList } from "@/components/FriendsList";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PageContainer } from "@/components/ui/page-container";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CLIENT_ERROR_MESSAGES, getErrorCode, orpc, orpcClient } from "@/lib/api";

export function FriendsPage() {
  const { data: incomingRequests } = useQuery(orpc.friends.incomingRequests.queryOptions());
  const incomingCount = incomingRequests?.length ?? 0;

  return (
    <PageContainer centered className="max-w-2xl pb-16">
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <Users className="h-7 w-7 text-primary" />
          <h1 className="text-2xl font-bold">Friends</h1>
        </div>

        <GameInvitesSection />

        <Tabs defaultValue="friends">
          <TabsList className="w-full">
            <TabsTrigger value="friends" className="flex-1">
              Friends
            </TabsTrigger>
            <TabsTrigger value="incoming" className="flex-1">
              Incoming
              {incomingCount > 0 && (
                <span className="ml-1.5 inline-flex min-w-5 items-center justify-center rounded-full bg-primary px-1 text-xs font-medium text-primary-foreground h-5">
                  {incomingCount}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger value="outgoing" className="flex-1">
              Outgoing
            </TabsTrigger>
          </TabsList>

          <TabsContent value="friends">
            <FriendsList />
          </TabsContent>
          <TabsContent value="incoming">
            <IncomingRequests />
          </TabsContent>
          <TabsContent value="outgoing">
            <OutgoingRequests />
          </TabsContent>
        </Tabs>

        <AddFriendCard />

        <FriendCodeCard compact />
      </div>
    </PageContainer>
  );
}

function GameInvitesSection() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { data: invites, isLoading } = useQuery(orpc.friends.gameInvites.queryOptions());

  const dismissMutation = useMutation(
    orpc.friends.dismissGameInvite.mutationOptions({
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: orpc.friends.gameInvites.key() });
      },
    }),
  );

  if (isLoading || !invites || invites.length === 0) return null;

  return (
    <Card className="border-primary/20 bg-primary/5">
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Gamepad2 className="h-4 w-4 text-primary" />
          Game Invites
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {invites.map((invite) => (
          <div
            key={invite.id}
            className="flex items-center justify-between px-4 py-3 rounded-lg border border-border bg-card"
          >
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <Avatar className="h-10 w-10 shrink-0">
                <AvatarImage src={invite.fromUserAvatarUrl ?? undefined} />
                <AvatarFallback className="text-sm">
                  {(invite.fromUserUsername ?? invite.fromUserName)?.[0]?.toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <p className="font-medium text-sm truncate">
                  {invite.fromUserUsername ?? invite.fromUserName}
                </p>
                <p className="text-xs text-muted-foreground truncate">
                  invited you to play <span className="font-medium">{invite.gameTitle}</span>
                </p>
              </div>
            </div>
            <div className="flex gap-1.5 shrink-0 ml-2">
              <Button
                size="sm"
                onClick={() => {
                  dismissMutation.mutate({ id: invite.id });
                  navigate({
                    to: "/discover/play/$gameId",
                    params: { gameId: String(invite.gameId) },
                    search: { lobbyId: invite.lobbyId, password: invite.lobbyPassword },
                  });
                }}
              >
                Join
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => dismissMutation.mutate({ id: invite.id })}
                disabled={dismissMutation.isPending}
                className="text-muted-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function AddFriendCard() {
  const queryClient = useQueryClient();
  const [code, setCode] = useState("");
  const [sending, setSending] = useState(false);

  const handleSendRequest = async () => {
    if (!code.trim()) return;
    setSending(true);
    try {
      const result = await orpcClient.friends.sendRequest({ code: code.trim() });
      if (result.status === "accepted") {
        toast.success("You're now friends! They had already sent you a request.");
        queryClient.invalidateQueries({ queryKey: orpc.friends.listFriends.key() });
      } else {
        toast.success("Friend request sent!");
        queryClient.invalidateQueries({ queryKey: orpc.friends.outgoingRequests.key() });
      }
      setCode("");
    } catch (err: unknown) {
      const errorCode = getErrorCode(err);
      if (errorCode && CLIENT_ERROR_MESSAGES[errorCode]) {
        toast.error(CLIENT_ERROR_MESSAGES[errorCode]);
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <UserPlus className="h-4 w-4" />
          Add Friend
        </CardTitle>
        <CardDescription>Enter a friend code to send a request</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex gap-2">
          <Input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="AB12CD"
            maxLength={6}
            className="font-mono text-center tracking-wider uppercase"
          />
          <Button onClick={handleSendRequest} disabled={sending || code.length < 6}>
            {sending ? "Sending..." : "Send"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function IncomingRequests() {
  const queryClient = useQueryClient();
  const { data: requests, isLoading } = useQuery(orpc.friends.incomingRequests.queryOptions());

  const acceptMutation = useMutation(
    orpc.friends.acceptRequest.mutationOptions({
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: orpc.friends.incomingRequests.key() });
        queryClient.invalidateQueries({ queryKey: orpc.friends.listFriends.key() });
        toast.success("Friend request accepted!");
      },
    }),
  );

  const declineMutation = useMutation(
    orpc.friends.declineRequest.mutationOptions({
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: orpc.friends.incomingRequests.key() });
      },
    }),
  );

  if (isLoading) {
    return <FriendsListSkeleton />;
  }

  if (!requests || requests.length === 0) {
    return (
      <EmptyFriendsState
        icon={<UserPlus className="h-10 w-10 text-muted-foreground/50" />}
        title="No incoming requests"
        description="When someone sends you a friend request, it'll appear here"
      />
    );
  }

  return (
    <div className="space-y-2">
      {requests.map((req) => (
        <div
          key={req.id}
          className="flex items-center justify-between px-4 py-3 rounded-lg border border-border bg-card"
        >
          <div className="flex items-center gap-3">
            <Avatar className="h-10 w-10">
              <AvatarImage src={req.fromUserAvatarUrl ?? undefined} />
              <AvatarFallback className="text-sm">
                {(req.fromUserUsername ?? req.fromUserName)?.[0]?.toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <p className="font-medium text-sm">{req.fromUserUsername ?? req.fromUserName}</p>
          </div>
          <div className="flex gap-1.5">
            <Button
              size="sm"
              onClick={() => acceptMutation.mutate({ id: req.id })}
              disabled={acceptMutation.isPending || declineMutation.isPending}
            >
              <Check className="h-3.5 w-3.5 mr-1" />
              Accept
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => declineMutation.mutate({ id: req.id })}
              disabled={acceptMutation.isPending || declineMutation.isPending}
              className="text-muted-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
}

function OutgoingRequests() {
  const queryClient = useQueryClient();
  const { data: requests, isLoading } = useQuery(orpc.friends.outgoingRequests.queryOptions());

  const cancelMutation = useMutation(
    orpc.friends.cancelRequest.mutationOptions({
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: orpc.friends.outgoingRequests.key() });
        toast.success("Request canceled");
      },
    }),
  );

  if (isLoading) {
    return <FriendsListSkeleton />;
  }

  if (!requests || requests.length === 0) {
    return (
      <EmptyFriendsState
        icon={<Link2 className="h-10 w-10 text-muted-foreground/50" />}
        title="No outgoing requests"
        description="Requests you've sent will appear here"
      />
    );
  }

  return (
    <div className="space-y-2">
      {requests.map((req) => (
        <div
          key={req.id}
          className="flex items-center justify-between px-4 py-3 rounded-lg border border-border bg-card"
        >
          <div className="flex items-center gap-3">
            <Avatar className="h-10 w-10">
              <AvatarImage src={req.toUserAvatarUrl ?? undefined} />
              <AvatarFallback className="text-sm">
                {(req.toUserUsername ?? req.toUserName)?.[0]?.toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div>
              <p className="font-medium text-sm">{req.toUserUsername ?? req.toUserName}</p>
              <p className="text-xs text-muted-foreground">Pending</p>
            </div>
          </div>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => cancelMutation.mutate({ id: req.id })}
            disabled={cancelMutation.isPending}
            className="text-muted-foreground hover:text-destructive"
          >
            Cancel
          </Button>
        </div>
      ))}
    </div>
  );
}

interface EmptyFriendsStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
}

function EmptyFriendsState({ icon, title, description }: EmptyFriendsStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      {icon}
      <p className="mt-3 font-medium text-foreground">{title}</p>
      <p className="mt-1 text-sm text-muted-foreground max-w-xs">{description}</p>
    </div>
  );
}

function FriendsListSkeleton() {
  return (
    <div className="space-y-2">
      {Array.from({ length: 3 }).map((_, i) => (
        <div key={i} className="h-16 bg-muted/50 animate-pulse rounded-lg" />
      ))}
    </div>
  );
}
