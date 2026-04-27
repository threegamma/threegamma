import { ART_STYLES } from "@fifth-door/constants";
import { Sparkles } from "lucide-react";
import { useState } from "react";
import { ArtStyleSelector } from "@/components/ArtStyleSelector";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LoadingState } from "./ui/loading-state";

interface ImageGenerateFormProps {
  currentImageUrl?: string | null;
  isGenerating: boolean;
  isUploading: boolean;
  onGenerate: (params: { artStyle: string; description: string }) => void;
  placeholderText?: string;
}

export function ImageGenerateForm({
  currentImageUrl,
  isGenerating,
  isUploading,
  onGenerate,
  placeholderText = "e.g., Features pirates battling sea monsters, Set in ancient Egypt...",
}: ImageGenerateFormProps) {
  const [artStyle, setArtStyle] = useState(ART_STYLES[0].prompt);
  const [description, setDescription] = useState("");

  const handleGenerate = () => {
    onGenerate({ artStyle, description });
  };

  return (
    <div className="space-y-4">
      <div className="border-2 border-dashed border-muted rounded-lg p-8 text-center">
        {isGenerating ? (
          <div className="space-y-4 flex flex-col items-center justify-center">
            <LoadingState message="Generating..." />
          </div>
        ) : currentImageUrl ? (
          <div className="space-y-4">
            <img
              src={currentImageUrl}
              alt="Preview"
              className="max-h-64 mx-auto rounded-lg object-cover"
            />
            <p className="text-sm text-muted-foreground">Current image</p>
          </div>
        ) : (
          <div className="space-y-4">
            <Sparkles className="h-12 w-12 mx-auto text-muted-foreground" />
            <p className="text-sm text-muted-foreground">Generate a unique image with AI</p>
          </div>
        )}
      </div>

      <ArtStyleSelector value={artStyle} onChange={setArtStyle} disabled={isGenerating} />

      <div className="space-y-2">
        <label htmlFor="custom-description" className="text-sm font-medium">
          Description
        </label>
        <Input
          id="custom-description"
          placeholder={placeholderText}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !isGenerating && !isUploading) {
              e.preventDefault();
              handleGenerate();
            }
          }}
          disabled={isGenerating}
        />
        <p className="text-xs text-muted-foreground">
          Add specific themes or elements you want in the image
        </p>
      </div>

      <Button onClick={handleGenerate} disabled={isGenerating || isUploading} className="w-full">
        {isGenerating ? (
          <>
            <Sparkles className="h-4 w-4 mr-2 animate-pulse" />
            Generating...
          </>
        ) : (
          <>
            <Sparkles className="h-4 w-4 mr-2" />
            Generate Image
          </>
        )}
      </Button>
    </div>
  );
}
