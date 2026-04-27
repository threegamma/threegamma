# Basic Turn Flow

Number of players: 2

<turn>

## Arrange

- The grid has 3 face-up shell cards (2 Blue Shells, 1 Red Shell, 2 Green Shells) and 6 face-down shell cards
- Player 1 has 0 shell cards
- Player 2 has 1 shell card
- It is Player 1's turn

## Act

Player 1 collects all blue shell cards from the grid and completes their turn

## Assert

- Player 1 has 1 shell card (2 Blue Shells)
- The grid has 9 face-down shell cards
- It is Player 2's turn

</turn>

# Bust Mechanics

Number of players: 2

<turn>

## Arrange

- The grid has 3 face-up shell cards (3 Red Shells, 2 Blue Shells, 1 Green Shell) and 6 face-down shell cards
- Player 1 has 0 shell cards
- Player 1's net capacity is 5
- It is Player 1's turn

## Act

Player 1 flips face-down cards until they reveal more than 5 shells total (causing a bust) and completes their turn

## Assert

- Player 1 has 0 shell cards
- Player 1's net capacity is 6
- The grid has 9 face-down shell cards
- It is Player 2's turn

</turn>

# Goal Completion

Number of players: 2

<turn>

## Arrange

- Player 1 has 3 shell cards (2 Red Shells, 1 Red Shell, 1 Yellow Shell)
- Player 2 has 1 shell card (3 Green Shells)
- Goal ID 1 (requires 2 Red, 1 Yellow) is available in the goal row
- Player 1 has 0 completed goals
- It is Player 1's turn

## Act

Player 1 claims goal ID 1 using 2 Red Shells and 1 Yellow Shell

## Assert

- Player 1 has 1 shell card (1 Red Shell)
- Player 1 has 1 completed goal

</turn>

# Wild Shell Used for Goal

Number of players: 2

<turn>

## Arrange

- Player 1 has 2 shell cards (3 Red Shells, 1 Wild Shell)
- Goal ID 16 (requires 3 Red, 1 White) is available
- Player 1 has 0 completed goals
- It is Player 1's turn

## Act

Player 1 claims goal ID 16 using 3 Red Shells and 1 Wild Shell (as white) and completes their turn

## Assert

- Player 1 has 0 shell cards
- Player 1 has 1 completed goal
- The goal row has 5 face-up goals
- It is Player 2's turn

</turn>

# Final Scoring

Number of players: 2

<turn>

## Arrange

- The shell deck is empty
- Player 1 has 2 completed goals (Goal ID 1 and Goal ID 4, worth 3 and 4 points) and shell cards with 4 shells total
- Player 2 has 3 completed goals (Goal ID 11, Goal ID 12, and Goal ID 21, worth 5, 6, and 7 points) and 0 shells
- The grid has 1 face-up shell card (1 Red Shell) and 8 face-down shell cards
- It is Player 2's turn (last player to take a turn)

## Act

Player 2 collects the red shell card from the grid and completes their turn

## Assert

- The game has ended
- Player 1's final score is 9 points (7 for goals + 2 for leftover shells)
- Player 2's final score is 18 points
- Player 2 is the winner

</turn>

# Tied Score Resolution

Number of players: 2

<turn>

## Arrange

- The shell deck is empty
- Player 1 has 2 completed goals worth 7 total points (Goal ID 1 and Goal ID 4)
- Player 1 has 7 total shells (3 Red Shells, 2 Yellow Shells, 2 Blue Shells)
- Player 2 has 2 completed goals worth 8 total points (Goal ID 5 and Goal ID 8)
- Player 2 has 2 total shells (2 Red Shells)
- The grid has 1 face-up shell card (2 Green Shells) and 8 face-down shell cards
- It is Player 2's turn (last player to take a turn)

## Act

Player 2 collects the green shell card from the grid and completes their turn

## Assert

- The game has ended
- Player 1's final score is 10 points (7 for goals + 3 points for 7 leftover shells)
- Player 2's final score is 10 points (8 for goals + 2 points for 4 leftover shells)
- Player 1 is the winner (has more shells)

</turn>

# Multiple Goal Completion

Number of players: 2

<turn>

## Arrange

- Player 1 has 5 shell cards (2 Red Shells, 1 Red Shell, 1 Yellow Shell, 2 Yellow Shells, 1 Green Shell)
- Goal ID 1 (requires 2 Red, 1 Yellow) and Goal ID 2 (requires 2 Yellow, 1 Green) are available
- Player 1 has 0 completed goals
- It is Player 1's turn

## Act

Player 1 claims goal ID 1 (using 2 Red Shells and 1 Yellow Shell) and goal ID 2 (using 2 Yellow Shells and 1 Green Shell) and completes their turn

## Assert

- Player 1 has 1 shell card (1 Red Shell)
- Player 1 has 2 completed goals
- The goal row has 5 face-up goals
- It is Player 2's turn

</turn>

# Net Capacity Limit

Number of players: 2

<turn>

## Arrange

- The grid has 4 face-up shell cards (1 Red Shell, 2 Yellow Shells, 1 Green Shell, 1 Blue Shell) and 5 face-down shell cards
- Player 1 has 0 shell cards
- Player 1's net capacity is 5
- It is Player 1's turn

## Act

Player 1 collects the red shell card from the grid and completes their turn

## Assert

- Player 1 has 1 shell card (1 Red Shell)
- Player 1's net capacity is still 5
- The grid has 9 face-down shell cards
- It is Player 2's turn

</turn>
