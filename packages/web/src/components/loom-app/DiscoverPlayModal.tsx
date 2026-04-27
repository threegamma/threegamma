import type { GameBySlug } from "@fifth-door/schemas";
import { useNavigate } from "@tanstack/react-router";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useIsMobile } from "@/hooks/use-mobile";
import type { ExistingMatchData } from "@/lib/match";
import { GamePlayer } from "./GamePlayer";
import { PlayViewportContainer, playDialogContentClassName } from "./PlayViewportContainer";

interface DiscoverPlayModalProps {
  game: GameBySlug;
  targetDate?: string;
  initialMatchId?: number;
  initialLobbyId?: number;
  lobbyPassword?: string;
  initialLobbyOpen?: boolean;
  existingMatch?: ExistingMatchData;
}

export function DiscoverPlayModal({
  game,
  targetDate,
  initialMatchId,
  initialLobbyId,
  lobbyPassword,
  initialLobbyOpen,
  existingMatch,
}: DiscoverPlayModalProps) {
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const shouldAutoStart =
    existingMatch != null ||
    initialMatchId != null ||
    initialLobbyId != null ||
    initialLobbyOpen ||
    targetDate != null;

  const handleClose = () => {
    navigate({ to: "/discover" });
  };

  return (
    <Dialog open onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className={playDialogContentClassName(isMobile)}>
        <PlayViewportContainer>
          <GamePlayer
            key={game.id}
            gameId={game.id}
            slug={game.slug}
            gameTitle={game.title}
            subtitle={game.subtitle ?? undefined}
            minPlayers={game.minPlayers}
            maxPlayers={game.maxPlayers}
            leaderboardMode={game.leaderboardMode}
            isDaily={game.playStyle === "daily"}
            gameDescription={game.gameDescription}
            startScreenConfig={game.startScreenConfig}
            targetDate={targetDate}
            existingMatch={existingMatch}
            initialMatchId={initialMatchId}
            initialLobbyId={initialLobbyId}
            lobbyPassword={lobbyPassword}
            initialLobbyOpen={initialLobbyOpen}
            autoStart={shouldAutoStart}
            alwaysShowStartScreen={!shouldAutoStart}
            phoneFrame={false}
            applyShellChrome={false}
          />
        </PlayViewportContainer>
      </DialogContent>
    </Dialog>
  );
}
