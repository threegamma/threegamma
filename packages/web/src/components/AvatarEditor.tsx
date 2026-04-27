import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ImageIcon, Sparkles, Upload } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { GeneratedImagePreview } from "@/components/GeneratedImagePreview";
import { ImageGenerateForm } from "@/components/ImageGenerateForm";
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
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { orpc } from "@/lib/api";

interface AvatarEditorProps {
  currentAvatarUrl?: string | null;
  username: string;
  children: React.ReactNode;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AvatarEditor({
  currentAvatarUrl,
  username,
  children,
  open,
  onOpenChange,
}: AvatarEditorProps) {
  const queryClient = useQueryClient();
  const [isUploading, setIsUploading] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedImagePreview, setGeneratedImagePreview] = useState<string | null>(null);
  const [generatedFile, setGeneratedFile] = useState<File | null>(null);
  const [lastGenerateParams, setLastGenerateParams] = useState<{
    artStyle: string;
    description: string;
  } | null>(null);

  const generateUploadUrlMutation = useMutation(
    orpc.user.generateAvatarUploadUrl.mutationOptions(),
  );
  const confirmUploadMutation = useMutation(orpc.user.confirmAvatarUpload.mutationOptions());
  const generateAvatarMutation = useMutation(orpc.user.generateAvatar.mutationOptions());

  const handleFileUpload = async (file: File): Promise<void> => {
    setIsUploading(true);
    try {
      const { uploadUrl, avatarUrl } = await generateUploadUrlMutation.mutateAsync({
        contentType: file.type,
      });

      const response = await fetch(uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type },
        body: file,
      });

      if (!response.ok) {
        throw new Error(`Upload failed: ${response.status}`);
      }

      await confirmUploadMutation.mutateAsync({ avatarUrl });
      await queryClient.invalidateQueries({ queryKey: orpc.user.getProfile.key() });

      toast.success("Avatar uploaded successfully");
      onOpenChange(false);
    } catch {
      toast.error("Failed to upload avatar");
    } finally {
      setIsUploading(false);
    }
  };

  const handleAIGenerate = async (params: { artStyle: string; description: string }) => {
    setIsGenerating(true);
    setLastGenerateParams(params);
    try {
      const result = await generateAvatarMutation.mutateAsync({
        customDescription: params.description || undefined,
        artStyle: params.artStyle,
      });

      if (!result) {
        onOpenChange(false);
        return;
      }

      const { b64_json } = result;
      const binaryString = atob(b64_json);
      const bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }
      const blob = new Blob([bytes], { type: "image/webp" });
      const file = new File([blob], "ai-generated.webp", { type: "image/webp" });

      setGeneratedImagePreview(`data:image/webp;base64,${b64_json}`);
      setGeneratedFile(file);
      toast.success("Avatar generated successfully");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSaveGeneratedImage = async () => {
    if (!generatedFile) return;
    try {
      await handleFileUpload(generatedFile);
      setGeneratedImagePreview(null);
      setGeneratedFile(null);
    } catch {
      // Error already handled in handleFileUpload
    }
  };

  const handleCancel = () => {
    setGeneratedImagePreview(null);
    setGeneratedFile(null);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle>Edit Avatar</DialogTitle>
          <DialogDescription>Upload your own avatar or generate one with AI.</DialogDescription>
        </DialogHeader>

        <DialogBody>
          <Tabs defaultValue="generate" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="generate">
                <Sparkles className="h-4 w-4 mr-2" />
                Generate
              </TabsTrigger>
              <TabsTrigger value="upload">Upload</TabsTrigger>
            </TabsList>

            <TabsContent value="generate" className="space-y-4">
              {generatedImagePreview ? (
                <GeneratedImagePreview
                  imageUrl={generatedImagePreview}
                  onSave={handleSaveGeneratedImage}
                  onCancel={handleCancel}
                  onRefresh={() => {
                    if (lastGenerateParams) {
                      handleAIGenerate(lastGenerateParams);
                    }
                  }}
                  isUploading={isUploading}
                  isGenerating={isGenerating}
                />
              ) : (
                <ImageGenerateForm
                  currentImageUrl={currentAvatarUrl}
                  isGenerating={isGenerating}
                  isUploading={isUploading}
                  onGenerate={handleAIGenerate}
                  placeholderText={`Generate a fantasy character for ${username}`}
                />
              )}
            </TabsContent>

            <TabsContent value="upload" className="space-y-4">
              <div className="border-2 border-dashed border-muted rounded-lg p-8 text-center">
                {currentAvatarUrl ? (
                  <div className="space-y-4">
                    <img
                      src={currentAvatarUrl}
                      alt="Current avatar"
                      className="max-h-64 mx-auto rounded-lg object-cover"
                    />
                    <p className="text-sm text-muted-foreground">Current avatar</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <ImageIcon className="h-16 w-16 mx-auto text-muted-foreground" />
                    <p className="text-sm text-muted-foreground">No avatar yet</p>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-center">
                <label htmlFor="avatar-upload">
                  <Button disabled={isUploading} asChild>
                    <span className="cursor-pointer">
                      <Upload className="h-4 w-4 mr-2" />
                      {isUploading ? "Uploading..." : "Choose Image"}
                    </span>
                  </Button>
                </label>
                <Input
                  id="avatar-upload"
                  type="file"
                  accept="image/png,image/jpeg,image/jpg,image/gif,image/webp"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      handleFileUpload(file);
                      e.target.value = "";
                    }
                  }}
                  className="hidden"
                />
              </div>

              <p className="text-xs text-muted-foreground text-center">
                Recommended: PNG, JPEG, or WebP
              </p>
            </TabsContent>
          </Tabs>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
