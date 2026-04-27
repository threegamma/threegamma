import type { AssetType } from "@fifth-door/schemas";
import { startCase } from "lodash-es";
import { Image as ImageIcon, Music, Sparkles, Upload } from "lucide-react";
import React, { useState } from "react";
import { Button } from "./ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";
import { LoadingSpinner } from "./ui/loading-spinner";
import { Textarea } from "./ui/textarea";

interface AssetCardProps {
  slug: string;
  imageUrl?: string;
  assetType?: AssetType;
  isGenerating: boolean;
  onGenerate: (slug: string, description?: string) => void;
  onUpload: (slug: string, file: File) => void;
}

export function AssetCard({
  slug,
  imageUrl,
  assetType = "image",
  isGenerating,
  onGenerate,
  onUpload,
}: AssetCardProps) {
  const [showDescribeDialog, setShowDescribeDialog] = useState(false);
  const [customDescription, setCustomDescription] = useState("");
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageError, setImageError] = useState(false);

  const isSound = assetType === "sound";

  const handleDescribeAndGenerate = () => {
    onGenerate(slug, customDescription.trim() || undefined);
    setShowDescribeDialog(false);
    setCustomDescription("");
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      onUpload(slug, file);
    }
  };

  const handleDownload = () => {
    if (imageUrl) {
      const link = document.createElement("a");
      link.href = imageUrl;
      link.download = `${slug}.${isSound ? "mp3" : "png"}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  // Reset image state when URL changes
  React.useEffect(() => {
    if (imageUrl) {
      setImageLoaded(false);
      setImageError(false);
    }
  }, [imageUrl]);

  return (
    <>
      <div className="border rounded-lg overflow-hidden bg-card">
        {/* Asset preview - clickable to download for images only */}
        <div
          className={`aspect-square bg-muted flex items-center justify-center relative ${imageUrl && !isGenerating && !isSound ? "cursor-pointer" : ""}`}
          onClick={imageUrl && !isGenerating && !isSound ? handleDownload : undefined}
        >
          {isGenerating ? (
            <div className="absolute inset-0 bg-brand-primary/10 overflow-hidden">
              <div className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-brand-primary/20 to-transparent animate-shimmer" />
            </div>
          ) : isSound ? (
            // Sound asset display with playback
            <div className="flex flex-col items-center justify-center gap-3 p-4 w-full h-full">
              <Music className="w-10 h-10 text-muted-foreground" />
              {imageUrl ? (
                <audio
                  src={imageUrl}
                  controls
                  className="w-full max-w-[180px]"
                  aria-label={`${slug} sound`}
                  onClick={(e) => e.stopPropagation()}
                >
                  <track kind="captions" />
                </audio>
              ) : (
                <span className="text-xs text-muted-foreground">No sound uploaded</span>
              )}
            </div>
          ) : imageUrl && !imageError ? (
            <>
              {!imageLoaded && (
                <div className="absolute inset-0 flex items-center justify-center">
                  <LoadingSpinner size="lg" />
                </div>
              )}
              <img
                src={imageUrl}
                alt={slug}
                className={`w-full h-full object-cover ${imageLoaded ? "opacity-100" : "opacity-0"}`}
                onLoad={() => setImageLoaded(true)}
                onError={() => {
                  setImageError(true);
                  setImageLoaded(false);
                }}
                key={imageUrl}
              />
            </>
          ) : (
            <ImageIcon className="w-12 h-12 text-muted-foreground" />
          )}
        </div>

        {/* Asset info and actions */}
        <div className="p-2 flex items-start justify-between gap-2">
          <h4 className="text-sm font-medium">{startCase(slug)}</h4>

          {!isGenerating && (
            <div className="flex items-center gap-1 shrink-0">
              {/* Generate button - only for images */}
              {!isSound && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-7 text-muted-foreground hover:text-foreground"
                  onClick={() => setShowDescribeDialog(true)}
                  title="Generate image"
                >
                  <Sparkles className="w-4 h-4" />
                </Button>
              )}

              {/* Upload button */}
              <label className="cursor-pointer p-1 text-muted-foreground hover:text-foreground transition-colors">
                <Upload className="w-4 h-4" />
                <input
                  type="file"
                  accept={isSound ? "audio/*" : "image/*"}
                  className="hidden"
                  onChange={handleFileUpload}
                />
              </label>
            </div>
          )}
        </div>
      </div>

      {/* Describe Dialog - only for images */}
      {!isSound && (
        <Dialog open={showDescribeDialog} onOpenChange={setShowDescribeDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Describe {startCase(slug)}</DialogTitle>
              <DialogDescription>
                Provide a custom description for this asset to generate a more specific image.
              </DialogDescription>
            </DialogHeader>

            <DialogBody>
              <Textarea
                placeholder="e.g., a golden treasure chest, a magic sword, a dragon..."
                value={customDescription}
                onChange={(e) => setCustomDescription(e.target.value)}
                className="min-h-[100px]"
              />
            </DialogBody>

            <DialogFooter>
              <Button variant="outline" onClick={() => setShowDescribeDialog(false)}>
                Cancel
              </Button>
              <Button onClick={handleDescribeAndGenerate}>
                <Sparkles className="w-4 h-4 mr-2" />
                Generate
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
