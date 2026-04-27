import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { UserMinus, Users } from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { orpc } from "@/lib/api";

export function FriendsList() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery(orpc.friends.listFriends.queryOptions());

  const removeMutation = useMutation(
    orpc.friends.removeFriend.mutationOptions({
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: orpc.friends.listFriends.key() });
        toast.success("Friend removed");
      },
    }),
  );

  if (isLoading) {
    return <FriendsListSkeleton />;
  }

  const friends = data?.friends ?? [];

  if (friends.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <Users className="h-10 w-10 text-muted-foreground/50" />
        <p className="mt-3 font-medium text-foreground">No friends yet</p>
        <p className="mt-1 text-sm text-muted-foreground max-w-xs">
          Add friends using their code or share your link
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {friends.map((friend) => (
        <div
          key={friend.id}
          className="flex items-center justify-between px-4 py-3 rounded-lg border border-border bg-card"
        >
          <div className="flex items-center gap-3">
            <Avatar className="h-10 w-10">
              <AvatarImage src={friend.avatarUrl ?? undefined} />
              <AvatarFallback className="text-sm">
                {(friend.username ?? friend.name)?.[0]?.toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div>
              <p className="font-medium text-sm">{friend.username ?? friend.name}</p>
              {friend.username && friend.name !== friend.username && (
                <p className="text-xs text-muted-foreground">{friend.name}</p>
              )}
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => removeMutation.mutate({ friendUserId: friend.id })}
            disabled={removeMutation.isPending}
            className="text-muted-foreground hover:text-destructive"
            title="Remove friend"
          >
            <UserMinus className="h-4 w-4" />
          </Button>
        </div>
      ))}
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
