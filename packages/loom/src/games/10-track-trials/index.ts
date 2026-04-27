import type { Game } from "../../sdk";
import { Prefabs, z } from "../../sdk";
import { calculateUnlockedRound, phases, refreshSeasonState } from "./server/phases";
import type { AwardTier, SongwriterIdolAction, SongwriterIdolClientState, Track } from "./state";
import { SongwriterIdolState } from "./state";

export type { SongwriterIdolClientState } from "./state";
export { SongwriterIdolState } from "./state";

// Zod schema for LLM scoring response
const judgeSongSchema = z.object({
  clarity: z.number().min(0).max(2.5),
  creativity: z.number().min(0).max(2.5),
  emotionVibe: z.number().min(0).max(2.5),
  structure: z.number().min(0).max(2.5),
  commentary: z.string(),
});

// Zod schema for content moderation
const moderateLyricsSchema = z.object({
  isAppropriate: z.boolean(),
  reason: z.string().optional(),
});

export type JudgeSongResult = z.infer<typeof judgeSongSchema>;
export type ModerateLyricsResult = z.infer<typeof moderateLyricsSchema>;

/** Calculate cumulative score from all submitted tracks */
function getCumulativeScore(tracks: Track[]): number {
  return tracks.reduce((sum, track) => sum + (track.score?.total ?? 0), 0);
}

/** Determine earned badge based on cumulative score */
function getEarnedBadge(score: number, tiers: AwardTier[]): { badge: string; name: string } | null {
  for (const tier of tiers) {
    if (score >= tier.minScore && score <= tier.maxScore) {
      return { badge: tier.badge, name: tier.name };
    }
  }
  return null;
}

export const tenTrackTrialsGame: Game<
  SongwriterIdolState,
  SongwriterIdolAction,
  SongwriterIdolClientState
> = {
  manifest: {
    name: "10-Track Trials",
    minPlayers: 1,
    maxPlayers: 1,
    leaderboardMode: "high_score",
    playStyle: "standard",
    description: {
      overview:
        "A 10-day songwriting competition where you build your own album — one track per day.",
      goal: "Write original songs that score high with the AI judge to build the best album.",
      gameplay: [
        "A new round unlocks each day. Join mid-season and catch up on missed rounds.",
        "Each round has a theme. Title your song, then write Verse 1, Pre-Chorus, and Chorus.",
        "Submit your lyrics to be judged on clarity, creativity, emotion, and structure.",
        "After 10 tracks, name your album and earn your flair badge.",
      ],
      end: "Your final album score is the sum of all 10 tracks. Earn badges based on your total!",
    },
    assets: {
      sets: [Prefabs.SOUNDS_QUIZ, Prefabs.SOUNDS_GAME_END],
      images: {
        "badge-platinum": { description: "Platinum record award badge, icy metallic disc" },
        "badge-gold": { description: "Gold record award badge, warm gleaming disc" },
        "badge-silver": { description: "Silver record award badge, cool polished disc" },
        "badge-rising-star": { description: "Rising star badge with star burst rays" },
      },
    },
    content: {
      activeSeason: {
        description: "Pointer to the current active season ID",
        schema: z.object({
          seasonId: z.string(),
        }),
      },
      season: {
        description: "Season configuration with rounds (keyed by season ID like 'season_1')",
        schema: z.object({
          seasonNumber: z.number(),
          seasonName: z.string(),
          startDate: z.string(),
          rounds: z.array(
            z.object({
              round: z.number(),
              theme: z.string(),
              prompt: z.string(),
            }),
          ),
        }),
      },
      trackLeaderboard: {
        description: "Top scores for each track in a season (keyed by 'seasonId-roundN')",
        schema: z.object({
          entries: z.array(
            z.object({
              playerId: z.number(),
              username: z.string(),
              songTitle: z.string(),
              score: z.number(),
            }),
          ),
        }),
      },
      albumLeaderboard: {
        description: "Top album scores for a season (keyed by seasonId)",
        schema: z.object({
          entries: z.array(
            z.object({
              playerId: z.number(),
              username: z.string(),
              albumName: z.string(),
              totalScore: z.number(),
            }),
          ),
        }),
      },
    },
    playerContent: {
      album: {
        description: "Player's album progress for the current season (keyed by seasonId)",
        schema: z.object({
          seasonId: z.string(),
          seasonNumber: z.number(),
          tracks: z.array(
            z.object({
              round: z.number(),
              title: z.string(),
              theme: z.string(),
              prompt: z.string(),
              verse1: z.string(),
              preChorus: z.string(),
              chorus: z.string(),
              score: z
                .object({
                  clarity: z.number(),
                  creativity: z.number(),
                  emotionVibe: z.number(),
                  structure: z.number(),
                  total: z.number(),
                  commentary: z.string(),
                })
                .nullable(),
              submittedAt: z.number().nullable(),
            }),
          ),
          albumName: z.string().nullable(),
          completedAt: z.number().nullable(),
        }),
      },
    },
    llm: {
      calls: {
        judgeSong: {
          description: "Judge a player's song lyrics on four criteria",
          progressMessage: "The judges are listening...",
          prompt: `You are a music critic judging a songwriting competition. The theme for this round is "{{theme}}".

The player submitted these lyrics:

VERSE 1:
{{verse1}}

PRE-CHORUS:
{{preChorus}}

CHORUS:
{{chorus}}

Score each category from 0.0 to 2.5 (one decimal place) using these ranges:

1. CLARITY — How understandable are the lyrics?
   • 2.3–2.5: Very clear, images land, meaning is obvious
   • 1.8–2.2: Mostly clear with minor confusion
   • 1.0–1.7: Confusing or disconnected lines
   • 0.0–0.9: Very hard to follow, meaning unclear

2. CREATIVITY — How fresh or interesting are the ideas?
   • 2.3–2.5: Strong imagery, unique lines, memorable hooks
   • 1.8–2.2: Some creative moments mixed with basic lines
   • 1.0–1.7: Mostly simple or predictable
   • 0.0–0.9: Very basic or generic

3. EMOTION/VIBE — Does the song create a feeling?
   • 2.3–2.5: Strong emotional impact, clear vibe
   • 1.8–2.2: Decent vibe that could be stronger
   • 1.0–1.7: Inconsistent or unclear emotion
   • 0.0–0.9: No emotional direction

4. STRUCTURE — Does it follow Verse 1 → Pre-Chorus → Chorus and flow well?
   • 2.3–2.5: All sections complete, transitions flow naturally
   • 1.8–2.2: All sections present but transitions rough
   • 1.0–1.7: Sections uneven or missing details
   • 0.0–0.9: Missing sections or incorrect format

The total of all four scores gives the final score out of 10:
• 9.0+ = Excellent overall
• 7.5–8.9 = Good with room to grow
• 5.0–7.4 = Decent foundation, needs work
• 3.0–4.9 = Weak but some potential
• Below 3.0 = Basics are missing

Write a 2-4 sentence commentary as a warm but honest music critic. Reference specific lines or moments from the lyrics. Be encouraging but constructive — point out what worked and what could improve.`,
          schema: judgeSongSchema,
          tier: "balanced",
          temperature: 0.7,
        },
        moderateLyrics: {
          description: "Check if lyrics are PG-15 appropriate",
          progressMessage: "Checking content...",
          prompt: `Review these song lyrics for a PG-15 audience (suitable for ages 15+).

VERSE 1:
{{verse1}}

PRE-CHORUS:
{{preChorus}}

CHORUS:
{{chorus}}

Reject if the lyrics contain:
- Explicit sexual content
- Graphic violence
- Hate speech or slurs
- Detailed drug use instructions

Allow:
- Mild profanity
- Romantic themes
- Emotional intensity
- References to adult topics handled maturely

Is this content appropriate for PG-15?`,
          schema: moderateLyricsSchema,
          tier: "fast",
        },
      },
    },
  },

  runtime: {
    phases,
    initialPhase: "init",

    async setup(_services, players) {
      const state = new SongwriterIdolState();
      state.players = players;
      return state;
    },

    // Matches live across many real-world days (a full season). Re-pull the
    // latest season config + leaderboards on every render so the player always
    // sees today's content; initial population happens in init.onEnter at
    // match creation. Mutations to `state` here are not persisted — the next
    // render will recompute fresh, and any action will see the refreshed
    // values for the duration of its own invocation.
    clientState: async (state, _viewerId, isComplete, _phase, services) => {
      await refreshSeasonState(services, state);

      const cumulativeScore = getCumulativeScore(state.tracks);

      // Derive unlock fresh every render. Stored state.currentUnlockedRound is
      // only reliable at match creation — a resumed match that sat in the DB
      // across days will have a stale copy, so gate on today's date instead.
      const today = new Date().toISOString().slice(0, 10);
      const { unlockedRound, seasonDay } = calculateUnlockedRound(
        state.seasonStartDate,
        today,
        state.totalRounds,
      );

      const completedRounds = state.tracks.map((t) => t.round);

      const availableRounds: number[] = [];
      for (let r = 1; r <= unlockedRound && r <= state.totalRounds; r++) {
        if (!completedRounds.includes(r)) {
          availableRounds.push(r);
        }
      }

      // Can name album if all rounds are complete
      const canNameAlbum = state.tracks.length >= state.totalRounds;

      // Can finish if album is named
      const canFinish = canNameAlbum && state.albumName !== null;

      const earnedBadge =
        isComplete || state.albumName !== null
          ? getEarnedBadge(cumulativeScore, state.awardTiers)
          : null;

      // Convert Map to Record for client
      const trackLeaderboards: Record<
        number,
        { entries: { playerId: number; username: string; songTitle: string; score: number }[] }
      > = {};
      for (const [round, lb] of state.trackLeaderboards) {
        trackLeaderboards[round] = lb;
      }

      return {
        seasonId: state.seasonId,
        seasonName: state.seasonName,
        seasonDay,
        currentUnlockedRound: unlockedRound,
        totalRounds: state.totalRounds,
        roundThemes: state.roundThemes,
        tracks: state.tracks,
        completedRounds,
        availableRounds,
        activeWritingRound: state.activeWritingRound,
        currentTheme: state.currentTheme,
        currentPrompt: state.currentPrompt,
        latestScore: state.latestScore,
        cumulativeScore,
        albumName: state.albumName,
        canNameAlbum,
        canFinish,
        earnedBadge,
        trackLeaderboards,
        albumLeaderboard: state.albumLeaderboard,
      };
    },

    onResign: async (services, state, playerId) => {
      const cumulativeScore = getCumulativeScore(state.tracks);
      await services.events.playSound("lose-sound");
      return {
        state,
        complete: true,
        results: [{ playerId, outcome: "quit", score: cumulativeScore }],
      };
    },
  },
};

export default tenTrackTrialsGame;
