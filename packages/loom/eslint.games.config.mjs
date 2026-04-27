import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";
import gameColors from "./eslint-plugin-game-colors.mjs";

export default tseslint.config({
  files: ["**/*.ts", "**/*.tsx"],
  ignores: ["client/styles.css", "dist/**", "node_modules/**"],
  extends: [tseslint.configs.recommended, reactHooks.configs["recommended-latest"]],
  plugins: {
    "game-colors": gameColors,
  },
  languageOptions: {
    parserOptions: {
      projectService: true,
    },
  },
  rules: {
    "game-colors/no-raw-colors": "error",
    "no-restricted-imports": [
      "error",
      {
        patterns: [
          {
            group: ["*.css"],
            message:
              "CSS files are compiled separately and loaded by the game shell. Do not import them in TypeScript/React code.",
          },
        ],
      },
    ],
    // Type-aware rules
    "@typescript-eslint/no-floating-promises": "error",

    // Relaxed rules — agent-generated code doesn't need these
    "@typescript-eslint/no-explicit-any": "off",
    "@typescript-eslint/no-unused-vars": "off",

    // Custom rules
    "no-restricted-syntax": [
      "error",
      {
        selector: "TSAsExpression[typeAnnotation.type='TSUnknownKeyword']",
        message:
          "Do not use `as unknown` casts. Use generic type parameters instead (e.g. `useGameState<MyClientState>()`).",
      },
      {
        selector:
          "ObjectExpression:has(> Property[key.name='label']) > Property[key.name='data'] > ObjectExpression ArrayExpression[elements.length=0]",
        message:
          "Action data contains an empty array — bots cannot fill this. Use `input` constraints instead (e.g. input: { path: { type: 'select', options: [...], min: 3 } }).",
      },
      {
        selector:
          "ObjectExpression:has(> Property[key.name='label']) > Property[key.name='data'] > ObjectExpression > Property > Literal[value='']",
        message:
          "Action data contains an empty string — bots cannot fill this. Use `input` constraints instead (e.g. input: { value: { type: 'text' } }).",
      },
      {
        selector:
          "ObjectExpression:has(> Property[key.name='label']) > Property[key.name='data'] > ObjectExpression > Property > Literal[value=null]",
        message:
          "Action data contains null — bots cannot fill this. Use `input` constraints instead.",
      },
      {
        selector:
          "TSTypeReference[typeName.name='Phase'] > TSTypeParameterInstantiation[params.length=1]",
        message:
          "Phase requires an action type parameter: Phase<MyState, MyAction>. Define a union type for your actions and pass it as the second parameter.",
      },
    ],
  },
});
