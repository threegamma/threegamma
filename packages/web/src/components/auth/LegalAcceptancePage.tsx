import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LoadingState } from "@/components/ui/loading-state";
import { orpc, orpcClient } from "@/lib/api";
import { useSession } from "@/lib/auth";
import { getPostAuthRedirect, isLaunchUser } from "@/lib/routeConfig";
import { LegalConsentCheckbox } from "./LegalConsentCheckbox";

interface LegalAcceptancePageProps {
  redirectTo?: string;
}

export function LegalAcceptancePage({ redirectTo }: LegalAcceptancePageProps) {
  const navigate = useNavigate();
  const { data: session, isPending } = useSession();
  const [legalAccepted, setLegalAccepted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const user = session?.user ?? null;
  const isLaunch = isLaunchUser(user);
  const destination = getPostAuthRedirect(redirectTo);
  const needsLegalAcceptance = user?.needsLegalAcceptance === true;
  const { data: legalDocuments, isPending: isLegalDocumentsPending } = useQuery({
    ...orpc.user.getLegalDocuments.queryOptions(),
    enabled: !isPending && !!user && !isLaunch && needsLegalAcceptance,
  });

  const isAwaitingLegalDocuments =
    needsLegalAcceptance && (isLegalDocumentsPending || !legalDocuments);

  useEffect(() => {
    if (isPending) return;
    if (!user) {
      navigate({ to: "/sign-in", replace: true });
      return;
    }
    if (isLaunch) {
      window.location.assign(destination);
      return;
    }
    if (needsLegalAcceptance) return;
    window.location.assign(destination);
  }, [isPending, user, isLaunch, needsLegalAcceptance, destination, navigate]);

  const handleAccept = async () => {
    if (!legalAccepted) {
      setError("Please confirm that you agree to the Terms of Service and Privacy Policy.");
      return;
    }
    setIsSubmitting(true);
    setError(null);
    try {
      await orpcClient.user.acceptLegalDocuments({
        tosVersion: legalDocuments!.tos.currentVersion,
        privacyVersion: legalDocuments!.privacy.currentVersion,
      });
      window.location.assign(destination);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (
    isPending ||
    needsLegalAcceptance === false ||
    isAwaitingLegalDocuments ||
    !user ||
    isLaunch ||
    !legalDocuments
  ) {
    return <LoadingState message="Loading..." />;
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-gray-900">Fifth Door</h1>
        </div>

        <Card>
          <CardHeader className="text-center">
            <CardTitle>We updated our policies</CardTitle>
            <CardDescription>
              We have updated our Terms of Service and Privacy Policy. Please review and accept the
              latest versions to continue.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <LegalConsentCheckbox
              id="accept-legal-consent"
              checked={legalAccepted}
              onCheckedChange={setLegalAccepted}
            />
            {error && <div className="text-sm text-red-600 bg-red-50 p-3 rounded-md">{error}</div>}
            <Button
              type="button"
              className="w-full"
              disabled={isSubmitting}
              onClick={() => void handleAccept()}
            >
              {isSubmitting ? "Saving..." : "Continue"}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
