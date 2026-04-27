# Tic-Tac-Toe

A classic 2-player strategy game on a 3x3 grid.

## Players

2 players

- Player 1: X
- Player 2: O

## Components

- 3x3 grid board
- X and O marks

## Setup

1. Empty 3x3 grid
2. Player 1 (X) goes first

## Objective

Get three of your marks in a row (horizontal, vertical, or diagonal).

## Turn Structure

On your turn:

1. Tap any empty cell
2. Your mark (X or O) appears in that cell
3. Your turn ends

## Winning Conditions

Win by placing three marks in a line:

- **Horizontal** - Any row (top, middle, bottom)
- **Vertical** - Any column (left, center, right)
- **Diagonal** - Corner to corner

## Draw

If all 9 cells are filled with no winner, the game is a draw.

## Example Game

```
Turn 1: X plays center
   |   |
---+---+---
   | X |
---+---+---
   |   |

Turn 2: O plays corner
 O |   |
---+---+---
   | X |
---+---+---
   |   |

Turn 3: X plays corner
 O |   | X
---+---+---
   | X |
---+---+---
   |   |

Turn 4: O blocks
 O |   | X
---+---+---
   | X |
---+---+---
 O |   |

Turn 5: X wins with diagonal
 O |   | X
---+---+---
   | X |
---+---+---
 O |   | X
```
