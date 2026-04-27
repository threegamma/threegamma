import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import React from "react";
import { orpc } from "@/lib/api";

interface UseBotPlayOptions {
  matchId: number | null;
  enabled?: boolean;
}

interface UseBotPlayResult {
  botSlots: number[];
  isLoading: boolean;
  setBotStatus: (playerId: number, isBot: boolean) => void;
  triggerBotTurn: () => void;
  isBot: (playerId: number) => boolean;
  isUpdating: boolean;
}

export function useBotPlay({ matchId, enabled = true }: UseBotPlayOptions): UseBotPlayResult {
  const queryClient = useQueryClient();
  const safeMatchId = matchId ?? 0;
  const isEnabled = enabled && safeMatchId > 0;

  const slotsQuery = useQuery({
    ...orpc.bot.getBotSlots.queryOptions({ input: { matchId: safeMatchId } }),
    enabled: isEnabled,
  });

  const botSlots = slotsQuery.data?.botSlots ?? [];

  const invalidateSlots = React.useCallback(() => {
    queryClient.invalidateQueries({
      queryKey: orpc.bot.getBotSlots.key({ input: { matchId: safeMatchId } }),
    });
  }, [queryClient, safeMatchId]);

  const setStatusMutation = useMutation({
    ...orpc.bot.setStatus.mutationOptions(),
    onSuccess: invalidateSlots,
  });

  const triggerMutation = useMutation({
    ...orpc.bot.triggerTurn.mutationOptions(),
  });

  const setBotStatus = React.useCallback(
    (playerId: number, isBot: boolean) => {
      if (!isEnabled) return;
      setStatusMutation.mutate({ matchId: safeMatchId, playerId, isBot });
    },
    [setStatusMutation, safeMatchId, isEnabled],
  );

  const triggerBotTurn = React.useCallback(() => {
    if (!isEnabled) return;
    triggerMutation.mutate({ matchId: safeMatchId });
  }, [triggerMutation, safeMatchId, isEnabled]);

  const isBot = React.useCallback((playerId: number) => botSlots.includes(playerId), [botSlots]);

  return {
    botSlots,
    isLoading: slotsQuery.isLoading,
    setBotStatus,
    triggerBotTurn,
    isBot,
    isUpdating: setStatusMutation.isPending,
  };
}
