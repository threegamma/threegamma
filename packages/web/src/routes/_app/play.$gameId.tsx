import { createFileRoute, redirect } from "@tanstack/react-router";
import { z } from "zod";

const searchParamsSchema = z.object({
  matchId: z.coerce.number().optional(),
  lobbyId: z.coerce.number().optional(),
  password: z.string().optional(),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  lobby: z
    .union([z.literal("true"), z.literal("false"), z.boolean()])
    .optional()
    .transform((v) => v === true || v === "true"),
});

export const Route = createFileRoute("/_app/play/$gameId")({
  validateSearch: searchParamsSchema,
  beforeLoad: ({ params, search }) => {
    throw redirect({
      to: "/discover/play/$gameId",
      params: { gameId: params.gameId },
      search,
      replace: true,
    });
  },
});
