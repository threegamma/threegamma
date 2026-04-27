import { shuffle } from "../../../sdk";
import type { OrangeCard, WhiteCard, YCAHReactState } from "../state";

export const ORANGE_CARDS: Omit<OrangeCard, "id">[] = [
  { text: "What killed my startup? _____", pickCount: 1 },
  { text: "Our pivot strategy: from _____ to _____.", pickCount: 2 },
  { text: "YC partners were impressed by _____", pickCount: 1 },
  { text: "The real reason we got rejected from YC: _____", pickCount: 1 },
  { text: "What's in our Series A pitch deck? _____", pickCount: 1 },
  { text: "_____ is just _____ for _____.", pickCount: 3 },
  { text: "Our unfair advantage? _____", pickCount: 1 },
  { text: "What did we spend our seed funding on? _____", pickCount: 1 },
  { text: "The secret to product-market fit: _____", pickCount: 1 },
  { text: "What's disrupting the _____ industry?", pickCount: 1 },
  { text: "Our 10x engineer is obsessed with _____", pickCount: 1 },
  { text: "What caused our technical debt? _____", pickCount: 1 },
  { text: "Demo Day disaster: _____", pickCount: 1 },
  { text: "What's our moat? _____", pickCount: 1 },
  { text: "The real MVP: _____", pickCount: 1 },
  { text: "What's in our tech stack? _____", pickCount: 1 },
  { text: "Why did our co-founder leave? _____", pickCount: 1 },
  { text: "What keeps founders up at night? _____", pickCount: 1 },
  { text: "Our growth hack: _____", pickCount: 1 },
  { text: "What did we learn at Startup School? _____", pickCount: 1 },
];

export const WHITE_CARDS: string[] = [
  "Burning through runway at 2x speed",
  "A pivot to NFTs",
  "Founder depression",
  "Overengineering the MVP",
  "Technical debt from hell",
  "A toxic co-founder relationship",
  "Premature scaling",
  "Ignoring customer feedback",
  "Building features nobody wants",
  "Running out of money",
  "A failed Series A",
  "Incompatible co-founder equity splits",
  "Regulatory compliance nightmares",
  "Getting ghosted by investors",
  "A catastrophic data breach",
  "Hiring too fast",
  "The Dunning-Kruger effect",
  "Imposter syndrome",
  "A pivot to Web3",
  "Microservices for a todo app",
  "Blockchain for no reason",
  "AI-powered everything",
  "Growth hacking on Reddit",
  "Paying for fake users",
  "A viral TikTok by accident",
  "Aggressive cold emails",
  "Guerrilla marketing tactics",
  "Spamming Hacker News",
  "Buying upvotes",
  "Influencer partnerships gone wrong",
  "Paul Graham's essays",
  "The Lean Startup methodology",
  "Zero to One by Peter Thiel",
  "Crossing the Chasm",
  "The Mom Test",
  "Blitzscaling irresponsibly",
  "The Innovator's Dilemma",
  "Crushing It by Gary Vee",
  "The 4-Hour Work Week delusion",
  "The Hard Thing About Hard Things",
  "A 10x engineer who can't communicate",
  "Ninja rockstar code wizards",
  "Full-stack developers who are actually good",
  "An engineering team in a different timezone",
  "Offshore developers who ghost you",
  "A CTO who can't code",
  "Engineers who only want to use Rust",
  "The one person who understands the codebase",
  "Kubernetes for a static website",
  "Docker containers within Docker containers",
  "Microservices architecture for 3 users",
  "MongoDB for everything",
  "PostgreSQL with 47 indexes",
  "A homegrown framework nobody understands",
  "Technical debt from 2015",
  "Legacy code with no documentation",
  "Spaghetti code",
  "Copy-pasted Stack Overflow solutions",
  "Regex that nobody can read",
  "A single 10,000-line file",
  "Venture capital money",
  "Angel investor FOMO",
  "A SAFE note with no cap",
  "Dilution to 2% equity",
  "A down round",
  "Bridge financing desperation",
  "Convertible notes that never convert",
  "A term sheet with terrible terms",
  "Investor updates nobody reads",
  "Board meetings that accomplish nothing",
  "Pitch deck with 87 slides",
  "Financial projections pulled from thin air",
  "A hockey stick graph",
  "Vanity metrics",
  "Monthly active users (who never come back)",
  "Gross margin expansion lies",
  "Unit economics that don't work",
  "Negative contribution margin",
  "A burn rate of $500K/month",
  "Six months of runway",
  "Ramen profitability",
  "Default dead",
  "An acqui-hire for $2M",
  "Getting ghosted after Demo Day",
  "Sam Altman's Twitter feed",
  "Paul Graham's blog posts",
  "Hacker News arguments",
  "TechCrunch puff pieces",
  "Product Hunt launch day",
  "A viral tweet that crashes your servers",
  "Reddit's hug of death",
  "Getting roasted on Twitter",
  "Subtweets from competitors",
  "LinkedIn thought leadership",
  "Medium posts about hustle culture",
  "Startup podcasts nobody listens to",
  "Founder therapy",
  "Meditation apps for anxiety",
  "Microdosing for creativity",
  "Adderall-fueled coding sessions",
];

export function createOrangeDeck(): OrangeCard[] {
  return ORANGE_CARDS.map((card, i) => ({ ...card, id: `orange-${i}` }));
}

export function createWhiteDeck(): WhiteCard[] {
  return WHITE_CARDS.map((text, i) => ({ id: `white-${i}`, text }));
}

/** Draw cards into the player's hand, reshuffling discards into the deck if empty. */
export function drawWhiteCards(state: YCAHReactState, playerId: number, count: number) {
  const hand = state.hands.get(playerId)!;
  for (let i = 0; i < count; i++) {
    if (state.whiteDeck.length === 0 && state.discardedWhite.length > 0) {
      state.whiteDeck = shuffle([...state.discardedWhite]);
      state.discardedWhite = [];
    }
    const card = state.whiteDeck.pop();
    if (card) hand.push(card);
  }
}

/** Top up the player's hand to 10 cards. */
export function refillHand(state: YCAHReactState, playerId: number) {
  const hand = state.hands.get(playerId)!;
  const needed = 10 - hand.length;
  if (needed > 0) drawWhiteCards(state, playerId, needed);
}

/** Rotate the czar role round-robin through the player list. */
export function getNextCzar(state: YCAHReactState): number {
  const ids = state.players.map((p) => p.id);
  const idx = ids.indexOf(state.currentCzarId);
  return ids[idx === -1 ? 0 : (idx + 1) % ids.length];
}

/** Return the player ID who reached winningScore, or null. */
export function checkWinner(state: YCAHReactState): number | null {
  for (const [playerId, orangeCards] of state.wonOrangeCards.entries()) {
    if (orangeCards.length >= state.winningScore) return playerId;
  }
  return null;
}
