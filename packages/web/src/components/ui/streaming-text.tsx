import React from "react";

interface StreamingTextProps {
  text: string;
}

export function StreamingText({ text }: StreamingTextProps) {
  const [displayedText, setDisplayedText] = React.useState("");

  React.useEffect(() => {
    // Progress messages stream 2-4 words at a time
    const words = text.split(" ");
    let currentIndex = 0;

    const interval = setInterval(() => {
      if (currentIndex < words.length) {
        // Random number of words between 2-4, but not more than remaining words
        const wordsToTake = Math.min(
          Math.floor(Math.random() * 3) + 2, // Random between 2-4
          words.length - currentIndex, // Don't exceed remaining words
        );
        const nextWords = words.slice(currentIndex, currentIndex + wordsToTake).join(" ");
        setDisplayedText((prev) => (prev ? `${prev} ${nextWords}` : nextWords));
        currentIndex += wordsToTake;
      } else {
        clearInterval(interval);
      }
    }, 100); // 100ms delay between word chunks

    return () => clearInterval(interval);
  }, [text]);

  return <p className="text-sm break-words whitespace-pre-wrap">{displayedText}</p>;
}
