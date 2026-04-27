import type {
  CompetitiveLeaderboardEntry,
  HighScoreLeaderboardEntry,
  LeaderboardScope,
  LowScoreLeaderboardEntry,
  WinLossLeaderboardEntry,
} from "@fifth-door/schemas";
import { useQuery } from "@tanstack/react-query";
import { Trophy, UserPlus, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorState } from "@/components/ui/error-state";
import { Icon } from "@/components/ui/icon";
import { LoadingState } from "@/components/ui/loading-state";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { orpc } from "@/lib/api";
import { useSession } from "@/lib/auth";
import { cn } from "@/lib/utils";

interface LeaderboardPageProps {
  gameId: number;
  gameTitle: string;
  leaderboardMode: string | undefined;
  date?: string;
  /** Compact mode for embedding in victory screens */
  compact?: boolean;
}

export function LeaderboardPage({
  gameId,
  gameTitle: _gameTitle,
  leaderboardMode,
  date,
  compact = false,
}: LeaderboardPageProps) {
  const { data: session } = useSession();
  const userId = session?.user?.id;

  // Fetch friends to decide default scope
  const { data: friendsData } = useQuery({
    ...orpc.friends.listFriends.queryOptions(),
    enabled: !!userId,
  });
  const hasFriends = (friendsData?.friends?.length ?? 0) > 0;

  const [scope, setScope] = useState<LeaderboardScope>("global");
  const [scopeInitialized, setScopeInitialized] = useState(false);

  // Default to friends if user has friends
  useEffect(() => {
    if (!scopeInitialized && friendsData) {
      if (hasFriends) setScope("friends");
      setScopeInitialized(true);
    }
  }, [friendsData, hasFriends, scopeInitialized]);

  const {
    data: leaderboard,
    isLoading,
    error,
  } = useQuery(
    orpc.leaderboard.getLeaderboard.queryOptions({
      input: { gameId, limit: 100, date, scope },
    }),
  );

  const { data: userRank } = useQuery({
    ...orpc.leaderboard.getUserRank.queryOptions({
      input: { userId: userId!, gameId, date },
    }),
    enabled: !!userId && scope === "global",
  });

  if (!leaderboardMode || leaderboardMode === "none") {
    return (
      <Card>
        <CardHeader>
          <CardTitle>No Leaderboards</CardTitle>
          <CardDescription>This game doesn't track competitive rankings</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const friendsOnlyMe =
    scope === "friends" && leaderboard && leaderboard.length <= 1 && !hasFriends;

  // Compact mode for embedding in victory screens
  if (compact) {
    return (
      <div className="w-full max-w-sm mx-auto space-y-3">
        <div className="flex items-center justify-center">
          <LeaderboardScopeToggle scope={scope} onScopeChange={setScope} />
        </div>
        {isLoading && (
          <div className="py-4 text-center text-sm text-muted-foreground">Loading...</div>
        )}
        {leaderboard && leaderboard.length > 0 && (
          <CompactLeaderboard
            leaderboard={leaderboard}
            leaderboardMode={leaderboardMode}
            currentUserId={userId}
          />
        )}
        {!isLoading && friendsOnlyMe && (
          <div className="flex justify-center">
            <Button asChild size="sm" variant="outline">
              <a href="/friends" target="_top">
                <UserPlus className="h-3.5 w-3.5 mr-1.5" />
                Add Friends
              </a>
            </Button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Trophy className="h-8 w-8 text-yellow-500" />
          <div>
            <h2 className="text-xl font-semibold">
              Leaderboard
              {date && ` - ${formatLeaderboardDate(date)}`}
            </h2>
            {leaderboard && (
              <p className="text-muted-foreground">
                {leaderboard.length} {leaderboard.length === 1 ? "player" : "players"}
              </p>
            )}
          </div>
        </div>

        <LeaderboardScopeToggle scope={scope} onScopeChange={setScope} />
      </div>

      {scope === "global" && userRank && userRank.rank !== null && (
        <Card className="border-green-200 bg-green-50 py-2">
          <CardContent className="p-2">
            <div className="flex items-center gap-3">
              <Trophy className="h-6 w-6 text-green-600" />
              <div>
                <p className="font-semibold text-green-900">
                  You're ranked #{userRank.rank} on the leaderboard!
                </p>
                <p className="text-sm text-green-700">
                  {userRank.rank === 1 && "Amazing! You're in first place!"}
                  {userRank.rank === 2 && "Great job! You're in second place!"}
                  {userRank.rank === 3 && "Well done! You're in third place!"}
                  {userRank.rank > 3 && "Keep playing to climb higher!"}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {isLoading && <LoadingState message="Loading leaderboard..." />}

      {error && <ErrorState title="Failed to load leaderboard" description={error.message} />}

      {!isLoading && !error && friendsOnlyMe && (
        <div className="flex justify-center">
          <Button asChild variant="outline">
            <a href="/friends" target="_top">
              <UserPlus className="h-4 w-4 mr-1.5" />
              Add Friends
            </a>
          </Button>
        </div>
      )}

      {!isLoading && !error && scope === "global" && (!leaderboard || leaderboard.length === 0) && (
        <Card>
          <CardHeader>
            <CardTitle>Leaderboard</CardTitle>
            <CardDescription>No rankings yet. Be the first to play!</CardDescription>
          </CardHeader>
        </Card>
      )}

      {leaderboard && leaderboard.length > 0 && (
        <Card>
          <CardContent className="p-0">
            {leaderboardMode === "competitive" && (
              <CompetitiveLeaderboardTable
                entries={leaderboard as CompetitiveLeaderboardEntry[]}
                currentUserId={userId}
              />
            )}
            {leaderboardMode === "high_score" && (
              <HighScoreLeaderboardTable
                entries={leaderboard as HighScoreLeaderboardEntry[]}
                currentUserId={userId}
              />
            )}
            {leaderboardMode === "low_score" && (
              <LowScoreLeaderboardTable
                entries={leaderboard as LowScoreLeaderboardEntry[]}
                currentUserId={userId}
              />
            )}
            {leaderboardMode === "win_loss" && (
              <WinLossLeaderboardTable
                entries={leaderboard as WinLossLeaderboardEntry[]}
                currentUserId={userId}
              />
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

interface LeaderboardScopeToggleProps {
  scope: LeaderboardScope;
  onScopeChange: (scope: LeaderboardScope) => void;
}

function LeaderboardScopeToggle({ scope, onScopeChange }: LeaderboardScopeToggleProps) {
  return (
    <Tabs value={scope} onValueChange={(value) => onScopeChange(value as LeaderboardScope)}>
      <TabsList>
        <TabsTrigger value="global">
          <Trophy className="h-3.5 w-3.5 mr-1.5" />
          Global
        </TabsTrigger>
        <TabsTrigger value="friends">
          <Users className="h-3.5 w-3.5 mr-1.5" />
          Friends
        </TabsTrigger>
      </TabsList>
    </Tabs>
  );
}

interface CompetitiveLeaderboardTableProps {
  entries: CompetitiveLeaderboardEntry[];
  currentUserId?: string;
}

function CompetitiveLeaderboardTable({ entries, currentUserId }: CompetitiveLeaderboardTableProps) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-16">Rank</TableHead>
          <TableHead>Player</TableHead>
          <TableHead className="text-right">Wins</TableHead>
          <TableHead className="text-right">Losses</TableHead>
          <TableHead className="text-right">Win Rate</TableHead>
          <TableHead className="text-right">Best Time</TableHead>
          <TableHead className="text-right">Matches</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {entries.map((entry) => {
          const isCurrentUser = currentUserId && entry.userId === currentUserId;
          return (
            <TableRow
              key={entry.userId}
              className={cn(isCurrentUser && "bg-green-50 border-l-4 border-l-green-500")}
            >
              <TableCell className="font-medium">
                <RankBadge rank={entry.rank} />
              </TableCell>
              <TableCell>
                <PlayerInfo username={entry.username || "Anonymous"} avatarUrl={entry.avatarUrl} />
              </TableCell>
              <TableCell className="text-right">{entry.wins}</TableCell>
              <TableCell className="text-right">{entry.losses}</TableCell>
              <TableCell className="text-right">{(entry.winRate * 100).toFixed(1)}%</TableCell>
              <TableCell className="text-right text-muted-foreground">
                {entry.bestTime ? formatTime(entry.bestTime) : "—"}
              </TableCell>
              <TableCell className="text-right text-muted-foreground">
                {entry.totalMatches}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}

interface HighScoreLeaderboardTableProps {
  entries: HighScoreLeaderboardEntry[];
  currentUserId?: string;
}

function HighScoreLeaderboardTable({ entries, currentUserId }: HighScoreLeaderboardTableProps) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-16">Rank</TableHead>
          <TableHead>Player</TableHead>
          <TableHead className="text-right">Best Score</TableHead>
          <TableHead className="text-right">Best Time</TableHead>
          <TableHead className="text-right">Avg Score</TableHead>
          <TableHead className="text-right">Attempts</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {entries.map((entry) => {
          const isCurrentUser = currentUserId && entry.userId === currentUserId;
          return (
            <TableRow
              key={entry.userId}
              className={cn(isCurrentUser && "bg-green-50 border-l-4 border-l-green-500")}
            >
              <TableCell className="font-medium">
                <RankBadge rank={entry.rank} />
              </TableCell>
              <TableCell>
                <PlayerInfo username={entry.username || "Anonymous"} avatarUrl={entry.avatarUrl} />
              </TableCell>
              <TableCell className="text-right font-semibold">
                {entry.highScore.toLocaleString()}
              </TableCell>
              <TableCell className="text-right text-muted-foreground">
                {entry.bestTime ? formatTime(entry.bestTime) : "—"}
              </TableCell>
              <TableCell className="text-right text-muted-foreground">
                {entry.avgScore.toFixed(1)}
              </TableCell>
              <TableCell className="text-right text-muted-foreground">{entry.attempts}</TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}

interface LowScoreLeaderboardTableProps {
  entries: LowScoreLeaderboardEntry[];
  currentUserId?: string;
}

function LowScoreLeaderboardTable({ entries, currentUserId }: LowScoreLeaderboardTableProps) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-16">Rank</TableHead>
          <TableHead>Player</TableHead>
          <TableHead className="text-right">Best Score</TableHead>
          <TableHead className="text-right">Best Time</TableHead>
          <TableHead className="text-right">Avg Score</TableHead>
          <TableHead className="text-right">Attempts</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {entries.map((entry) => {
          const isCurrentUser = currentUserId && entry.userId === currentUserId;
          return (
            <TableRow
              key={entry.userId}
              className={cn(isCurrentUser && "bg-green-50 border-l-4 border-l-green-500")}
            >
              <TableCell className="font-medium">
                <RankBadge rank={entry.rank} />
              </TableCell>
              <TableCell>
                <PlayerInfo username={entry.username || "Anonymous"} avatarUrl={entry.avatarUrl} />
              </TableCell>
              <TableCell className="text-right font-semibold">
                {entry.lowScore.toLocaleString()}
              </TableCell>
              <TableCell className="text-right text-muted-foreground">
                {entry.bestTime ? formatTime(entry.bestTime) : "—"}
              </TableCell>
              <TableCell className="text-right text-muted-foreground">
                {entry.avgScore.toFixed(1)}
              </TableCell>
              <TableCell className="text-right text-muted-foreground">{entry.attempts}</TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}

interface WinLossLeaderboardTableProps {
  entries: WinLossLeaderboardEntry[];
  currentUserId?: string;
}

function WinLossLeaderboardTable({ entries, currentUserId }: WinLossLeaderboardTableProps) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-16">Rank</TableHead>
          <TableHead>Player</TableHead>
          <TableHead className="text-right">Wins</TableHead>
          <TableHead className="text-right">Win Rate</TableHead>
          <TableHead className="text-right">Best Time</TableHead>
          <TableHead className="text-right">Attempts</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {entries.map((entry) => {
          const isCurrentUser = currentUserId && entry.userId === currentUserId;
          return (
            <TableRow
              key={entry.userId}
              className={cn(isCurrentUser && "bg-green-50 border-l-4 border-l-green-500")}
            >
              <TableCell className="font-medium">
                <RankBadge rank={entry.rank} />
              </TableCell>
              <TableCell>
                <PlayerInfo username={entry.username || "Anonymous"} avatarUrl={entry.avatarUrl} />
              </TableCell>
              <TableCell className="text-right">{entry.wins}</TableCell>
              <TableCell className="text-right">{(entry.winRate * 100).toFixed(1)}%</TableCell>
              <TableCell className="text-right text-muted-foreground">
                {entry.bestTime ? formatTime(entry.bestTime) : "—"}
              </TableCell>
              <TableCell className="text-right text-muted-foreground">
                {entry.totalAttempts}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}

interface CompactLeaderboardProps {
  leaderboard: Array<{
    userId: string;
    username: string | null;
    rank: number;
    highScore?: number;
    lowScore?: number;
    wins?: number;
    bestTime?: number | null;
  }>;
  leaderboardMode: string | undefined;
  currentUserId?: string;
}

function CompactLeaderboard({
  leaderboard,
  leaderboardMode,
  currentUserId,
}: CompactLeaderboardProps) {
  const getScore = (entry: CompactLeaderboardProps["leaderboard"][0]) => {
    if (leaderboardMode === "high_score" || leaderboardMode === "low_score") {
      return entry.highScore ?? entry.lowScore;
    }
    if (leaderboardMode === "competitive" || leaderboardMode === "win_loss") {
      return entry.wins;
    }
    return null;
  };

  return (
    <div className="bg-white rounded-lg border border-gray-200 overflow-hidden divide-y divide-gray-200">
      {leaderboard.slice(0, 3).map((entry) => {
        const isCurrentUser = currentUserId && entry.userId === currentUserId;
        const score = getScore(entry);

        return (
          <div
            key={entry.userId}
            className={cn(
              "flex items-center justify-between px-4 py-3",
              isCurrentUser && "bg-green-50 border-l-4 border-l-green-500",
            )}
          >
            <div className="flex items-center gap-3">
              <CompactRankBadge rank={entry.rank} />
              <span
                className={cn(
                  "text-sm",
                  isCurrentUser ? "text-gray-900 font-medium" : "text-gray-700",
                )}
              >
                {entry.username || "Anonymous"}
              </span>
            </div>
            <div className="flex items-center gap-4 text-sm">
              {score !== null && score !== undefined && (
                <span className="font-semibold text-gray-900">{score.toLocaleString()}</span>
              )}
              {entry.bestTime && (
                <span className="text-gray-500">{formatTime(entry.bestTime)}</span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function CompactRankBadge({ rank }: { rank: number }) {
  if (rank === 1) return <Icon icon="medal" className="w-5 h-5 text-yellow-500" />;
  if (rank === 2) return <Icon icon="medal" className="w-5 h-5 text-gray-400" />;
  if (rank === 3) return <Icon icon="medal" className="w-5 h-5 text-amber-600" />;
  return <span className="text-gray-500 text-sm w-6">#{rank}</span>;
}

interface RankBadgeProps {
  rank: number;
}

function RankBadge({ rank }: RankBadgeProps) {
  if (rank === 1) {
    return <Icon icon="medal" className="w-6 h-6 text-yellow-500" />;
  }
  if (rank === 2) {
    return <Icon icon="medal" className="w-6 h-6 text-gray-400" />;
  }
  if (rank === 3) {
    return <Icon icon="medal" className="w-6 h-6 text-amber-600" />;
  }
  return <span className="text-muted-foreground">#{rank}</span>;
}

interface PlayerInfoProps {
  username: string;
  avatarUrl: string | null;
}

function PlayerInfo({ username, avatarUrl }: PlayerInfoProps) {
  return (
    <div className="flex items-center gap-2">
      <Avatar className="h-8 w-8">
        <AvatarImage src={avatarUrl || undefined} alt={username} />
        <AvatarFallback className="text-xs">{username[0]?.toUpperCase()}</AvatarFallback>
      </Avatar>
      <span>{username}</span>
    </div>
  );
}

function formatLeaderboardDate(dateStr: string): string {
  const date = new Date(dateStr);
  const today = new Date().toISOString().split("T")[0];

  if (dateStr === today) {
    return "Today";
  }

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}
