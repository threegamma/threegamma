import { CheckCircle2, RefreshCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LoadingSpinner } from "./ui/loading-spinner";

interface GeneratedImagePreviewProps {
  imageUrl: string;
  onSave: () => void;
  onCancel: () => void;
  onRefresh: () => void;
  isUploading: boolean;
  isGenerating: boolean;
}

export function GeneratedImagePreview({
  imageUrl,
  onSave,
  onCancel,
  onRefresh,
  isUploading,
  isGenerating,
}: GeneratedImagePreviewProps) {
  return (
    <div className="space-y-4">
      <div className="border-2 border-brand-secondary rounded-lg p-8 bg-brand-secondary/10 text-center relative">
        <div className="space-y-4">
          <img
            src={imageUrl}
            alt="Generated avatar preview"
            className="max-h-64 mx-auto rounded-lg object-cover"
          />
          <div className="flex items-center justify-center text-brand-primary text-sm">
            <CheckCircle2 className="h-4 w-4 mr-2" />
            <p className="font-medium">Image Generated Successfully!</p>
          </div>
        </div>
      </div>

      <div className="flex justify-center gap-3">
        <Button onClick={onCancel} disabled={isUploading || isGenerating} variant="outline">
          <X className="h-4 w-4" />
          Cancel
        </Button>
        <Button onClick={onRefresh} disabled={isUploading || isGenerating} variant="outline">
          {isGenerating ? <LoadingSpinner size="sm" /> : <RefreshCw className="h-4 w-4" />}
          {isGenerating ? "Generating..." : "Redo"}
        </Button>
        <Button onClick={onSave} disabled={isUploading || isGenerating}>
          <CheckCircle2 className="h-4 w-4" />
          {isUploading ? "Saving..." : "Save"}
        </Button>
      </div>
    </div>
  );
}
