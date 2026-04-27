import { getUsernameInitials, type PlayerTappedData } from "@fifth-door/loom";
import { X } from "lucide-react";
import { BottomDrawer } from "./BottomDrawer";

interface PlayerDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  player: PlayerTappedData | null;
  headerColor?: string;
}

export function PlayerDrawer({ isOpen, onClose, player, headerColor }: PlayerDrawerProps) {
  if (!player) return null;

  const accent = headerColor ?? "#64748b";

  return (
    <BottomDrawer isOpen={isOpen} onClose={onClose}>
      {/* Header */}
      <div className="shrink-0 flex items-center justify-between px-4 pt-4 pb-2">
        <span className="text-base font-semibold text-slate-900">Player Info</span>
        <button
          type="button"
          onClick={onClose}
          className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center transition-colors"
        >
          <X className="w-4 h-4 text-slate-600" />
        </button>
      </div>

      {/* Player content */}
      <div className="px-4 pb-6 pt-2 flex flex-col items-center gap-4">
        {/* Large avatar */}
        <div
          className="w-20 h-20 rounded-full flex items-center justify-center"
          style={{
            backgroundColor: `${accent}20`,
            boxShadow: player.active
              ? `0 0 0 4px ${accent}, 0 0 12px ${accent}80`
              : `0 0 0 3px ${accent}40`,
          }}
        >
          <span className="text-2xl font-bold" style={{ color: accent }}>
            {getUsernameInitials(player.username ?? "?")}
          </span>
        </div>

        {/* Username */}
        <div className="flex items-center justify-center gap-1.5 max-w-full">
          <span className="text-lg font-semibold text-slate-900 truncate">
            {player.username ?? "Unknown Player"}
          </span>
        </div>

        {/* Primary stat */}
        {player.primaryStat && (
          <div className="flex items-center gap-2 text-slate-600">
            <span className="text-sm">{player.primaryStat.label}:</span>
            <span className="text-base font-semibold text-slate-900">
              {player.primaryStat.value}
            </span>
          </div>
        )}
      </div>
    </BottomDrawer>
  );
}
