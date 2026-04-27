import { Expand, Palette } from "lucide-react";
import React from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

interface StyleReferenceIndicatorProps {
  url: string;
  isMobile?: boolean;
}

export function StyleReferenceIndicator({ url, isMobile = false }: StyleReferenceIndicatorProps) {
  const [imageLoaded, setImageLoaded] = React.useState(false);
  const [imageError, setImageError] = React.useState(false);
  const [dialogImageLoaded, setDialogImageLoaded] = React.useState(false);
  const [dialogImageError, setDialogImageError] = React.useState(false);

  // biome-ignore lint/correctness/useExhaustiveDependencies: reset image state when URL changes
  React.useEffect(() => {
    setImageLoaded(false);
    setImageError(false);
    setDialogImageLoaded(false);
    setDialogImageError(false);
  }, [url]);

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className={`w-full justify-start text-left font-normal ${isMobile ? "gap-3 p-2" : "gap-3 p-3"} hover:bg-muted/40`}
        >
          <div
            className={`${isMobile ? "w-10 h-10" : "w-12 h-12"} rounded-md overflow-hidden bg-muted flex items-center justify-center shrink-0`}
          >
            {!imageError ? (
              <img
                src={url}
                alt="Style reference"
                className={`w-full h-full object-cover ${imageLoaded ? "opacity-100" : "opacity-0"}`}
                onLoad={() => setImageLoaded(true)}
                onError={() => setImageError(true)}
              />
            ) : (
              <Palette className="w-5 h-5 text-muted-foreground" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className={`${isMobile ? "text-xs" : "text-sm"} font-medium text-foreground`}>
              Style Reference
            </p>
            <p className={`${isMobile ? "text-[10px]" : "text-xs"} text-muted-foreground`}>
              Generated assets match this visual style
            </p>
          </div>
          <Expand className={`${isMobile ? "w-3.5 h-3.5" : "w-4 h-4"} text-muted-foreground`} />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Style Reference</DialogTitle>
          <DialogDescription>
            All generated assets use this image as visual direction.
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="overflow-auto">
          {dialogImageError ? (
            <div className="aspect-video w-full rounded-md border border-border bg-muted flex items-center justify-center">
              <Palette className="w-8 h-8 text-muted-foreground" />
            </div>
          ) : (
            <img
              src={url}
              alt="Style reference preview"
              className={`w-full max-h-[60vh] object-contain rounded-md border border-border bg-muted ${dialogImageLoaded ? "opacity-100" : "opacity-0"}`}
              onLoad={() => setDialogImageLoaded(true)}
              onError={() => setDialogImageError(true)}
            />
          )}
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
