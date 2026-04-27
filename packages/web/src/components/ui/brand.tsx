import { Link } from "@tanstack/react-router";
import { useSignedImageUrl } from "@/hooks/useSignedImageUrl";
import { useSession } from "@/lib/auth";
import { cn } from "@/lib/utils";

interface BrandProps {
  className?: string;
}

export function Brand({ className }: BrandProps) {
  const { data: session } = useSession();
  const isAnonymous =
    session?.user?.isAnonymous === true || session?.user?.authProvider === "launch";

  // For anonymous users, link to fifthdoor.com instead of /
  if (isAnonymous) {
    return (
      <a
        href="https://fifthdoor.com"
        className={cn(
          "flex items-center gap-2 hover:opacity-80 transition-opacity h-10",
          className,
        )}
      >
        <Logo />
      </a>
    );
  }

  return (
    <Link
      to="/"
      className={cn("flex items-center gap-2 hover:opacity-80 transition-opacity h-10", className)}
    >
      <Logo />
    </Link>
  );
}

export function Logo({ className }: { className?: string }) {
  const logoUrl = "https://cinderella-dev.s3.us-east-2.amazonaws.com/games/logo.png";
  const { data: signedUrlData } = useSignedImageUrl({ url: logoUrl });
  const signedUrl = signedUrlData?.signedUrl ?? logoUrl;

  return <img src={signedUrl} alt="Fifth Door Logo" className={cn("w-30", className)} />;
}
