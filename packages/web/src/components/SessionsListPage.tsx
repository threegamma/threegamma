import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { AlertCircle, Gamepad2, MessageSquare, Plus } from "lucide-react";
import { useState } from "react";
import { TilePlaceholder } from "@/components/GameTile";
import { MobileAppShell } from "@/components/loom-app/MobileAppShell";
import { Button } from "@/components/ui/button";
import { useIsMobile } from "@/hooks/use-mobile";
import { orpc } from "@/lib/api";
import { formatRelativeDate } from "@/lib/formatDate";

interface Session {
  id: string;
  title: string;
  hasGame: boolean;
  gameId: number | null;
  gameSlug: string | null;
  coverImageUrl: string | null;
  devMode: boolean;
  updatedAt: Date;
  createdAt: Date;
}

export function SessionsListPage() {
  const isMobile = useIsMobile();

  const { data, isLoading, error } = useQuery(
    orpc.loom.listSessions.queryOptions({ input: { limit: 50 } }),
  );

  const sessions = data?.sessions ?? [];

  const content = <SessionsListContent sessions={sessions} isLoading={isLoading} error={error} />;

  if (isMobile) {
    return <MobileAppShell variant="page">{content}</MobileAppShell>;
  }

  return content;
}

interface SessionsListContentProps {
  sessions: Session[];
  isLoading: boolean;
  error: Error | null;
}

function SessionsListContent({ sessions, isLoading, error }: SessionsListContentProps) {
  return (
    <div className="h-full overflow-y-auto">
      <div className="px-4 md:px-6 py-6 space-y-6 max-w-4xl mx-auto">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-heading text-foreground">My Games</h1>
            <p className="text-sm text-muted-foreground mt-1">Your game creation sessions</p>
          </div>
          <Button asChild>
            <Link to="/create">
              <Plus className="w-4 h-4 mr-2" />
              Create New
            </Link>
          </Button>
        </div>

        {isLoading ? (
          <SessionsLoadingState />
        ) : error ? (
          <SessionsErrorState />
        ) : sessions.length === 0 ? (
          <SessionsEmptyState />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {sessions.map((session) => (
              <SessionCard key={session.id} session={session} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

interface SessionCardProps {
  session: Session;
}

function SessionCard({ session }: SessionCardProps) {
  const [imageError, setImageError] = useState(false);
  const showImage = session.coverImageUrl && !imageError;

  return (
    <Link
      to="/sessions/$id/$tab"
      params={{ id: session.id, tab: "chat" }}
      className="group flex flex-col rounded-xl overflow-hidden bg-card border border-border shadow-sm hover:shadow-md transition-shadow"
    >
      <div className="relative aspect-16/9 overflow-hidden">
        {showImage ? (
          <img
            src={session.coverImageUrl!}
            alt={session.title}
            className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            onError={() => setImageError(true)}
          />
        ) : (
          <TilePlaceholder title={session.title} />
        )}
      </div>

      <div className="p-3 flex-1 flex flex-col">
        <h3 className="font-medium text-sm text-foreground line-clamp-2">{session.title}</h3>
        <div className="flex items-center gap-2 mt-2 text-xs text-muted-foreground">
          <MessageSquare className="w-3.5 h-3.5" />
          <span>{formatRelativeDate(new Date(session.updatedAt))}</span>
        </div>
        {session.hasGame ? (
          <span className="mt-2 text-xs text-green-600 dark:text-green-400">Game created</span>
        ) : (
          <span className="mt-2 text-xs text-amber-600 dark:text-amber-400">In progress</span>
        )}
      </div>
    </Link>
  );
}

function SessionsLoadingState() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="rounded-xl overflow-hidden bg-card border border-border">
          <div className="aspect-16/9 bg-muted animate-pulse" />
          <div className="p-3 space-y-2">
            <div className="h-4 bg-muted animate-pulse rounded w-3/4" />
            <div className="h-3 bg-muted animate-pulse rounded w-1/2" />
          </div>
        </div>
      ))}
    </div>
  );
}

function SessionsErrorState() {
  return (
    <div className="text-center py-16">
      <div className="w-16 h-16 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center mx-auto mb-4">
        <AlertCircle className="w-8 h-8 text-red-600 dark:text-red-400" />
      </div>
      <h2 className="text-lg font-medium text-foreground mb-2">Failed to load sessions</h2>
      <p className="text-sm text-muted-foreground mb-6">
        Something went wrong. Please try again later.
      </p>
      <Button variant="outline" onClick={() => window.location.reload()}>
        Retry
      </Button>
    </div>
  );
}

function SessionsEmptyState() {
  return (
    <div className="text-center py-16">
      <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
        <Gamepad2 className="w-8 h-8 text-muted-foreground" />
      </div>
      <h2 className="text-lg font-medium text-foreground mb-2">No games yet</h2>
      <p className="text-sm text-muted-foreground mb-6">Create your first game to get started</p>
      <Button asChild>
        <Link to="/create">
          <Plus className="w-4 h-4 mr-2" />
          Create Your First Game
        </Link>
      </Button>
    </div>
  );
}
