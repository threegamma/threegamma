import type { PhaseResult } from "../../../sdk";
import { createGameFactories } from "../../../sdk";
import type { Answer, BelowDeckFeudAction, BelowDeckFeudState } from "../state";

const { phase, action, helper } = createGameFactories<BelowDeckFeudState, BelowDeckFeudAction>();

interface DailyPuzzle {
  question: string;
  answers: Array<{ text: string; points: number }>;
  tomorrowQuestion: string;
}

interface JudgeResult {
  matchedAnswer: string | null;
}

interface CommunityAnswers {
  answers: Array<{ answer: string; count: number }>;
}

interface PlayerContribution {
  contributedDates: string[];
}

function getTomorrowDate(today: string): string {
  const d = new Date(`${today}T12:00:00Z`);
  d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
}

const checkSemanticMatch = helper(
  async (services, _state, guess: string, unrevealed: Answer[]): Promise<Answer | null> => {
    const result = (await services.llm.call("judgeAnswer", {
      answers: unrevealed.map((a) => a.text).join(", "),
      guess,
    })) as JudgeResult;

    if (result.matchedAnswer) {
      return unrevealed.find((a) => a.text === result.matchedAnswer) ?? null;
    }
    return null;
  },
);

const loadDailyPuzzle = helper(
  async (
    services,
    _state,
  ): Promise<{ question: string; answers: Answer[]; tomorrowQuestion: string } | null> => {
    const today = await services.date.today();
    const puzzle = await services.content.get<DailyPuzzle>("daily-puzzle", today);

    if (!puzzle) {
      return null;
    }

    const answers: Answer[] = puzzle.answers.map((a, i) => ({
      text: a.text,
      points: a.points,
      revealed: false,
      rank: i + 1,
    }));

    return { question: puzzle.question, answers, tomorrowQuestion: puzzle.tomorrowQuestion };
  },
);

export const phases = {
  playing: phase({
    async getActions(_services, state, _playerId) {
      if (state.roundComplete) {
        if (state.currentRound >= state.totalRounds) {
          return [];
        }
        return [action({ name: "nextRound", label: "Next Round" })];
      }

      if (state.strikes >= state.maxStrikes) {
        return [];
      }

      return [
        action({ name: "guess", label: "Guess an answer", input: { value: { type: "text" } } }),
        action({ name: "timeUp", label: "Time expired" }),
      ];
    },

    async onEnter(services, state): Promise<PhaseResult<BelowDeckFeudState>> {
      const puzzle = await loadDailyPuzzle(services, state);

      if (!puzzle) {
        state.question = "No puzzle available for today. Check back later!";
        state.answers = [];
        state.roundComplete = true;
        state.gameComplete = true;
        return { state };
      }

      state.question = puzzle.question;
      state.answers = puzzle.answers;
      state.tomorrowQuestion = puzzle.tomorrowQuestion;
      state.timerStartedAt = await services.date.now();
      state.strikes = 0;
      state.roundComplete = false;
      state.roundScore = 0;

      return { state };
    },

    async onAction(services, state, playerId, action): Promise<PhaseResult<BelowDeckFeudState>> {
      if (action.name === "timeUp") {
        for (const answer of state.answers) {
          answer.revealed = true;
        }
        state.roundComplete = true;
        await services.events.toast({ message: "Time's Up!", type: "error" });
        await services.events.playSound("buzz");

        if (state.currentRound >= state.totalRounds) {
          state.gameComplete = true;
          return { state, reset: "contributing" };
        }

        return { state };
      }

      if (action.name === "nextRound") {
        return { state };
      }

      if (action.name !== "guess") {
        return { state };
      }

      if (!action.data) return { state };
      const guess = action.data.trim().toLowerCase();
      if (!guess) return { state };

      const alreadyRevealed = state.answers.find(
        (a) => a.revealed && a.text.toLowerCase() === guess,
      );
      if (alreadyRevealed) {
        state.strikes += 1;
        await services.events.toast({ message: "Already guessed!", type: "error" });
        await services.events.animate("strikes", "shake");
        await services.events.playSound("buzz");
        return checkRoundEnd(services, state, playerId);
      }

      const exactMatch = state.answers.find((a) => !a.revealed && a.text.toLowerCase() === guess);
      if (exactMatch) {
        return handleCorrectGuess(services, state, exactMatch, playerId);
      }

      const unrevealed = state.answers.filter((a) => !a.revealed);
      const semanticMatch = await checkSemanticMatch(services, state, guess, unrevealed);
      if (semanticMatch) {
        return handleCorrectGuess(services, state, semanticMatch, playerId);
      }

      state.strikes += 1;
      await services.events.toast({ message: "Not on the board!", type: "error" });
      await services.events.animate("strikes", "shake");
      await services.events.playSound("buzz");

      return checkRoundEnd(services, state, playerId);
    },
  }),

  contributing: phase({
    async getActions(_services, state, _playerId) {
      if (state.hasContributed || state.contributionSubmitted) {
        return [action({ name: "finishGame", label: "See Results" })];
      }

      return [
        action({
          name: "submitContribution",
          label: "Submit Answer",
          input: { value: { type: "text" } },
        }),
        action({ name: "finishGame", label: "Skip & See Results" }),
      ];
    },

    async onEnter(services, state): Promise<PhaseResult<BelowDeckFeudState>> {
      const today = await services.date.today();
      const tomorrowDate = getTomorrowDate(today);
      state.tomorrowDate = tomorrowDate;

      const playerContrib = await services.playerContent.get<PlayerContribution>("contribution");
      if (playerContrib?.contributedDates?.includes(tomorrowDate)) {
        state.hasContributed = true;
      }

      return { state };
    },

    async onAction(services, state, _playerId, action): Promise<PhaseResult<BelowDeckFeudState>> {
      if (action.name === "finishGame") {
        return {
          state,
          complete: true,
          results: [
            { playerId: state.players[0].id, outcome: "complete", score: state.totalScore },
          ],
        };
      }

      if (action.name === "submitContribution") {
        const answer = (action.data as string)?.trim();
        if (!answer || state.hasContributed || state.contributionSubmitted) {
          return { state };
        }

        const tomorrowDate = state.tomorrowDate;

        let communityData = await services.content.get<CommunityAnswers>(
          "community-answers",
          tomorrowDate,
        );

        if (!communityData) {
          communityData = { answers: [] };
        }

        const normalizedAnswer = answer.toLowerCase();
        const existingAnswer = communityData.answers.find(
          (a) => a.answer.toLowerCase() === normalizedAnswer,
        );

        if (existingAnswer) {
          existingAnswer.count++;
        } else {
          communityData.answers.push({ answer, count: 1 });
        }

        await services.content.setKeyed("community-answers", tomorrowDate, communityData);

        const playerContrib = await services.playerContent.get<PlayerContribution>("contribution");
        const contributedDates = playerContrib?.contributedDates ?? [];
        contributedDates.push(tomorrowDate);
        await services.playerContent.set("contribution", { contributedDates });

        state.contributionSubmitted = true;

        await services.events.toast({
          message: "Answer submitted! Check back tomorrow to see if it makes the board",
          type: "success",
        });

        return { state };
      }

      return { state };
    },
  }),
};

const handleCorrectGuess = helper(
  async (
    services,
    state,
    answer: Answer,
    _playerId: number,
  ): Promise<PhaseResult<BelowDeckFeudState>> => {
    answer.revealed = true;
    state.roundScore += answer.points;
    state.totalScore += answer.points;

    await services.events.toast({ message: `+${answer.points} pts!`, type: "success" });
    await services.events.animate("score", "pulse");
    await services.events.playSound("chime");

    const allRevealed = state.answers.every((a) => a.revealed);
    if (allRevealed) {
      state.roundComplete = true;
      await services.events.toast({ message: "You got them all!", type: "success" });
      await services.events.playSound("win-fanfare");

      if (state.currentRound >= state.totalRounds) {
        state.gameComplete = true;
        return { state, reset: "contributing" };
      }
    }

    return { state };
  },
);

const checkRoundEnd = helper(
  async (services, state, _playerId: number): Promise<PhaseResult<BelowDeckFeudState>> => {
    if (state.strikes >= state.maxStrikes) {
      for (const answer of state.answers) {
        answer.revealed = true;
      }
      state.roundComplete = true;
      await services.events.toast({ message: "3 Strikes — Round Over!", type: "error" });
      await services.events.playSound("buzz");

      if (state.currentRound >= state.totalRounds) {
        state.gameComplete = true;
        return { state, reset: "contributing" };
      }
    }

    return { state };
  },
);
