import type { RefinementQuestion } from "@fifth-door/schemas";
import { motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { OptionQuestion } from "./OptionQuestion";

interface RefinementQuestionsProps {
  questions: RefinementQuestion[];
  answers: Map<string, string>;
  setAnswer: (key: string, value: string) => void;
  extras: string;
  setExtras: (value: string) => void;
  questionIndex: number;
  setQuestionIndex: (i: number) => void;
  suggestedPrompt: string;
  onBack: () => void;
  onLaunch: () => void;
}

export function RefinementQuestions({
  questions,
  answers,
  setAnswer,
  extras,
  setExtras,
  questionIndex,
  setQuestionIndex,
  suggestedPrompt,
  onBack,
  onLaunch,
}: RefinementQuestionsProps) {
  const totalQ = questions.length + 1;
  const isOnExtras = questionIndex >= questions.length;

  const getAnswerLabel = (q: RefinementQuestion): string => {
    const val = answers.get(q.key) || "";
    const match = q.options.find((o) => o.value === val);
    return match ? match.label : val;
  };

  const handleAnswer = (value: string) => {
    const q = questions[questionIndex];
    if (!q) return;
    setAnswer(q.key, value);
    const isPredefined = q.options.some((o) => o.value === value);
    if (isPredefined) {
      setTimeout(() => setQuestionIndex(questionIndex + 1), 200);
    }
  };

  const handleContinueCustom = (value: string) => {
    const q = questions[questionIndex];
    if (!q || !value.trim()) return;
    setAnswer(q.key, value);
    if (q.options.some((o) => o.value === value)) return;
    setTimeout(() => setQuestionIndex(questionIndex + 1), 200);
  };

  return (
    <div className="space-y-6">
      {questions.slice(0, questionIndex).map((q, i) => (
        <div key={q.key} className="rounded-lg border border-white/15 bg-white/5 p-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex gap-2 text-sm">
              <span className="font-semibold text-white/50">{i + 1}.</span>
              <span className="text-white/50">{q.question}</span>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setQuestionIndex(i)}
              className="h-auto min-h-0 shrink-0 px-2 py-0 text-xs font-normal text-white/30 shadow-none transition-colors hover:bg-white/5 hover:text-white/60 focus-visible:ring-white/40"
            >
              Edit
            </Button>
          </div>
          <div className="pl-5 mt-1">
            <span className="text-sm font-medium text-(--brand-secondary-hex)">
              {getAnswerLabel(q)}
            </span>
          </div>
        </div>
      ))}

      {!isOnExtras ? (
        <motion.div
          key={questions[questionIndex].key}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.15 }}
          className="rounded-lg border border-white/15 bg-white/5 overflow-hidden"
        >
          <OptionQuestion
            number={questionIndex + 1}
            label={questions[questionIndex].question}
            options={questions[questionIndex].options}
            value={answers.get(questions[questionIndex].key) || ""}
            onChange={handleAnswer}
            onContinueCustom={handleContinueCustom}
          />
        </motion.div>
      ) : (
        <motion.div
          key="extras"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.15 }}
          className="rounded-lg border border-white/15 bg-white/5 p-3 space-y-2"
        >
          <div className="flex gap-2 text-sm">
            <span className="font-semibold text-white">{totalQ}.</span>
            <span className="text-white">Anything else we should know?</span>
          </div>
          <div className="pl-5">
            <Textarea
              value={extras}
              onChange={(event) => setExtras(event.target.value)}
              placeholder="Optional: special rules, mechanics, or vibes you want"
              className="min-h-16 resize-none rounded-lg border-white/15 bg-white/5 text-sm text-white placeholder:text-white/30 focus-visible:border-white/40"
              autoFocus
            />
          </div>
        </motion.div>
      )}

      <div className="flex items-center justify-between pt-2">
        <Button
          type="button"
          variant="ghost"
          onClick={onBack}
          className="gap-2 text-white/60 hover:text-white hover:bg-white/10"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </Button>
        {isOnExtras ? (
          <Button
            type="button"
            variant="ghost"
            onClick={onLaunch}
            disabled={suggestedPrompt.trim().length === 0}
            className="inline-flex h-auto min-h-0 items-center gap-2 rounded-full bg-(--brand-secondary-hex) px-6 py-3 text-sm font-semibold text-brand-primary shadow-md transition-all hover:bg-(--brand-secondary-hex) hover:shadow-lg hover:brightness-110 hover:text-brand-primary active:scale-[0.97] disabled:opacity-40 focus-visible:ring-white/40"
          >
            <Sparkles className="w-4 h-4" />
            Create this game
          </Button>
        ) : (
          <Button
            type="button"
            variant="ghost"
            onClick={() => setQuestionIndex(questions.length)}
            className="gap-2 text-white/60 hover:text-white hover:bg-white/10"
          >
            Skip
            <ArrowRight className="w-4 h-4" />
          </Button>
        )}
      </div>
    </div>
  );
}
