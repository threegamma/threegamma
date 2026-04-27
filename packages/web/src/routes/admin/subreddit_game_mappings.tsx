import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Check, ChevronsUpDown, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageLayout } from "@/components/ui/page-layout";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { orpc } from "@/lib/api";
import { isAdmin, useSession } from "@/lib/auth";

interface SubredditGameMapping {
  id: number;
  subredditName: string;
  gameId: number;
  postName: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: Date;
  updatedAt: Date;
  gameSlug: string;
  gameTitle: string;
}

function SubredditGameMappingsPage() {
  const { data: session } = useSession();
  const queryClient = useQueryClient();
  const [editingMapping, setEditingMapping] = useState<SubredditGameMapping | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [deletingMappingId, setDeletingMappingId] = useState<number | null>(null);
  const [gameSearchOpen, setGameSearchOpen] = useState(false);
  const [gameSearchQuery, setGameSearchQuery] = useState("");
  const [formData, setFormData] = useState<{
    subredditName: string;
    gameId: number;
    postName: string;
    metadataJson: string;
  }>({
    subredditName: "",
    gameId: 0,
    postName: "",
    metadataJson: "",
  });

  // Fetch mappings (only if admin)
  const { data: mappings, isLoading } = useQuery({
    ...orpc.admin.subredditGameMappings.list.queryOptions(),
    enabled: isAdmin(session?.user),
  });

  // Fetch all games for dropdown (only if admin)
  const { data: games } = useQuery({
    ...orpc.games.list.queryOptions(),
    enabled: isAdmin(session?.user),
  });

  // Filter and sort games for the combobox
  const filteredGames = useMemo(() => {
    if (!games) return [];

    const sorted = [...games].sort((a, b) => a.title.localeCompare(b.title));

    if (!gameSearchQuery.trim()) {
      return sorted;
    }

    const query = gameSearchQuery.toLowerCase();
    return sorted.filter(
      (game) => game.title.toLowerCase().includes(query) || game.slug.toLowerCase().includes(query),
    );
  }, [games, gameSearchQuery]);

  const selectedGame = useMemo(() => {
    return games?.find((g) => g.id === formData.gameId);
  }, [games, formData.gameId]);

  // Create mutation
  const createMutation = useMutation({
    ...orpc.admin.subredditGameMappings.create.mutationOptions(),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: orpc.admin.subredditGameMappings.list.queryKey(),
      });
      toast.success("Mapping created successfully");
      setIsCreating(false);
      setFormData({ subredditName: "", gameId: 0, postName: "", metadataJson: "" });
      setGameSearchQuery("");
    },
    onError: (error) => {
      toast.error("Failed to create mapping", {
        description: error instanceof Error ? error.message : "Unknown error",
      });
    },
  });

  // Update mutation
  const updateMutation = useMutation({
    ...orpc.admin.subredditGameMappings.update.mutationOptions(),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: orpc.admin.subredditGameMappings.list.queryKey(),
      });
      toast.success("Mapping updated successfully");
      setEditingMapping(null);
    },
    onError: (error) => {
      toast.error("Failed to update mapping", {
        description: error instanceof Error ? error.message : "Unknown error",
      });
    },
  });

  // Delete mutation
  const deleteMutation = useMutation({
    ...orpc.admin.subredditGameMappings.delete.mutationOptions(),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: orpc.admin.subredditGameMappings.list.queryKey(),
      });
      toast.success("Mapping deleted successfully");
      setDeletingMappingId(null);
    },
    onError: (error) => {
      toast.error("Failed to delete mapping", {
        description: error instanceof Error ? error.message : "Unknown error",
      });
    },
  });

  // Check admin access (after all hooks)
  if (!isAdmin(session?.user)) {
    return (
      <PageLayout title="Access Denied" description="Admin access required">
        <div className="text-center py-12">
          <p className="text-muted-foreground">You must be an admin to access this page.</p>
        </div>
      </PageLayout>
    );
  }

  const handleCreate = () => {
    setIsCreating(true);
    setEditingMapping(null);
    setFormData({ subredditName: "", gameId: 0, postName: "", metadataJson: "" });
    setGameSearchQuery("");
  };

  const handleEdit = (mapping: SubredditGameMapping) => {
    setEditingMapping(mapping);
    setIsCreating(false);
    setFormData({
      subredditName: mapping.subredditName,
      gameId: mapping.gameId,
      postName: mapping.postName || "",
      metadataJson: mapping.metadata ? JSON.stringify(mapping.metadata, null, 2) : "",
    });
    setGameSearchQuery("");
  };

  const handleSave = () => {
    if (isCreating) {
      if (!formData.subredditName.trim() || !formData.gameId) {
        toast.error("Subreddit name and game are required");
        return;
      }

      createMutation.mutate({
        subredditName: formData.subredditName.trim(),
        gameId: formData.gameId,
        postName: formData.postName || null,
      });
    } else if (editingMapping) {
      let parsedMetadata: Record<string, unknown> | null = null;
      if (formData.metadataJson.trim()) {
        try {
          parsedMetadata = JSON.parse(formData.metadataJson);
        } catch {
          toast.error("Invalid JSON in metadata field");
          return;
        }
      }

      updateMutation.mutate({
        id: editingMapping.id,
        gameId: formData.gameId,
        postName: formData.postName || null,
        metadata: parsedMetadata,
      });
    }
  };

  const handleClose = () => {
    setEditingMapping(null);
    setIsCreating(false);
    setFormData({ subredditName: "", gameId: 0, postName: "", metadataJson: "" });
    setGameSearchQuery("");
    setGameSearchOpen(false);
  };

  return (
    <PageLayout
      title="Subreddit Game Mappings"
      description="Manage mappings between subreddits and games"
      actions={
        <Button onClick={handleCreate}>
          <Plus className="h-4 w-4 mr-2" />
          Create Mapping
        </Button>
      }
    >
      <div className="space-y-4">
        {isLoading ? (
          <div className="text-center py-12">
            <p className="text-muted-foreground">Loading mappings...</p>
          </div>
        ) : mappings && mappings.length > 0 ? (
          <div className="border rounded-lg">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Subreddit</TableHead>
                  <TableHead>Game</TableHead>
                  <TableHead>Post Name</TableHead>
                  <TableHead>Metadata</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {mappings.map((mapping) => (
                  <TableRow key={mapping.id}>
                    <TableCell className="font-medium">{mapping.subredditName}</TableCell>
                    <TableCell>
                      <div>
                        <div className="font-medium">{mapping.gameTitle}</div>
                        <div className="text-sm text-muted-foreground">{mapping.gameSlug}</div>
                      </div>
                    </TableCell>
                    <TableCell>
                      {mapping.postName || <span className="text-muted-foreground">-</span>}
                    </TableCell>
                    <TableCell>
                      {mapping.metadata ? (
                        <code className="text-xs bg-muted px-1.5 py-0.5 rounded">
                          {JSON.stringify(mapping.metadata)}
                        </code>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell>{new Date(mapping.createdAt).toLocaleDateString()}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            handleEdit({
                              ...mapping,
                              metadata: mapping.metadata as Record<string, unknown> | null,
                            })
                          }
                        >
                          Edit
                        </Button>
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => setDeletingMappingId(mapping.id)}
                        >
                          Delete
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : (
          <div className="text-center py-12">
            <p className="text-muted-foreground">No mappings found.</p>
          </div>
        )}

        <Dialog open={!!editingMapping || isCreating} onOpenChange={handleClose}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{isCreating ? "Create Mapping" : "Edit Mapping"}</DialogTitle>
              <DialogDescription>
                {isCreating
                  ? "Create a new mapping between a subreddit and a game"
                  : `Update the game or post name for ${editingMapping?.subredditName}`}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              {isCreating && (
                <div className="space-y-2">
                  <Label htmlFor="subredditName">Subreddit Name</Label>
                  <Input
                    id="subredditName"
                    value={formData.subredditName}
                    onChange={(e) => setFormData({ ...formData, subredditName: e.target.value })}
                    placeholder="e.g., survey_says"
                  />
                </div>
              )}
              <div className="space-y-2">
                <Label htmlFor="game">Game</Label>
                <Popover open={gameSearchOpen} onOpenChange={setGameSearchOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      aria-expanded={gameSearchOpen}
                      className="w-full justify-between"
                    >
                      {selectedGame
                        ? `${selectedGame.title} (${selectedGame.slug})`
                        : "Select a game..."}
                      <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-(--radix-popover-trigger-width) p-0" align="start">
                    <div className="p-2">
                      <Input
                        placeholder="Search games..."
                        value={gameSearchQuery}
                        onChange={(e) => setGameSearchQuery(e.target.value)}
                        className="mb-2"
                      />
                    </div>
                    <div className="max-h-[300px] overflow-auto">
                      {filteredGames.length === 0 ? (
                        <div className="p-4 text-center text-sm text-muted-foreground">
                          No games found.
                        </div>
                      ) : (
                        filteredGames.map((game) => (
                          <Button
                            key={game.id}
                            type="button"
                            variant="ghost"
                            className="h-auto w-full justify-start gap-2 rounded-none px-4 py-2 text-sm hover:bg-accent hover:text-accent-foreground"
                            onClick={() => {
                              setFormData({ ...formData, gameId: game.id });
                              setGameSearchOpen(false);
                              setGameSearchQuery("");
                            }}
                          >
                            <Check
                              className={`h-4 w-4 shrink-0 ${
                                formData.gameId === game.id ? "opacity-100" : "opacity-0"
                              }`}
                            />
                            <div className="flex-1 text-left">
                              <div className="font-medium">{game.title}</div>
                              <div className="text-xs text-muted-foreground">{game.slug}</div>
                            </div>
                          </Button>
                        ))
                      )}
                    </div>
                  </PopoverContent>
                </Popover>
              </div>
              <div className="space-y-2">
                <Label htmlFor="postName">Post Name</Label>
                <Input
                  id="postName"
                  value={formData.postName}
                  onChange={(e) => setFormData({ ...formData, postName: e.target.value })}
                  placeholder="e.g., Survey Says"
                />
                <p className="text-sm text-muted-foreground">
                  Leave empty to use default &quot;fifthdoor-dev&quot;
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="metadata">Metadata (JSON)</Label>
                <textarea
                  id="metadata"
                  className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 font-mono"
                  value={formData.metadataJson}
                  onChange={(e) => setFormData({ ...formData, metadataJson: e.target.value })}
                  placeholder='e.g., {"contentKey": "driving-vs-roommate"}'
                />
                <p className="text-sm text-muted-foreground">
                  Extra fields to include on Reddit posts. Must be valid JSON.
                </p>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={handleClose}>
                Cancel
              </Button>
              <Button
                onClick={handleSave}
                disabled={updateMutation.isPending || createMutation.isPending}
              >
                {isCreating
                  ? createMutation.isPending
                    ? "Creating..."
                    : "Create"
                  : updateMutation.isPending
                    ? "Saving..."
                    : "Save"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <AlertDialog
          open={deletingMappingId !== null}
          onOpenChange={(open) => !open && setDeletingMappingId(null)}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Are you sure?</AlertDialogTitle>
              <AlertDialogDescription>
                This action cannot be undone. This will permanently delete the mapping for{" "}
                {mappings?.find((m) => m.id === deletingMappingId)?.subredditName}.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  if (deletingMappingId !== null) {
                    deleteMutation.mutate({ id: deletingMappingId });
                  }
                }}
                className="bg-destructive text-white hover:bg-destructive/90"
              >
                {deleteMutation.isPending ? "Deleting..." : "Delete"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </PageLayout>
  );
}

export const Route = createFileRoute("/admin/subreddit_game_mappings")({
  component: SubredditGameMappingsPage,
});
