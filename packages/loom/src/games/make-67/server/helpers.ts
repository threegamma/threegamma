import type { Operator } from "../state";

/**
 * Evaluate expression top-to-bottom (no operator precedence)
 * Returns null if division would result in non-integer or divide by zero
 */
export function evaluate(numbers: number[], operators: Operator[]): number | null {
  if (numbers.length === 0) return null;
  if (operators.length !== numbers.length - 1) return null;

  let result = numbers[0];

  for (let i = 0; i < operators.length; i++) {
    const op = operators[i];
    const num = numbers[i + 1];

    switch (op) {
      case "+":
        result = result + num;
        break;
      case "-":
        result = result - num;
        break;
      case "×":
        result = result * num;
        break;
      case "÷":
        if (num === 0) return null;
        result = result / num;
        break;
    }
  }

  return result;
}
