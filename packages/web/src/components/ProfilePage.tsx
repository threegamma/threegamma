import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Dices, Edit, User } from "lucide-react";
import { useState } from "react";
import { AchievementsCard } from "@/components/AchievementsCard";
import { AvatarEditor } from "@/components/AvatarEditor";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageContainer } from "@/components/ui/page-container";
import { orpc, orpcClient } from "@/lib/api";

export function ProfilePage() {
  const queryClient = useQueryClient();
  const { data: user, isLoading } = useQuery({
    ...orpc.user.getProfile.queryOptions(),
    refetchOnWindowFocus: false,
    refetchOnMount: false,
    staleTime: 30 * 60 * 1000, // 30 minutes
  });

  const [username, setUsername] = useState("");
  const [usernameError, setUsernameError] = useState<string | null>(null);
  const [usernameSuccess, setUsernameSuccess] = useState(false);
  const [isGeneratingUsername, setIsGeneratingUsername] = useState(false);
  const [isAvatarEditorOpen, setIsAvatarEditorOpen] = useState(false);

  const updateUsernameMutation = useMutation(
    orpc.user.updateUsername.mutationOptions({
      onSuccess: async () => {
        await queryClient.invalidateQueries({ queryKey: orpc.user.getProfile.key() });
        setUsername("");
        setUsernameError(null);
        setUsernameSuccess(true);
      },
      onError: (error) => {
        setUsernameError(error.message || "Failed to update username");
        setUsernameSuccess(false);
      },
    }),
  );

  const handleGenerateUsername = async () => {
    setIsGeneratingUsername(true);
    setUsernameError(null);

    try {
      const result = await orpcClient.user.generateRandomUsername();
      setUsername(result.username);
    } catch (err) {
      setUsernameError("Failed to generate username");
      console.error("Username generation error:", err);
    } finally {
      setIsGeneratingUsername(false);
    }
  };

  const handleUpdateUsername = () => {
    if (!username || username === user?.username) {
      setUsernameError("Please enter a different username");
      return;
    }

    if (username.length < 3 || username.length > 20) {
      setUsernameError("Username must be between 3 and 20 characters");
      return;
    }

    updateUsernameMutation.mutate({ username });
  };

  if (isLoading) {
    return (
      <PageContainer className="max-w-2xl">
        <div className="text-center">Loading...</div>
      </PageContainer>
    );
  }

  if (!user) {
    return (
      <PageContainer className="max-w-2xl">
        <div className="text-center text-red-600">Failed to load profile</div>
      </PageContainer>
    );
  }

  return (
    <PageContainer className="max-w-2xl pb-16">
      <div>
        <h1 className="text-3xl font-bold mb-8">Profile</h1>

        <div className="space-y-6">
          {/* Avatar Section */}
          <Card>
            <CardHeader>
              <CardTitle>Your profile picture</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col items-center gap-4">
              <AvatarEditor
                currentAvatarUrl={user.avatarUrl}
                username={user.username || "user"}
                open={isAvatarEditorOpen}
                onOpenChange={setIsAvatarEditorOpen}
              >
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setIsAvatarEditorOpen(true)}
                  className="group relative h-auto cursor-pointer rounded-full p-0 hover:bg-transparent"
                >
                  <Avatar className="w-32 h-32">
                    <AvatarImage src={user.avatarUrl || undefined} alt={user.name} />
                    <AvatarFallback className="text-4xl bg-brand-primary/10">
                      <User className="h-16 w-16 text-brand-primary" />
                    </AvatarFallback>
                  </Avatar>
                  <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/50 opacity-0 transition-opacity group-hover:opacity-100">
                    <Edit className="w-8 h-8 text-white" />
                  </div>
                </Button>
              </AvatarEditor>
            </CardContent>
          </Card>

          {/* Username Section */}
          <Card>
            <CardHeader>
              <CardTitle>Username</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Current Username</Label>
                <div className="text-lg font-semibold">@{user.username}</div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="new-username">New Username</Label>
                <div className="flex gap-2">
                  <Input
                    id="new-username"
                    type="text"
                    value={username}
                    onChange={(e) => {
                      setUsername(e.target.value);
                      setUsernameSuccess(false);
                    }}
                    placeholder="3-20 characters"
                    className="flex-1"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={handleGenerateUsername}
                    disabled={isGeneratingUsername}
                    title="Generate random username"
                  >
                    <Dices className={`h-4 w-4 ${isGeneratingUsername ? "animate-spin" : ""}`} />
                  </Button>
                </div>
                {usernameError && <div className="text-sm text-red-600">{usernameError}</div>}
                {usernameSuccess && <div className="text-sm text-green-600">Username updated</div>}
              </div>

              <Button
                onClick={handleUpdateUsername}
                disabled={updateUsernameMutation.isPending || !username}
              >
                {updateUsernameMutation.isPending ? "Updating..." : "Update Username"}
              </Button>
            </CardContent>
          </Card>

          <AchievementsCard />

          {/* Account Details Section */}
          <Card>
            <CardHeader>
              <CardTitle>Account Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Name</Label>
                <div className="text-lg">{user.name}</div>
              </div>

              <div className="space-y-2">
                <Label>Email</Label>
                <div className="text-lg">{user.email}</div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </PageContainer>
  );
}
