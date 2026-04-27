import type { Game, RefinementQuestion } from "@fifth-door/schemas";
import { useMutation } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import { Loader2, PartyPopper, Puzzle, Spade, Type } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { LogoLink } from "@/components/ui/logo";
import { useHasGames } from "@/hooks/useHasGames";
import { orpc } from "@/lib/api";
import { useSession } from "@/lib/auth";
import { captureEvent } from "@/lib/posthog";
import { isLaunchUser } from "@/lib/routeConfig";
import { useStudioInitStore } from "@/stores/studioInitStore";
import { FeaturedGamesRow } from "./FeaturedGamesRow";
import { IdeaTextarea, type StarterTemplate } from "./IdeaTextarea";
import { NoiseOverlay } from "./NoiseOverlay";
import { RefinementQuestions } from "./RefinementQuestions";
import { RemixSuggestionStep } from "./RemixSuggestionStep";

type IdeationStep = 1 | 2 | "remix";

interface RefinementAnswer {
  question: string;
  answer: string;
}

const STARTERS: StarterTemplate[] = [
  {
    id: "word_game",
    label: "Word Game",
    icon: Type,
    iconColor: "#a78bfa",
    prompts: [
      "A word game where you guess a hidden word from letter-by-letter clues.",
      "A spelling challenge where you form as many words as possible from a set of letters.",
      "A word association game where you find hidden connections between groups of words.",
      "A crossword-style game where you fill in intersecting words from cryptic hints.",
      "A word chain game where each answer must start with the last letter of the previous one.",
      "A word game where you decode an encrypted quote by swapping letters one at a time.",
    ],
  },
  {
    id: "puzzle",
    label: "Puzzle",
    icon: Puzzle,
    iconColor: "#34d399",
    prompts: [
      "A code-cracking puzzle where you deduce a secret pattern through logic.",
      "A match-and-clear puzzle with cascading combos and escalating difficulty.",
      "A sorting puzzle where you organize items into the right bins under tricky constraints.",
      "A sliding tile puzzle where you rearrange a scrambled image into the correct order.",
      "A logic grid puzzle where you eliminate possibilities to find the one valid solution.",
      "A pipe-connecting puzzle where you build a path before a timer runs out.",
    ],
  },
  {
    id: "card_game",
    label: "Card Game",
    icon: Spade,
    iconColor: "#60a5fa",
    prompts: [
      "A card-shedding game where you race to empty your hand with special wild cards.",
      "A strategic card game where you draft from a shared pool each round.",
      "A trick-taking card game with unique powers that change the rules each hand.",
      "A bluffing card game where you can lie about what you played and hope nobody calls it.",
      "A two-player duel card game where each card has attack, defense, and special abilities.",
      "A solitaire card game where you clear the tableau by stacking cards in the right order.",
      "A card game where you gamble on whether the next card drawn will be higher or lower.",
    ],
  },
  {
    id: "party_game",
    label: "Party Game",
    icon: PartyPopper,
    iconColor: "#fb923c",
    prompts: [
      "A fill-in-the-blank party game where the funniest answer wins each round.",
      "A group guessing game where you try to match the most popular survey answers.",
      "A storytelling game where players build on each other's increasingly wild plot twists.",
      "A celebrity name-guessing game where you give one-word clues under time pressure.",
      "A lying game where one player makes up a fake definition and everyone guesses which is real.",
    ],
  },
];

const stepVariants = {
  enter: { opacity: 0, x: 40 },
  center: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: -40 },
};

const stepTransition = { duration: 0.25, ease: [0.25, 0.1, 0.25, 1] as const };

function buildPrompt(idea: string, answers: RefinementAnswer[], extras: string): string {
  const parts = [idea.trim()];
  for (const a of answers) {
    parts.push(`- ${a.question} ${a.answer}`);
  }
  if (extras.trim()) {
    parts.push(extras.trim());
  }
  return parts.join("\n");
}

export function CreateQuickstartPage() {
  const navigate = useNavigate();
  const { data: session } = useSession();
  const setStudioInit = useStudioInitStore((s) => s.set);
  const [step, setStep] = useState<IdeationStep>(1);
  const [remixGame, setRemixGame] = useState<Game | null>(null);
  const [ideaInput, setIdeaInput] = useState("");
  const [questions, setQuestions] = useState<RefinementQuestion[]>([]);
  const [answers, setAnswers] = useState<Map<string, string>>(new Map());
  const [extras, setExtras] = useState("");
  const [questionIndex, setQuestionIndex] = useState(0);

  const generateQuestionsMutation = useMutation(
    orpc.games.generateRefinementQuestions.mutationOptions(),
  );

  const totalSteps = 2;

  const answersArray = useMemo((): RefinementAnswer[] => {
    const result: RefinementAnswer[] = [];
    for (const q of questions) {
      const val = answers.get(q.key);
      if (val) {
        const option = q.options.find((o) => o.value === val);
        result.push({ question: q.question, answer: option?.label || val });
      }
    }
    return result;
  }, [questions, answers]);

  const suggestedPrompt = useMemo(
    () => buildPrompt(ideaInput, answersArray, extras),
    [ideaInput, answersArray, extras],
  );

  useEffect(() => {
    captureEvent("create_page_viewed");
  }, []);

  const advanceTo = (target: IdeationStep) => setStep(target);

  const handleRemixGameSelect = (game: Game) => {
    setRemixGame(game);
    captureEvent("create_remix_game_selected", { game_id: game.id, game_title: game.title });
    advanceTo("remix");
  };

  const handleIdeaSubmit = useCallback(async () => {
    if (ideaInput.trim().length === 0) return;

    captureEvent("create_idea_submitted");

    setStep(2);
    setQuestionIndex(0);
    setAnswers(new Map());
    setExtras("");

    try {
      const result = await generateQuestionsMutation.mutateAsync({ idea: ideaInput.trim() });
      setQuestions(result.questions);
      captureEvent("create_questions_loaded", {
        question_count: result.questions.length,
      });
    } catch {
      captureEvent("create_questions_failed");
      setStep(1);
      toast.error("Couldn't generate questions — try again");
    }
  }, [ideaInput, generateQuestionsMutation]);

  const handleSetAnswer = useCallback((key: string, value: string) => {
    setAnswers((prev) => {
      const next = new Map(prev);
      next.set(key, value);
      return next;
    });
  }, []);

  const handleLaunch = () => {
    const finalPrompt = suggestedPrompt;
    const hasSignedInUser = !!session?.user && !isLaunchUser(session.user);
    captureEvent("create_build_clicked", {
      used_custom_idea: ideaInput.trim().length > 0,
      prompt_length: finalPrompt.length,
      edited_extras: extras.trim().length > 0,
      requires_sign_in: !hasSignedInUser,
    });

    const initContext = { type: "create" as const, prompt: finalPrompt };

    if (!hasSignedInUser) {
      captureEvent("create_auth_redirect");
      useStudioInitStore.getState().persist(initContext);
      void navigate({
        to: "/sign-in",
        search: { redirect: "/sessions/new/chat" },
      });
      return;
    }

    setStudioInit(initContext);
    void navigate({
      to: "/sessions/$id/$tab",
      params: { id: "new", tab: "chat" },
    });
  };

  return (
    <div className="relative flex-1 min-h-0">
      <div className="absolute inset-0 bg-brand-primary">
        <LogoLink variant="light" to="/create" className="absolute top-4 left-4 z-20" />
        {session?.user ? <BackToAppLink /> : <LoginLink />}
        <AnimatePresence mode="wait">
          {step === 1 && (
            <IdeaStep
              ideaInput={ideaInput}
              onIdeaChange={setIdeaInput}
              onSubmit={handleIdeaSubmit}
              starters={STARTERS}
              onSelectRemixGame={handleRemixGameSelect}
            />
          )}

          {step === 2 && (
            <RefinementStep
              step={step}
              totalSteps={totalSteps}
              questions={questions}
              answers={answers}
              setAnswer={handleSetAnswer}
              extras={extras}
              setExtras={setExtras}
              questionIndex={questionIndex}
              setQuestionIndex={setQuestionIndex}
              suggestedPrompt={suggestedPrompt}
              isLoading={generateQuestionsMutation.isPending}
              onBack={() => advanceTo(1)}
              onLaunch={handleLaunch}
            />
          )}

          {step === "remix" && remixGame && (
            <motion.div
              key="step-remix"
              variants={stepVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={stepTransition}
              className="relative min-h-full bg-brand-primary"
              style={{ minHeight: "100dvh" }}
            >
              <div className="relative z-10 mx-auto w-full max-w-2xl px-4 py-10 md:px-6 md:py-14">
                <RemixSuggestionStep game={remixGame} onBack={() => advanceTo(1)} />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

function BackToAppLink() {
  const hasGames = useHasGames();
  return (
    <div className="absolute top-4 right-4 z-20">
      <Link
        to={hasGames ? "/sessions" : "/discover"}
        className="text-sm font-medium text-white/70 hover:text-white transition-colors"
      >
        Back to App
      </Link>
    </div>
  );
}

function LoginLink() {
  return (
    <div className="absolute top-4 right-4 z-20">
      <Link
        to="/sign-in"
        search={{ redirect: "/create" }}
        className="text-sm font-medium text-white/70 hover:text-white transition-colors"
      >
        Log in
      </Link>
    </div>
  );
}

function IdeaStep({
  ideaInput,
  onIdeaChange,
  onSubmit,
  starters,
  onSelectRemixGame,
}: {
  ideaInput: string;
  onIdeaChange: (v: string) => void;
  onSubmit: () => void;
  starters: StarterTemplate[];
  onSelectRemixGame: (game: Game) => void;
}) {
  return (
    <motion.div
      key="step-1"
      variants={stepVariants}
      initial="enter"
      animate="center"
      exit="exit"
      transition={stepTransition}
      className="relative flex h-full flex-col items-center justify-center bg-brand-primary px-4 py-12 md:px-6"
    >
      <NoiseOverlay />
      <div className="relative z-10 mx-auto w-full max-w-2xl space-y-10">
        <div className="space-y-4 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-white/70">
            Create. Play. Anytime.
          </p>
          <h1 className="text-4xl md:text-6xl font-heading text-white leading-tight">
            Build your own game in minutes
          </h1>
          <p className="text-center text-xs uppercase tracking-[0.2em] text-white/50">
            Describe a game at any level of detail
          </p>
        </div>

        <IdeaTextarea
          value={ideaInput}
          onChange={onIdeaChange}
          onSubmit={onSubmit}
          starters={starters}
        />

        <FeaturedGamesRow onSelectGame={onSelectRemixGame} />
      </div>
    </motion.div>
  );
}

interface ProgressBarProps {
  step: number;
  totalSteps: number;
}

function ProgressBar({ step, totalSteps }: ProgressBarProps) {
  return (
    <div className="h-1 w-full rounded-full bg-white/20 overflow-hidden">
      <motion.div
        className="h-full rounded-full bg-(--brand-secondary-hex)"
        animate={{ width: `${(step / totalSteps) * 100}%` }}
        transition={{ type: "spring", stiffness: 300, damping: 30 }}
      />
    </div>
  );
}

interface RefinementStepProps {
  step: number;
  totalSteps: number;
  questions: RefinementQuestion[];
  answers: Map<string, string>;
  setAnswer: (key: string, value: string) => void;
  extras: string;
  setExtras: (value: string) => void;
  questionIndex: number;
  setQuestionIndex: (i: number) => void;
  suggestedPrompt: string;
  isLoading: boolean;
  onBack: () => void;
  onLaunch: () => void;
}

function RefinementStep({
  step,
  totalSteps,
  questions,
  answers,
  setAnswer,
  extras,
  setExtras,
  questionIndex,
  setQuestionIndex,
  suggestedPrompt,
  isLoading,
  onBack,
  onLaunch,
}: RefinementStepProps) {
  return (
    <motion.div
      key="step-2"
      variants={stepVariants}
      initial="enter"
      animate="center"
      exit="exit"
      transition={stepTransition}
      className="relative h-full bg-brand-primary"
    >
      <NoiseOverlay showGrid={false} />
      <div className="relative z-10 mx-auto w-full max-w-2xl px-4 py-10 md:px-6 md:py-14 space-y-8">
        <ProgressBar step={step} totalSteps={totalSteps} />

        <div className="space-y-3 text-center">
          <h2 className="text-2xl md:text-4xl font-heading text-white tracking-tight">
            Shape the details
          </h2>
          <p className="text-base text-white/60">A few quick choices to dial in what you want.</p>
        </div>

        {isLoading ? (
          <div className="flex flex-col items-center justify-center gap-4 py-16">
            <Loader2 className="w-8 h-8 text-white/50 animate-spin" />
            <p className="text-sm text-white/50">Generating questions for your game...</p>
          </div>
        ) : (
          <RefinementQuestions
            questions={questions}
            answers={answers}
            setAnswer={setAnswer}
            extras={extras}
            setExtras={setExtras}
            questionIndex={questionIndex}
            setQuestionIndex={setQuestionIndex}
            suggestedPrompt={suggestedPrompt}
            onBack={onBack}
            onLaunch={onLaunch}
          />
        )}
      </div>
    </motion.div>
  );
}
