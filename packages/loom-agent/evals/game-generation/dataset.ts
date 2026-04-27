export interface TaskMetadata {
  game: string;
  category: string;
  complexity: "low" | "medium" | "high";
  track: "A" | "B";
  hasCanonicalAnalog: boolean;
  /** Concrete testable requirements for faithfulness scoring (future use) */
  referenceRequirements: string[];
}

export interface EvalTask {
  input: string;
  metadata: TaskMetadata;
}

/**
 * Track A: Canonical adaptation — games related to but different from golden examples.
 * The agent can lean on a canonical example for patterns but must adapt mechanics.
 *
 * Track B: Novel generalization — games with no close canonical analog.
 * The agent must synthesize from general framework knowledge.
 */
export function loadDataset(): EvalTask[] {
  return [
    // ── Track A: Canonical Adaptations ──────────────────────────────

    {
      input: "build me a UNO card game",
      metadata: {
        game: "uno",
        category: "card-shedding",
        complexity: "medium",
        track: "A",
        hasCanonicalAnalog: true, //crazy-8s like
        referenceRequirements: [
          "Players are dealt a hand of cards and take turns playing one card at a time",
          "A card can only be played if it matches the top discard by color or number",
          "Special cards exist: Skip, Reverse, Draw Two, Wild, Wild Draw Four",
          "Wild cards can be played on any card and the player chooses the next color",
          "First player to empty their hand wins",
          "Players must draw if they cannot play",
        ],
      },
    },
    {
      input: "make a connect four game",
      metadata: {
        game: "connect-four",
        category: "placement-board",
        complexity: "low",
        track: "A",
        hasCanonicalAnalog: true, //othello like
        referenceRequirements: [
          "Two players alternate dropping discs into a 7-column, 6-row vertical grid",
          "Discs fall to the lowest available row in the chosen column",
          "First player to connect four discs in a row (horizontal, vertical, or diagonal) wins",
          "Game is a draw if the board fills with no winner",
          "Cannot drop a disc into a full column",
        ],
      },
    },
    {
      input: "build a 2048 number sliding puzzle",
      metadata: {
        game: "2048",
        category: "tile-puzzle",
        complexity: "low",
        track: "A",
        hasCanonicalAnalog: true, // candy-crush like
        referenceRequirements: [
          "4x4 grid with numbered tiles that slide in one of four directions",
          "All tiles move as far as possible in the chosen direction",
          "Tiles with the same number merge into one tile with their sum",
          "A new tile (2 or 4) appears in a random empty cell after each move",
          "Game ends when no moves are possible",
          "Score tracks the sum of all merged tiles",
        ],
      },
    },
    {
      input: "can you make me a duck hunt game, like the classic NES game",
      metadata: {
        game: "duck-hunt",
        category: "shooting",
        complexity: "medium",
        track: "A",
        hasCanonicalAnalog: true, //whack-a-mole like
        referenceRequirements: [
          "Ducks appear at random positions on screen and fly across/upward",
          "Player taps or clicks to shoot ducks before they escape off-screen",
          "Each round has a fixed number of ducks the player must try to hit",
          "Player must meet a minimum hit quota per round to advance",
          "Score increases with each successful hit",
          "Game ends when the player fails to meet the quota for a round",
        ],
      },
    },
    {
      input: "make a game like flow free, where you connect all colored dots in a grid",
      metadata: {
        game: "flow-free",
        category: "puzzle",
        complexity: "medium",
        track: "A",
        hasCanonicalAnalog: true, //baker's box/lighthouse keeper like
        referenceRequirements: [
          "Grid contains pairs of colored dots placed at specific cells",
          "Player draws paths connecting each pair of matching-color dots",
          "Paths follow grid lines and cannot cross or overlap each other",
          "Every cell in the grid must be covered by a path",
          "Puzzle is solved when all dot pairs are connected and the board is completely filled",
        ],
      },
    },

    {
      input: "make a jeopardy trivia game",
      metadata: {
        game: "jeopardy",
        category: "trivia",
        complexity: "medium",
        track: "A",
        hasCanonicalAnalog: true, // knowledge-keepers like
        referenceRequirements: [
          "Board of categories with clues at increasing point values (e.g. 200, 400, 600, 800, 1000)",
          "Players select a category and point value to reveal a clue",
          "Correct answers award the point value; incorrect answers deduct it",
          "Daily Doubles allow a player to wager before seeing the clue",
          "Final round where all players wager and answer one final clue simultaneously",
          "Questions are generated dynamically across diverse topics",
        ],
      },
    },
    {
      input: "make chess",
      metadata: {
        game: "chess",
        category: "strategy-board",
        complexity: "high",
        track: "A",
        hasCanonicalAnalog: true, // tactics-arena like
        referenceRequirements: [
          "Two players alternate moving pieces on an 8x8 board",
          "Six piece types with distinct movement: pawn, rook, knight, bishop, queen, king",
          "Capturing occurs by moving to a square occupied by an opponent's piece",
          "Game ends by checkmate (king is in check with no legal escape) or stalemate (no legal moves, not in check)",
          "Special moves: castling, en passant, pawn promotion",
          "A player cannot make a move that leaves their own king in check",
        ],
      },
    },

    // ── Track B: Novel Generalization ───────────────────────────────
    {
      input: "make me scrabble",
      metadata: {
        game: "scrabble",
        category: "word-game",
        complexity: "medium",
        track: "B",
        hasCanonicalAnalog: false,
        referenceRequirements: [
          "Players draw 7 letter tiles from a shared pool",
          "Players take turns placing tiles on the board to form words, crossword-style",
          "All tiles placed in a turn must form a single row or column and connect to existing words",
          "Letter tiles have individual point values; bonus squares on the board multiply letter or word scores",
          "Players can exchange tiles instead of placing a word on their turn",
          "Game ends when the tile bag is empty and a player uses all remaining tiles",
          "Highest total score wins",
        ],
      },
    },

    {
      input: "build a blackjack card game where you play against the dealer",
      metadata: {
        game: "blackjack",
        category: "card-dealer",
        complexity: "low",
        track: "B",
        hasCanonicalAnalog: false,
        referenceRequirements: [
          "Player and dealer each receive cards; player sees one dealer card face-up",
          "Number cards are face value, face cards are 10, aces are 1 or 11",
          "Player can hit (draw) or stand (keep current hand)",
          "Going over 21 is a bust and an automatic loss",
          "Dealer follows fixed rules (hits until 17+)",
          "Closest to 21 without busting wins",
        ],
      },
    },
    {
      input: "make a settlers of catan game. include the full mechanics and trading",
      metadata: {
        game: "settlers-of-catan",
        category: "board-game",
        complexity: "high",
        track: "B",
        hasCanonicalAnalog: false,
        referenceRequirements: [
          "Hexagonal board with terrain tiles producing five resource types: brick, lumber, ore, grain, wool",
          "Players place settlements at hex intersections and roads along hex edges",
          "Dice roll each turn determines which hexes produce resources for players with adjacent settlements",
          "Players spend resource combinations to build settlements, cities, and roads",
          "Players can trade resources with each other or through maritime ports",
          "The robber activates on a 7 and blocks production on a hex while stealing from an adjacent player",
          "Development cards provide special abilities like knights and victory points",
          "First player to reach 10 victory points wins",
        ],
      },
    },
    {
      input:
        "build a blind auction game where players secretly bid on items and highest bidder wins each round",
      metadata: {
        game: "blind-auction",
        category: "economic-bidding",
        complexity: "high",
        track: "B",
        hasCanonicalAnalog: false,
        referenceRequirements: [
          "Multiple items are auctioned over several rounds",
          "Each item has a hidden true value revealed after bidding",
          "All players submit bids simultaneously (blind bidding)",
          "Highest bidder wins the item and pays their bid amount",
          "Players have a limited budget across all rounds",
          "Winner is the player with the highest total value of won items",
        ],
      },
    },
    {
      input: "build a minesweeper game",
      metadata: {
        game: "minesweeper",
        category: "deduction-puzzle",
        complexity: "medium",
        track: "B",
        hasCanonicalAnalog: false,
        referenceRequirements: [
          "Grid of hidden cells, some containing mines",
          "Clicking a cell reveals it: a number shows how many adjacent cells contain mines",
          "Clicking a cell with zero adjacent mines auto-reveals all connected empty cells",
          "Player can flag cells they suspect contain mines",
          "Revealing a mine ends the game in a loss",
          "Game is won when all non-mine cells are revealed",
        ],
      },
    },
    {
      input:
        "make a tamagotchi-style virtual pet game. I check in daily to feed, play with, and care for my pet",
      metadata: {
        game: "tamagotchi",
        category: "virtual-pet",
        complexity: "medium",
        track: "B",
        hasCanonicalAnalog: false,
        referenceRequirements: [
          "Player has a virtual pet with stats like hunger, happiness, and energy",
          "Player performs daily care actions: feed, play, clean, rest",
          "Pet stats decay over time based on how long since the player last visited",
          "Pet evolves or changes appearance based on cumulative care quality",
          "Player progress and pet state persist between sessions",
          "Neglecting the pet for too long has visible consequences on its mood and appearance",
        ],
      },
    },
    {
      input: "make me a game that works exactly like NYT Strands",
      metadata: {
        game: "strands",
        category: "word-game",
        complexity: "medium",
        track: "B",
        hasCanonicalAnalog: false,
        referenceRequirements: [
          "Grid of letters presented to the player with a theme clue",
          "Player finds theme-related words by selecting adjacent letters including diagonals",
          "Each letter in the grid belongs to exactly one word",
          "One special spangram word spans the board connecting two opposite sides",
          "Finding non-theme valid words earns hints that reveal letters",
          "Puzzle is solved when all theme words and the spangram are found",
        ],
      },
    },
  ];
}
