import { Logo } from "@/components/ui/logo";
import { cn } from "@/lib/utils";

interface GameCoverBannerProps {
  coverImageUrl: string | null | undefined;
  title: string;
  className?: string;
}

export function GameCoverBanner({ coverImageUrl, title, className }: GameCoverBannerProps) {
  const hasImage = !!coverImageUrl;

  return (
    <div className={cn("relative w-full overflow-hidden", className)}>
      <div className="aspect-[5/1] w-full relative">
        {hasImage ? (
          <>
            <img src={coverImageUrl} alt={title} className="h-full w-full object-cover" />
            {/* Gradient overlay for better text readability */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
          </>
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-brand-primary/10 to-brand-accent-slate-grey/10">
            <Logo className="w-24 h-24 opacity-60" />
          </div>
        )}
      </div>
    </div>
  );
}
