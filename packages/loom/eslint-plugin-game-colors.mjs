/**
 * ESLint plugin to enforce semantic color tokens in game code.
 * Flags raw Tailwind colors (e.g., text-zinc-600, bg-red-500) that should be
 * semantic tokens (e.g., text-game-text-muted, bg-game-error).
 */

const TAILWIND_COLORS = [
  "red",
  "orange",
  "amber",
  "yellow",
  "lime",
  "green",
  "emerald",
  "teal",
  "cyan",
  "sky",
  "blue",
  "indigo",
  "violet",
  "purple",
  "fuchsia",
  "pink",
  "rose",
  "slate",
  "gray",
  "zinc",
  "neutral",
  "stone",
  "black",
  "white",
];

const COLOR_PREFIXES = [
  "bg",
  "text",
  "border",
  "ring",
  "outline",
  "shadow",
  "divide",
  "from",
  "via",
  "to",
  "fill",
  "stroke",
  "decoration",
  "accent",
  "caret",
];

const RAW_COLOR_PATTERN = new RegExp(
  `\\b(${COLOR_PREFIXES.join("|")})-(${TAILWIND_COLORS.join("|")})(-\\d{1,3})?\\b`,
  "g",
);

function checkStringForRawColors(node, value, context) {
  RAW_COLOR_PATTERN.lastIndex = 0;
  for (
    let match = RAW_COLOR_PATTERN.exec(value);
    match !== null;
    match = RAW_COLOR_PATTERN.exec(value)
  ) {
    context.report({
      node,
      message: `Use a semantic game-* color token instead of raw Tailwind color '${match[0]}'. See the game-* tokens defined in styles.css.`,
    });
  }
}

function checkExpression(node, expr, context) {
  if (!expr) return;

  if (expr.type === "Literal" && typeof expr.value === "string") {
    checkStringForRawColors(node, expr.value, context);
  } else if (expr.type === "TemplateLiteral") {
    for (const quasi of expr.quasis) {
      checkStringForRawColors(node, quasi.value.raw, context);
    }
  } else if (expr.type === "ConditionalExpression") {
    checkExpression(node, expr.consequent, context);
    checkExpression(node, expr.alternate, context);
  } else if (expr.type === "CallExpression") {
    for (const arg of expr.arguments) {
      checkExpression(node, arg, context);
    }
  } else if (expr.type === "LogicalExpression") {
    checkExpression(node, expr.left, context);
    checkExpression(node, expr.right, context);
  } else if (expr.type === "BinaryExpression" && expr.operator === "+") {
    checkExpression(node, expr.left, context);
    checkExpression(node, expr.right, context);
  }
}

export default {
  rules: {
    "no-raw-colors": {
      meta: {
        type: "problem",
        docs: {
          description: "Disallow raw Tailwind color classes in favor of semantic game tokens",
        },
        schema: [],
      },
      create(context) {
        return {
          JSXAttribute(node) {
            if (node.name.name !== "className") return;

            const value = node.value;
            if (!value) return;

            if (value.type === "Literal" && typeof value.value === "string") {
              checkStringForRawColors(node, value.value, context);
            } else if (value.type === "JSXExpressionContainer") {
              checkExpression(node, value.expression, context);
            }
          },
        };
      },
    },
  },
};
