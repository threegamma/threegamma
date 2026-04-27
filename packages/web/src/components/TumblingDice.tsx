import { useEffect, useState } from "react";

import { Icon } from "@/components/ui/icon";

interface DiceConfig {
  id: number;
  startX: number;
  delay: number;
  duration: number;
  rotation: number;
}

export function TumblingDice() {
  const [dice, setDice] = useState<DiceConfig[]>([]);

  useEffect(() => {
    const diceConfigs: DiceConfig[] = Array.from({ length: 200 }, (_, i) => ({
      id: i,
      startX: 5 + Math.random() * 90,
      delay: i * 0.025,
      duration: 1.2 + Math.random() * 0.8,
      rotation: 360 + Math.random() * 1080,
    }));
    setDice(diceConfigs);
  }, []);

  return (
    <div className="fixed inset-0 z-50 overflow-hidden pointer-events-none">
      {dice.map((d) => (
        <div
          key={d.id}
          className="absolute animate-dice-fall"
          style={
            {
              left: `${d.startX}%`,
              top: "-60px",
              animationDelay: `${d.delay}s`,
              animationDuration: `${d.duration}s`,
              "--rotation": `${d.rotation}deg`,
            } as React.CSSProperties
          }
        >
          <div
            className="animate-dice-spin"
            style={{
              animationDelay: `${d.delay}s`,
              animationDuration: `${d.duration}s`,
            }}
          >
            <Icon icon="dice" className="w-8 h-8 md:w-10 md:h-10" />
          </div>
        </div>
      ))}
    </div>
  );
}
