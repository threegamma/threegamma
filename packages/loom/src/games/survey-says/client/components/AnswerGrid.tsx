import { AnswerPanel } from "./AnswerPanel";

interface Answer {
  position: number;
  text: string;
  points: number;
  revealed: boolean;
}

interface AnswerGridProps {
  answers: Answer[];
}

export function AnswerGrid({ answers }: AnswerGridProps) {
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-1">
      {answers.map((answer) => (
        <AnswerPanel
          key={answer.position}
          position={answer.position}
          text={answer.text}
          points={answer.points}
          revealed={answer.revealed}
        />
      ))}
    </div>
  );
}
