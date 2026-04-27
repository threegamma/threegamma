import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ImageIcon, MessageSquare, Palette, Sparkles, Upload } from "lucide-react";
import React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { orpc } from "@/lib/api";

// -----------------------------------------------------------------------------
// CoverArtEditor
// -----------------------------------------------------------------------------

interface CoverArtEditorProps {
  gameId: number;
  coverImageUrl: string | null | undefined;
  onAddToChat?: (message: string) => void;
  /** "full" = centered card (Assets page), "compact" = inline section (Publish page) */
  variant?: "full" | "compact";
  isMobile?: boolean;
}

export function CoverArtEditor({
  gameId,
  coverImageUrl,
  onAddToChat,
  variant = "full",
  isMobile = false,
}: CoverArtEditorProps) {
  const queryClient = useQueryClient();
  const [isUploading, setIsUploading] = React.useState(false);
  const [showDescribeDialog, setShowDescribeDialog] = React.useState(false);
  const [customDescription, setCustomDescription] = React.useState("");

  const generateUploadUrlMutation = useMutation(
    orpc.games.generateCoverImageUploadUrl.mutationOptions(),
  );
  const confirmUploadMutation = useMutation(orpc.games.confirmCoverImageUpload.mutationOptions());

  const hasCover = !!coverImageUrl;

  const invalidateQueries = () => {
    queryClient.invalidateQueries({ queryKey: orpc.games.getBySlug.key() });
    queryClient.invalidateQueries({ queryKey: orpc.games.listPublished.key() });
    queryClient.invalidateQueries({ queryKey: orpc.games.listByOwner.key() });
    queryClient.invalidateQueries({ queryKey: orpc.loom.listGames.key() });
  };

  const handleAddToChat = () => {
    setShowDescribeDialog(false);
    const description = customDescription.trim();
    const message = description
      ? `Generate cover art for this game with the following description:\n\n${description}`
      : "Generate cover art for this game.";
    onAddToChat?.(message);
    setCustomDescription("");
  };

  const handleUploadFile = async (file: File) => {
    setIsUploading(true);
    try {
      const { uploadUrl, coverImageUrl: newCoverUrl } = await generateUploadUrlMutation.mutateAsync(
        {
          gameId,
          contentType: file.type,
        },
      );

      const response = await fetch(uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type },
        body: file,
      });

      if (!response.ok) {
        throw new Error(`Upload failed: ${response.status}`);
      }

      await confirmUploadMutation.mutateAsync({ gameId, coverImageUrl: newCoverUrl });
      invalidateQueries();
      toast.success("Cover art uploaded!");
    } catch (error) {
      toast.error("Failed to upload cover art", {
        description: error instanceof Error ? error.message : "Unknown error",
      });
    } finally {
      setIsUploading(false);
    }
  };

  const handleFileInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      handleUploadFile(file);
    }
  };

  if (variant === "compact") {
    return (
      <CompactLayout
        coverImageUrl={coverImageUrl}
        hasCover={hasCover}
        isUploading={isUploading}
        onGenerate={() => setShowDescribeDialog(true)}
        onFileChange={handleFileInputChange}
      >
        <DescribeDialog
          open={showDescribeDialog}
          onOpenChange={setShowDescribeDialog}
          customDescription={customDescription}
          onDescriptionChange={setCustomDescription}
          onSubmit={handleAddToChat}
        />
      </CompactLayout>
    );
  }

  return (
    <FullLayout
      coverImageUrl={coverImageUrl}
      hasCover={hasCover}
      isUploading={isUploading}
      isMobile={isMobile}
      onGenerate={() => setShowDescribeDialog(true)}
      onFileChange={handleFileInputChange}
    >
      <DescribeDialog
        open={showDescribeDialog}
        onOpenChange={setShowDescribeDialog}
        customDescription={customDescription}
        onDescriptionChange={setCustomDescription}
        onSubmit={handleAddToChat}
      />
    </FullLayout>
  );
}

// -----------------------------------------------------------------------------
// Full layout (Assets page)
// -----------------------------------------------------------------------------

interface FullLayoutProps {
  coverImageUrl: string | null | undefined;
  hasCover: boolean;
  isUploading: boolean;
  isMobile: boolean;
  onGenerate: () => void;
  onFileChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  children: React.ReactNode;
}

function FullLayout({
  coverImageUrl,
  hasCover,
  isUploading,
  isMobile,
  onGenerate,
  onFileChange,
  children,
}: FullLayoutProps) {
  return (
    <div className={`flex flex-col items-center ${isMobile ? "space-y-4" : "space-y-6"}`}>
      <div
        className={`rounded-lg overflow-hidden ${isMobile ? "w-full max-w-sm" : "w-[420px]"} border border-border bg-card`}
      >
        <div className="aspect-square bg-muted flex items-center justify-center relative">
          {hasCover ? (
            <img src={coverImageUrl!} alt="Cover art" className="w-full h-full object-cover" />
          ) : (
            <div className="flex flex-col items-center gap-3">
              <Palette className="w-12 h-12 text-muted-foreground/50" />
              <p className="text-sm text-muted-foreground">No cover art yet</p>
            </div>
          )}
        </div>

        <div className="p-4 border-t border-border">
          <div className="flex gap-2 justify-center">
            <Button onClick={onGenerate} disabled={isUploading}>
              <Sparkles className="w-4 h-4 mr-2" />
              Generate
            </Button>
            <label className="cursor-pointer">
              <Button variant="outline" asChild disabled={isUploading}>
                <span>
                  <Upload className="w-4 h-4 mr-2" />
                  Upload
                </span>
              </Button>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={onFileChange}
                disabled={isUploading}
              />
            </label>
          </div>
        </div>
      </div>

      {children}
    </div>
  );
}

// -----------------------------------------------------------------------------
// Compact layout (Publish page)
// -----------------------------------------------------------------------------

interface CompactLayoutProps {
  coverImageUrl: string | null | undefined;
  hasCover: boolean;
  isUploading: boolean;
  onGenerate: () => void;
  onFileChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  children: React.ReactNode;
}

function CompactLayout({
  coverImageUrl,
  hasCover,
  isUploading,
  onGenerate,
  onFileChange,
  children,
}: CompactLayoutProps) {
  return (
    <div className="space-y-3">
      {/* Preview */}
      <div className="w-full max-w-[200px] aspect-square rounded-lg overflow-hidden border border-border bg-muted flex items-center justify-center">
        {hasCover ? (
          <img src={coverImageUrl!} alt="Cover art" className="w-full h-full object-cover" />
        ) : (
          <div className="flex flex-col items-center gap-2">
            <ImageIcon className="w-8 h-8 text-muted-foreground/50" />
            <span className="text-xs text-muted-foreground">No cover art</span>
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="flex gap-2">
        <Button size="sm" onClick={onGenerate} disabled={isUploading}>
          <Sparkles className="w-4 h-4" />
          Generate
        </Button>
        <label className="cursor-pointer">
          <Button variant="outline" size="sm" asChild disabled={isUploading}>
            <span>
              <Upload className="w-4 h-4" />
              Upload
            </span>
          </Button>
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={onFileChange}
            disabled={isUploading}
          />
        </label>
      </div>

      {children}
    </div>
  );
}

// -----------------------------------------------------------------------------
// Describe dialog (shared)
// -----------------------------------------------------------------------------

interface DescribeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customDescription: string;
  onDescriptionChange: (value: string) => void;
  onSubmit: () => void;
}

export function DescribeDialog({
  open,
  onOpenChange,
  customDescription,
  onDescriptionChange,
  onSubmit,
}: DescribeDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Generate Cover Art</DialogTitle>
          <DialogDescription>
            Optionally describe the cover art you want. Leave empty to generate based on your game.
          </DialogDescription>
        </DialogHeader>

        <DialogBody>
          <Textarea
            placeholder="e.g., A dragon breathing fire over a medieval castle..."
            value={customDescription}
            onChange={(e) => onDescriptionChange(e.target.value)}
            className="min-h-[100px]"
          />
        </DialogBody>

        <DialogFooter>
          <Button onClick={onSubmit}>
            <MessageSquare className="w-4 h-4" />
            Add to Chat
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
