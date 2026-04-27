import type { Game } from "@fifth-door/schemas";
import { Slot } from "@radix-ui/react-slot";

interface StartGameTriggerProps {
  game: Game;
  asChild?: boolean;
  children: React.ReactNode;
  disabled?: boolean;
  onClick?: () => void;
}

export function StartGameTrigger({
  asChild = false,
  children,
  disabled = false,
  onClick,
}: StartGameTriggerProps) {
  // Allow starting games even without published version
  const canStartGame = true;
  const isDisabled = disabled || !canStartGame;

  const handleClick = () => {
    if (!isDisabled) {
      onClick?.();
    }
  };

  const Comp = asChild ? Slot : "button";

  return (
    <Comp onClick={handleClick} disabled={isDisabled}>
      {children}
    </Comp>
  );
}
