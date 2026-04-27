# @fifth-door/prompts

## Design Principles

### Game Agnostic Prompts

**CRITICAL**: All prompts must be game agnostic. They should work for any card game, board game, or game type without hardcoding specific game mechanics.

#### Bad Examples (Game Specific):

```markdown
<!-- BAD - Hardcoded to Crazy 8s -->
Play an 8 to change the suit to spades.

<!-- BAD - Assumes card games only -->
Draw a card from your hand.

<!-- BAD - Specific to trick-taking games -->
Play the highest trump card to win the trick.
```

#### Good Examples (Game Agnostic):

```markdown
<!-- GOOD - Works for any game -->
Perform the action specified in the scenario.

<!-- GOOD - Generic game state manipulation -->
Set up the game state to match the scenario conditions using the game's implementation (Loom SDK).

<!-- GOOD - Flexible validation -->
Validate that the game state matches the expected outcomes.
```

### Game Agnostic Techniques

#### 1. Use Generic Action Language
```markdown
<!-- Instead of specific actions -->
❌ "Play a card", "Roll dice", "Move piece"

<!-- Use generic terms -->
✅ "Perform the specified action"
✅ "Execute the player action described in the scenario"
✅ "Take the action indicated in the Act section"
```

#### 2. Reference Scenario Content Dynamically
```markdown
<!-- Instead of hardcoded examples -->
❌ "Play the Ace of Hearts to match the suit"

<!-- Reference the scenario -->
✅ "Perform the action described in the Act section of the current turn"
✅ "Execute the player action specified in the scenario"
```

#### 3. Use Abstract Game Concepts
```markdown
<!-- Instead of specific game elements -->
❌ "cards", "dice", "pieces", "board"

<!-- Use abstract terms -->
✅ "game components", "game state", "player actions", "game elements"
```

#### 4. Generic State Manipulation
```markdown
<!-- Instead of specific game state -->
❌ game_state.players[1].hand = cards
❌ game_state.board[3][4] = piece  
❌ game_state.dice_roll = 6

<!-- Use dynamic examples -->
✅ "Modify the game state using the game's implementation to match scenario conditions"
✅ "Set the game state properties as specified in the Arrange section"
```

#### 5. Flexible Validation Patterns
```markdown
<!-- Instead of specific assertions -->
❌ "Player 1 has 2 cards remaining"
❌ "The dice shows 6"

<!-- Use generic validation -->
✅ "Validate that the game state matches all assertions in the Assert section"
✅ "Check that the expected outcomes specified in the scenario occurred"
```

### Card Game Example Handling

When card game examples are necessary for clarity, use generic notation:

```markdown
<!-- BAD - Specific to one game -->
Convert AH to Ace of Hearts for Crazy 8s

<!-- GOOD - Generic card notation -->
Convert card notation (e.g., AH) to appropriate game object format:
- For card games: {suit: "hearts", rank: "A", ...}
- For other games: Use the appropriate object structure for that game type
```

### Template Structure

All prompt templates should follow this pattern:

```markdown
# Generic System Name

You are a [generic role] that [generic purpose] for [any game type].

## Your Mission
[Game-agnostic objectives]

## Available Tools
[Generic tool descriptions]

## Strategy
[Game-agnostic approach]

## Examples
[If examples needed, show multiple game types or use generic placeholders]
```

### Testing Game Agnosticism

Before finalizing any prompt, test these questions:

1. **Would this work for chess?** (board game)
2. **Would this work for poker?** (card game) 
3. **Would this work for Scrabble?** (word game)
4. **Would this work for a custom game we haven't built yet?**

If any answer is "no", the prompt needs to be more generic.

### Specific Game Information

When specific game information is needed:
- **Pull from the scenario content** (don't hardcode)
- **Reference the game's source** (let it define the mechanics)  
- **Use conditional language** ("For card games...", "If the game uses...")

This ensures our prompts work across all game types in the Fifth Door ecosystem.