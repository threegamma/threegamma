import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ImageIcon, Loader2, MessageSquare, Sparkles } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { TilePlaceholder } from "@/components/GameTile";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { orpc } from "@/lib/api";
import { type GameVisibility, VisibilitySlider } from "./VisibilitySlider";

export interface GalleryGame {
  id: number;
  slug: string;
  title: string;
  subtitle: string;
  coverImageUrl?: string | null;
  remixable: boolean;
  ownerUserId: string;
  status: string;
  publishedGameVersionId: number | null;
  ownerUsername?: string | null;
  builderSessionId?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export function getVisibility(game: GalleryGame): GameVisibility {
  if (game.publishedGameVersionId == null) return "draft";
  if (game.remixable) return "featured";
  return "published";
}

export function isReferenceGame(game: GalleryGame): boolean {
  return game.ownerUserId === "system";
}

interface GalleryGameRowProps {
  game: GalleryGame;
  onVisibilityChange: (gameId: number, visibility: GameVisibility) => void;
}

export function GalleryGameRow({ game, onVisibilityChange }: GalleryGameRowProps) {
  const [coverDialogOpen, setCoverDialogOpen] = useState(false);
  const visibility = getVisibility(game);
  const hasPlayableVersion = game.status !== "unbuilt";

  return (
    <div className="flex flex-wrap items-center gap-3 bg-card border border-border rounded-lg p-3 hover:bg-accent/50 transition-colors">
      {/* Cover art thumbnail */}
      <div className="shrink-0 w-14 h-[4.5rem] rounded-md overflow-hidden bg-muted relative">
        {game.coverImageUrl ? (
          <img src={game.coverImageUrl} alt={game.title} className="w-full h-full object-cover" />
        ) : (
          <TilePlaceholder title={game.title} />
        )}
      </div>

      {/* Title + metadata — takes remaining space and forces controls to wrap on small screens */}
      <div className="flex-1 basis-40 min-w-0">
        <div className="flex items-center gap-2">
          <span className="font-medium text-sm text-foreground truncate">{game.title}</span>
          {isReferenceGame(game) && (
            <Badge
              variant="outline"
              className="text-amber-400 border-amber-400/40 text-[10px] px-1.5 py-0"
            >
              Reference
            </Badge>
          )}
        </div>
        <p className="text-xs text-muted-foreground truncate mt-0.5">
          {game.ownerUsername || game.ownerUserId} · {game.slug}
        </p>
      </div>

      {/* Controls — stay inline on desktop, wrap below on mobile */}
      <div className="flex items-center gap-3">
        {game.builderSessionId != null && (
          <Link
            to="/sessions/$id/$tab"
            params={{ id: game.builderSessionId, tab: "chat" }}
            className="shrink-0 flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs text-muted-foreground hover:text-foreground hover:bg-accent border border-border transition-colors"
            title="Open session"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            Session
          </Link>
        )}

        <VisibilitySlider
          value={visibility}
          onChange={(v) => onVisibilityChange(game.id, v)}
          disabled={!hasPlayableVersion && visibility === "draft"}
        />

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setCoverDialogOpen(true)}
          className="shrink-0 text-xs font-normal"
          title="Generate cover art"
        >
          <ImageIcon className="w-3.5 h-3.5" />
          Cover
        </Button>
      </div>

      <CoverArtDialog game={game} open={coverDialogOpen} onOpenChange={setCoverDialogOpen} />
    </div>
  );
}

interface CoverArtDialogProps {
  game: GalleryGame;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function CoverArtDialog({ game, open, onOpenChange }: CoverArtDialogProps) {
  const [description, setDescription] = useState("");
  const queryClient = useQueryClient();

  const generateMutation = useMutation(orpc.admin.generateCoverImageWithAI.mutationOptions());

  const invalidateQueries = () => {
    queryClient.invalidateQueries({ queryKey: orpc.admin.listGalleryEntries.key() });
    queryClient.invalidateQueries({ queryKey: orpc.games.listFeaturedGames.key() });
    queryClient.invalidateQueries({ queryKey: orpc.games.listCommunityGames.key() });
  };

  const handleGenerate = async () => {
    try {
      await generateMutation.mutateAsync({
        gameId: game.id,
        customDescription: description.trim() || undefined,
      });
      invalidateQueries();
      toast.success("Cover art generated!");
      onOpenChange(false);
      setDescription("");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to generate cover art");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Generate Cover Art: {game.title}</DialogTitle>
          <DialogDescription>
            Optionally describe what you want on the cover. Leave empty to generate based on the
            game description.
          </DialogDescription>
        </DialogHeader>

        <DialogBody className="space-y-4">
          <Textarea
            placeholder="e.g., A dragon breathing fire over a medieval castle..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="min-h-[100px]"
            disabled={generateMutation.isPending}
          />

          <div className="flex justify-end">
            <Button onClick={handleGenerate} disabled={generateMutation.isPending}>
              {generateMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              {generateMutation.isPending ? "Generating..." : "Generate"}
            </Button>
          </div>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
