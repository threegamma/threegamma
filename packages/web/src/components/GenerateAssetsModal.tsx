import { Sparkles, X } from "lucide-react";
import React, { useState } from "react";
import { ArtStyleSelector } from "@/components/ArtStyleSelector";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";

interface AssetRow {
  slug: string;
  description: string;
}

interface GenerateAssetsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  availableSlugs: string[];
  onGenerate: (assets: Array<{ slug: string; description: string; artStyle?: string }>) => void;
  isGenerating: boolean;
  defaultArtStyle?: string;
  defaultTheme?: string;
}

export function GenerateAssetsModal({
  open,
  onOpenChange,
  availableSlugs,
  onGenerate,
  isGenerating,
  defaultArtStyle = "",
  defaultTheme = "",
}: GenerateAssetsModalProps) {
  const [theme, setTheme] = useState(defaultTheme);
  const [artStyle, setArtStyle] = useState(defaultArtStyle);
  const [assetRows, setAssetRows] = useState<AssetRow[]>([]);

  // Track previous open state to detect when modal opens
  const prevOpenRef = React.useRef(open);

  // Capture availableSlugs in a ref when modal is closed, preparing for next open
  const slugsForNextOpenRef = React.useRef(availableSlugs);

  React.useEffect(() => {
    if (!open) {
      // Update the ref when modal is closed so it's ready for next open
      slugsForNextOpenRef.current = availableSlugs;
    }
  }, [open, availableSlugs]);

  // Reset only when modal transitions from closed to open
  React.useEffect(() => {
    const wasOpen = prevOpenRef.current;
    prevOpenRef.current = open;

    // Only reset when transitioning from closed to open
    if (open && !wasOpen) {
      setTheme(defaultTheme);
      setArtStyle(defaultArtStyle);
      setAssetRows(slugsForNextOpenRef.current.map((slug) => ({ slug, description: "" })));
    }
  }, [open, defaultTheme, defaultArtStyle]);

  const handleRemoveRow = (slug: string) => {
    setAssetRows((prev) => prev.filter((row) => row.slug !== slug));
  };

  const handleDescriptionChange = (slug: string, description: string) => {
    setAssetRows((prev) => prev.map((row) => (row.slug === slug ? { ...row, description } : row)));
  };

  const handleGenerate = () => {
    // Build final descriptions with theme and slug fallback
    const assetsToGenerate = assetRows.map((row) => {
      // Use slug as description if blank
      const baseDescription = row.description.trim() || row.slug;

      // Prepend theme if present
      const finalDescription = theme.trim()
        ? `${theme.trim()} theme ${baseDescription}`
        : baseDescription;

      return {
        slug: row.slug,
        description: finalDescription,
        artStyle,
      };
    });

    // Generate assets
    onGenerate(assetsToGenerate);
  };

  const handleClose = () => {
    if (!isGenerating) {
      onOpenChange(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[700px]">
        <DialogHeader>
          <DialogTitle>Generate AI Assets</DialogTitle>
          <DialogDescription>
            Choose an art style and optionally set a theme for all assets. Describe each asset or
            leave blank to use the slug name.
          </DialogDescription>
        </DialogHeader>

        <DialogBody className="space-y-4">
          {/* Art Style Selection */}
          <div className="pb-4 border-b">
            <ArtStyleSelector value={artStyle} onChange={setArtStyle} disabled={isGenerating} />
          </div>

          {/* Theme Input */}
          <div className="space-y-2 pb-4 border-b">
            <Label htmlFor="theme">Theme (optional)</Label>
            <Input
              id="theme"
              placeholder="e.g., space, dinosaurs, medieval, cyberpunk..."
              value={theme}
              onChange={(e) => setTheme(e.target.value)}
              disabled={isGenerating}
            />
            <p className="text-xs text-muted-foreground">
              If set, the theme will be applied to all generated assets
            </p>
          </div>

          <ScrollArea className="max-h-[400px] -mr-4 pr-4">
            <div className="space-y-4">
              {assetRows.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">
                  No assets selected. Add at least one asset to generate.
                </p>
              ) : (
                assetRows.map((row) => (
                  <div key={row.slug} className="flex items-start gap-3 border rounded-lg p-3">
                    <div className="flex-1 space-y-2">
                      <div className="flex items-center justify-between">
                        <Label htmlFor={`desc-${row.slug}`} className="font-medium">
                          {row.slug}
                        </Label>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => handleRemoveRow(row.slug)}
                          disabled={isGenerating}
                          className="h-6 w-6 p-0"
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                      <Input
                        id={`desc-${row.slug}`}
                        placeholder={`Describe image or leave blank to use "${row.slug}"`}
                        value={row.description}
                        onChange={(e) => handleDescriptionChange(row.slug, e.target.value)}
                        disabled={isGenerating}
                      />
                    </div>
                  </div>
                ))
              )}
            </div>
          </ScrollArea>
        </DialogBody>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={handleClose} disabled={isGenerating}>
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleGenerate}
            disabled={assetRows.length === 0 || isGenerating}
          >
            {isGenerating ? (
              <>
                <div className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                Generating...
              </>
            ) : (
              <>
                <Sparkles className="mr-2 h-4 w-4" />
                Generate {assetRows.length} Asset{assetRows.length !== 1 ? "s" : ""}
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
