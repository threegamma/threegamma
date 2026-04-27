import { useQuery } from "@tanstack/react-query";
import { Check, Copy, Share2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { orpc } from "@/lib/api";

interface FriendCodeCardProps {
  compact?: boolean;
}

export function FriendCodeCard({ compact }: FriendCodeCardProps) {
  const { data, isLoading } = useQuery(orpc.friends.getMyCode.queryOptions());
  const [copied, setCopied] = useState(false);

  const code = data?.code;
  const shareUrl = code ? `${window.location.origin}/friend/${code}` : null;

  const handleCopyCode = () => {
    if (!code) return;
    navigator.clipboard.writeText(code);
    setCopied(true);
    toast.success("Code copied!");
    setTimeout(() => setCopied(false), 2000);
  };

  const handleShareLink = async () => {
    if (!shareUrl) return;
    if (navigator.share) {
      try {
        await navigator.share({ title: "Add me on Fifth Door!", url: shareUrl });
      } catch {
        // user cancelled share
      }
    } else {
      navigator.clipboard.writeText(shareUrl);
      toast.success("Friend link copied!");
    }
  };

  return (
    <Card>
      <CardHeader className={compact ? "pb-3" : undefined}>
        <CardTitle className={compact ? "text-base" : undefined}>Friend Code</CardTitle>
        <CardDescription>Share this code so friends can add you</CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="h-12 bg-muted animate-pulse rounded-lg" />
        ) : (
          <div className="flex items-center gap-3">
            <div className="flex-1 flex items-center justify-center bg-muted rounded-lg py-3 px-4">
              <span className="text-2xl font-mono font-bold tracking-[0.3em] text-foreground">
                {code}
              </span>
            </div>
            <Button variant="outline" size="icon" onClick={handleCopyCode} title="Copy code">
              {copied ? <Check className="h-4 w-4 text-green-600" /> : <Copy className="h-4 w-4" />}
            </Button>
            <Button variant="outline" size="icon" onClick={handleShareLink} title="Share link">
              <Share2 className="h-4 w-4" />
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
