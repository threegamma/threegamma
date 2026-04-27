import { type ErrorComponentProps, Link } from "@tanstack/react-router";
import { AlertTriangle, Copy, Home } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { getRequestIdFromError } from "@/lib/api";

export function ErrorPage({ error }: ErrorComponentProps) {
  const errorMessage = error instanceof Error ? error.message : "Something unexpected happened";
  const requestId = getRequestIdFromError(error);
  const [copiedRequestId, setCopiedRequestId] = useState(false);

  const handleCopyRequestId = async () => {
    if (requestId) {
      await navigator.clipboard.writeText(requestId);
      setCopiedRequestId(true);
      toast.success("Request ID copied to clipboard");
      setTimeout(() => setCopiedRequestId(false), 2000);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-background to-muted p-4">
      <Card className="max-w-2xl w-full">
        <CardContent className="pt-12 pb-10 px-8">
          <div className="text-center space-y-6">
            {/* Animated alert icon */}
            <div className="flex justify-center">
              <div className="relative">
                <AlertTriangle className="w-24 h-24 text-destructive animate-bounce" />
              </div>
            </div>

            {/* Fun error message */}
            <div className="space-y-3">
              <h1 className="text-4xl font-bold text-foreground">
                Someone Spilled Soda On The Board
              </h1>
              <p className="text-xl text-muted-foreground">Classic game night disaster...</p>
              <p className="text-sm text-muted-foreground max-w-md mx-auto">
                We hit an unexpected error that made a bit of a mess. Give us a second to grab some
                paper towels and clean up.
              </p>
            </div>

            {/* Request ID for debugging */}
            {requestId && (
              <div className="bg-muted/50 rounded-lg p-4 space-y-2">
                <p className="text-sm font-medium text-muted-foreground">
                  Reference this ID when reporting the issue:
                </p>
                <div className="flex items-center justify-center gap-2">
                  <code className="text-sm font-mono bg-background px-3 py-1.5 rounded border">
                    {requestId}
                  </code>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleCopyRequestId}
                    className="h-8 w-8 p-0"
                  >
                    <Copy className={`w-4 h-4 ${copiedRequestId ? "text-green-600" : ""}`} />
                  </Button>
                </div>
              </div>
            )}

            {/* Error details */}
            {process.env.NODE_ENV === "development" && (
              <Alert variant="destructive" className="text-left">
                <AlertDescription className="font-mono text-xs break-all">
                  {errorMessage}
                </AlertDescription>
              </Alert>
            )}

            {/* Action buttons */}
            <div className="flex flex-col sm:flex-row gap-3 justify-center pt-4">
              <Button asChild variant="outline" size="lg" className="gap-2">
                <Link to="/">
                  <Home className="w-4 h-4" />
                  Return Home
                </Link>
              </Button>
            </div>

            {/* Fun footer message */}
            <div className="pt-6 border-t mt-8">
              <p className="text-xs text-muted-foreground italic flex items-center justify-center gap-1">
                "The missing piece is always in the last place you look."
                <Icon icon="dice" className="w-4 h-4 inline-block" />
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
