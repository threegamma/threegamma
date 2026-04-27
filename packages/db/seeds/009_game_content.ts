import type { Kysely } from "kysely";

export async function seed(db: Kysely<any>): Promise<void> {
  // ============================================================================
  // YCombinator Against Humanity - card_deck schema
  // ============================================================================

  const ycahCards = {
    cards: [
      // Orange Cards (prompts)
      { id: "O1", type: "prompt", properties: { text: "What killed my startup? _____", pick: 1 } },
      {
        id: "O2",
        type: "prompt",
        properties: { text: "Our pivot strategy: from _____ to _____.", pick: 2 },
      },
      {
        id: "O3",
        type: "prompt",
        properties: { text: "YC partners were impressed by _____", pick: 1 },
      },
      {
        id: "O4",
        type: "prompt",
        properties: { text: "The real reason we got rejected from YC: _____", pick: 1 },
      },
      {
        id: "O5",
        type: "prompt",
        properties: { text: "What's in our Series A pitch deck? _____", pick: 1 },
      },
      { id: "O6", type: "prompt", properties: { text: "_____ is just _____ for _____.", pick: 3 } },
      { id: "O7", type: "prompt", properties: { text: "Our unfair advantage? _____", pick: 1 } },
      {
        id: "O8",
        type: "prompt",
        properties: { text: "What did we spend our seed funding on? _____", pick: 1 },
      },
      {
        id: "O9",
        type: "prompt",
        properties: { text: "The secret to product-market fit: _____", pick: 1 },
      },
      {
        id: "O10",
        type: "prompt",
        properties: { text: "What's disrupting the _____ industry? _____", pick: 1 },
      },
      {
        id: "O11",
        type: "prompt",
        properties: { text: "Our 10x engineer is obsessed with _____", pick: 1 },
      },
      {
        id: "O12",
        type: "prompt",
        properties: { text: "What caused our technical debt? _____", pick: 1 },
      },
      { id: "O13", type: "prompt", properties: { text: "Demo Day disaster: _____", pick: 1 } },
      { id: "O14", type: "prompt", properties: { text: "What's our moat? _____", pick: 1 } },
      { id: "O15", type: "prompt", properties: { text: "The real MVP: _____", pick: 1 } },
      {
        id: "O16",
        type: "prompt",
        properties: { text: "What's in our tech stack? _____", pick: 1 },
      },
      {
        id: "O17",
        type: "prompt",
        properties: { text: "Why did our co-founder leave? _____", pick: 1 },
      },
      {
        id: "O18",
        type: "prompt",
        properties: { text: "What keeps founders up at night? _____", pick: 1 },
      },
      { id: "O19", type: "prompt", properties: { text: "Our growth hack: _____", pick: 1 } },
      {
        id: "O20",
        type: "prompt",
        properties: { text: "What did we learn at Startup School? _____", pick: 1 },
      },
      {
        id: "O21",
        type: "prompt",
        properties: { text: "The next unicorn will be built on _____", pick: 1 },
      },
      { id: "O22", type: "prompt", properties: { text: "What's our burn rate? _____", pick: 1 } },
      { id: "O23", type: "prompt", properties: { text: "_____ but for _____.", pick: 2 } },
      {
        id: "O24",
        type: "prompt",
        properties: { text: "What did Paul Graham tweet about? _____", pick: 1 },
      },
      {
        id: "O25",
        type: "prompt",
        properties: { text: "Our company culture is defined by _____", pick: 1 },
      },
      {
        id: "O26",
        type: "prompt",
        properties: { text: "What's in the YC batch group chat? _____", pick: 1 },
      },
      {
        id: "O27",
        type: "prompt",
        properties: { text: "Why did we get downvoted on Hacker News? _____", pick: 1 },
      },
      {
        id: "O28",
        type: "prompt",
        properties: { text: "What's our go-to-market strategy? _____", pick: 1 },
      },
      {
        id: "O29",
        type: "prompt",
        properties: { text: "The worst advice from our investors: _____", pick: 1 },
      },
      {
        id: "O30",
        type: "prompt",
        properties: { text: "What's killing productivity? _____", pick: 1 },
      },
      {
        id: "O31",
        type: "prompt",
        properties: { text: "Our competitive advantage over Google: _____", pick: 1 },
      },
      {
        id: "O32",
        type: "prompt",
        properties: { text: "What did we promise in our YC application? _____", pick: 1 },
      },
      {
        id: "O33",
        type: "prompt",
        properties: { text: "The real reason for our hockey stick growth: _____", pick: 1 },
      },
      {
        id: "O34",
        type: "prompt",
        properties: { text: "What's our exit strategy? _____", pick: 1 },
      },
      {
        id: "O35",
        type: "prompt",
        properties: { text: "Why are we default alive? _____", pick: 1 },
      },
      {
        id: "O36",
        type: "prompt",
        properties: { text: "What's in the founder house? _____", pick: 1 },
      },
      {
        id: "O37",
        type: "prompt",
        properties: { text: "Our biggest technical challenge: _____", pick: 1 },
      },
      {
        id: "O38",
        type: "prompt",
        properties: { text: "What did we learn from our failed launch? _____", pick: 1 },
      },
      {
        id: "O39",
        type: "prompt",
        properties: { text: "The secret ingredient in our algorithm: _____", pick: 1 },
      },
      {
        id: "O40",
        type: "prompt",
        properties: { text: "What's our customer acquisition strategy? _____", pick: 1 },
      },
      {
        id: "O41",
        type: "prompt",
        properties: { text: "Why did we switch to remote work? _____", pick: 1 },
      },
      {
        id: "O42",
        type: "prompt",
        properties: { text: "What's in our term sheet? _____", pick: 1 },
      },
      { id: "O43", type: "prompt", properties: { text: "Our north star metric: _____", pick: 1 } },
      {
        id: "O44",
        type: "prompt",
        properties: { text: "What caused the production outage? _____", pick: 1 },
      },
      {
        id: "O45",
        type: "prompt",
        properties: { text: "The best part about being a founder: _____", pick: 1 },
      },
      {
        id: "O46",
        type: "prompt",
        properties: { text: "What's our unfair distribution advantage? _____", pick: 1 },
      },
      {
        id: "O47",
        type: "prompt",
        properties: { text: "Why did we fire our CTO? _____", pick: 1 },
      },
      {
        id: "O48",
        type: "prompt",
        properties: { text: "What's in the cap table? _____", pick: 1 },
      },
      {
        id: "O49",
        type: "prompt",
        properties: { text: "Our secret to raising money: _____", pick: 1 },
      },
      {
        id: "O50",
        type: "prompt",
        properties: { text: "What's the next big thing in AI? _____", pick: 1 },
      },

      // White Cards (responses)
      { id: "W1", type: "response", properties: { text: "Burning through runway at 2x speed" } },
      { id: "W2", type: "response", properties: { text: "A pivot to NFTs" } },
      { id: "W3", type: "response", properties: { text: "Founder depression" } },
      { id: "W4", type: "response", properties: { text: "Overengineering the MVP" } },
      { id: "W5", type: "response", properties: { text: "Technical debt from hell" } },
      { id: "W6", type: "response", properties: { text: "A toxic co-founder relationship" } },
      { id: "W7", type: "response", properties: { text: "Premature scaling" } },
      { id: "W8", type: "response", properties: { text: "Ignoring customer feedback" } },
      { id: "W9", type: "response", properties: { text: "Building features nobody wants" } },
      { id: "W10", type: "response", properties: { text: "Running out of money" } },
      { id: "W11", type: "response", properties: { text: "A failed Series A" } },
      {
        id: "W12",
        type: "response",
        properties: { text: "Incompatible co-founder equity splits" },
      },
      { id: "W13", type: "response", properties: { text: "Regulatory compliance nightmares" } },
      { id: "W14", type: "response", properties: { text: "Getting ghosted by investors" } },
      { id: "W15", type: "response", properties: { text: "A catastrophic data breach" } },
      { id: "W16", type: "response", properties: { text: "Hiring too fast" } },
      { id: "W17", type: "response", properties: { text: "The Dunning-Kruger effect" } },
      { id: "W18", type: "response", properties: { text: "Imposter syndrome" } },
      { id: "W19", type: "response", properties: { text: "A pivot to Web3" } },
      { id: "W20", type: "response", properties: { text: "Microservices for a todo app" } },
      { id: "W21", type: "response", properties: { text: "Blockchain for no reason" } },
      { id: "W22", type: "response", properties: { text: "AI-powered everything" } },
      { id: "W23", type: "response", properties: { text: "Growth hacking on Reddit" } },
      { id: "W24", type: "response", properties: { text: "Paying for fake users" } },
      { id: "W25", type: "response", properties: { text: "A viral TikTok by accident" } },
      { id: "W26", type: "response", properties: { text: "Aggressive cold emails" } },
      { id: "W27", type: "response", properties: { text: "Guerrilla marketing tactics" } },
      { id: "W28", type: "response", properties: { text: "Spamming Hacker News" } },
      { id: "W29", type: "response", properties: { text: "Buying upvotes" } },
      { id: "W30", type: "response", properties: { text: "Influencer partnerships gone wrong" } },
      { id: "W31", type: "response", properties: { text: "Paul Graham's essays" } },
      { id: "W32", type: "response", properties: { text: "The Lean Startup methodology" } },
      { id: "W33", type: "response", properties: { text: "Zero to One by Peter Thiel" } },
      { id: "W34", type: "response", properties: { text: "Crossing the Chasm" } },
      { id: "W35", type: "response", properties: { text: "The Mom Test" } },
      { id: "W36", type: "response", properties: { text: "Blitzscaling irresponsibly" } },
      { id: "W37", type: "response", properties: { text: "The Innovator's Dilemma" } },
      { id: "W38", type: "response", properties: { text: "Crushing It by Gary Vee" } },
      { id: "W39", type: "response", properties: { text: "The 4-Hour Work Week delusion" } },
      { id: "W40", type: "response", properties: { text: "The Hard Thing About Hard Things" } },
      { id: "W41", type: "response", properties: { text: "A 10x engineer who can't communicate" } },
      { id: "W42", type: "response", properties: { text: "Ninja rockstar code wizards" } },
      {
        id: "W43",
        type: "response",
        properties: { text: "Full-stack developers who are actually good" },
      },
      {
        id: "W44",
        type: "response",
        properties: { text: "An engineering team in a different timezone" },
      },
      { id: "W45", type: "response", properties: { text: "Offshore developers who ghost you" } },
      { id: "W46", type: "response", properties: { text: "A CTO who can't code" } },
      { id: "W47", type: "response", properties: { text: "Engineers who only want to use Rust" } },
      {
        id: "W48",
        type: "response",
        properties: { text: "The one person who understands the codebase" },
      },
      { id: "W49", type: "response", properties: { text: "Kubernetes for a static website" } },
      {
        id: "W50",
        type: "response",
        properties: { text: "Docker containers within Docker containers" },
      },
      {
        id: "W51",
        type: "response",
        properties: { text: "Microservices architecture for 3 users" },
      },
      { id: "W52", type: "response", properties: { text: "MongoDB for everything" } },
      { id: "W53", type: "response", properties: { text: "PostgreSQL with 47 indexes" } },
      {
        id: "W54",
        type: "response",
        properties: { text: "A homegrown framework nobody understands" },
      },
      { id: "W55", type: "response", properties: { text: "Technical debt from 2015" } },
      { id: "W56", type: "response", properties: { text: "Legacy code with no documentation" } },
      { id: "W57", type: "response", properties: { text: "Spaghetti code" } },
      { id: "W58", type: "response", properties: { text: "Copy-pasted Stack Overflow solutions" } },
      { id: "W59", type: "response", properties: { text: "Regex that nobody can read" } },
      { id: "W60", type: "response", properties: { text: "A single 10,000-line file" } },
      { id: "W61", type: "response", properties: { text: "Venture capital money" } },
      { id: "W62", type: "response", properties: { text: "Angel investor FOMO" } },
      { id: "W63", type: "response", properties: { text: "A SAFE note with no cap" } },
      { id: "W64", type: "response", properties: { text: "Dilution to 2% equity" } },
      { id: "W65", type: "response", properties: { text: "A down round" } },
      { id: "W66", type: "response", properties: { text: "Bridge financing desperation" } },
      { id: "W67", type: "response", properties: { text: "Convertible notes that never convert" } },
      { id: "W68", type: "response", properties: { text: "A term sheet with terrible terms" } },
      { id: "W69", type: "response", properties: { text: "Investor updates nobody reads" } },
      {
        id: "W70",
        type: "response",
        properties: { text: "Board meetings that accomplish nothing" },
      },
      { id: "W71", type: "response", properties: { text: "Pitch deck with 87 slides" } },
      {
        id: "W72",
        type: "response",
        properties: { text: "Financial projections pulled from thin air" },
      },
      { id: "W73", type: "response", properties: { text: "A hockey stick graph" } },
      { id: "W74", type: "response", properties: { text: "Vanity metrics" } },
      {
        id: "W75",
        type: "response",
        properties: { text: "Monthly active users (who never come back)" },
      },
      { id: "W76", type: "response", properties: { text: "Gross margin expansion lies" } },
      { id: "W77", type: "response", properties: { text: "Unit economics that don't work" } },
      { id: "W78", type: "response", properties: { text: "Negative contribution margin" } },
      { id: "W79", type: "response", properties: { text: "A burn rate of $500K/month" } },
      { id: "W80", type: "response", properties: { text: "Six months of runway" } },
      { id: "W81", type: "response", properties: { text: "Ramen profitability" } },
      { id: "W82", type: "response", properties: { text: "Default dead" } },
      { id: "W83", type: "response", properties: { text: "An acqui-hire for $2M" } },
      { id: "W84", type: "response", properties: { text: "Getting ghosted after Demo Day" } },
      { id: "W85", type: "response", properties: { text: "Sam Altman's Twitter feed" } },
      { id: "W86", type: "response", properties: { text: "Paul Graham's blog posts" } },
      { id: "W87", type: "response", properties: { text: "Hacker News arguments" } },
      { id: "W88", type: "response", properties: { text: "TechCrunch puff pieces" } },
      { id: "W89", type: "response", properties: { text: "Product Hunt launch day" } },
      {
        id: "W90",
        type: "response",
        properties: { text: "A viral tweet that crashes your servers" },
      },
      { id: "W91", type: "response", properties: { text: "Reddit's hug of death" } },
      { id: "W92", type: "response", properties: { text: "Getting roasted on Twitter" } },
      { id: "W93", type: "response", properties: { text: "Subtweets from competitors" } },
      { id: "W94", type: "response", properties: { text: "LinkedIn thought leadership" } },
      { id: "W95", type: "response", properties: { text: "Medium posts about hustle culture" } },
      { id: "W96", type: "response", properties: { text: "Startup podcasts nobody listens to" } },
      { id: "W97", type: "response", properties: { text: "Founder therapy" } },
      { id: "W98", type: "response", properties: { text: "Meditation apps for anxiety" } },
      { id: "W99", type: "response", properties: { text: "Microdosing for creativity" } },
      { id: "W100", type: "response", properties: { text: "Adderall-fueled coding sessions" } },
      { id: "W101", type: "response", properties: { text: "Sleeping under your desk" } },
      { id: "W102", type: "response", properties: { text: "The founder house smell" } },
      { id: "W103", type: "response", properties: { text: "Instant ramen for every meal" } },
      { id: "W104", type: "response", properties: { text: "Coffee addiction" } },
      { id: "W105", type: "response", properties: { text: "Energy drinks at 3 AM" } },
      { id: "W106", type: "response", properties: { text: "All-nighters before Demo Day" } },
      { id: "W107", type: "response", properties: { text: "Burnout by age 25" } },
      { id: "W108", type: "response", properties: { text: "Stress-induced hair loss" } },
      {
        id: "W109",
        type: "response",
        properties: { text: "Relationship problems from working 80 hours/week" },
      },
      {
        id: "W110",
        type: "response",
        properties: { text: "Missing your best friend's wedding for a pitch meeting" },
      },
      { id: "W111", type: "response", properties: { text: "Zoom fatigue" } },
      { id: "W112", type: "response", properties: { text: "Slack anxiety" } },
      { id: "W113", type: "response", properties: { text: "Email bankruptcy" } },
      { id: "W114", type: "response", properties: { text: "Calendar Tetris" } },
      { id: "W115", type: "response", properties: { text: "Back-to-back meetings" } },
      {
        id: "W116",
        type: "response",
        properties: { text: "Meetings that should have been emails" },
      },
      { id: "W117", type: "response", properties: { text: "Standups that take an hour" } },
      { id: "W118", type: "response", properties: { text: "Retrospectives that solve nothing" } },
      { id: "W119", type: "response", properties: { text: "OKRs nobody remembers" } },
      { id: "W120", type: "response", properties: { text: "Agile ceremonies gone wrong" } },
      { id: "W121", type: "response", properties: { text: "A pivot to B2B" } },
      { id: "W122", type: "response", properties: { text: "A pivot to B2C" } },
      { id: "W123", type: "response", properties: { text: "A pivot to enterprise" } },
      { id: "W124", type: "response", properties: { text: "A pivot to consumer" } },
      { id: "W125", type: "response", properties: { text: "A pivot to SaaS" } },
      { id: "W126", type: "response", properties: { text: "A pivot to marketplace" } },
      { id: "W127", type: "response", properties: { text: "A pivot to platform" } },
      { id: "W128", type: "response", properties: { text: "A pivot to API" } },
      { id: "W129", type: "response", properties: { text: "A pivot to nothing" } },
      { id: "W130", type: "response", properties: { text: "Pivoting every month" } },
      { id: "W131", type: "response", properties: { text: "Product-market fit (allegedly)" } },
      { id: "W132", type: "response", properties: { text: "Crossing the chasm" } },
      { id: "W133", type: "response", properties: { text: "The early adopter trap" } },
      { id: "W134", type: "response", properties: { text: "Enterprise sales cycles" } },
      { id: "W135", type: "response", properties: { text: "Freemium models that don't convert" } },
      { id: "W136", type: "response", properties: { text: "Free trials nobody upgrades from" } },
      { id: "W137", type: "response", properties: { text: "Churn rate of 15% monthly" } },
      {
        id: "W138",
        type: "response",
        properties: { text: "Customer acquisition cost higher than LTV" },
      },
      { id: "W139", type: "response", properties: { text: "Negative unit economics" } },
      { id: "W140", type: "response", properties: { text: "A business model that doesn't exist" } },
      { id: "W141", type: "response", properties: { text: "Uber for X" } },
      { id: "W142", type: "response", properties: { text: "Airbnb for Y" } },
      { id: "W143", type: "response", properties: { text: "Tinder for Z" } },
      { id: "W144", type: "response", properties: { text: "It's like Uber but for dogs" } },
      {
        id: "W145",
        type: "response",
        properties: { text: "Blockchain-based solutions to non-problems" },
      },
      {
        id: "W146",
        type: "response",
        properties: { text: "AI that's actually just if-statements" },
      },
      { id: "W147", type: "response", properties: { text: "Machine learning on 100 data points" } },
      {
        id: "W148",
        type: "response",
        properties: { text: "Deep learning for a simple regression" },
      },
      { id: "W149", type: "response", properties: { text: "Neural networks for tic-tac-toe" } },
      { id: "W150", type: "response", properties: { text: "GPT wrappers" } },
      { id: "W151", type: "response", properties: { text: "ChatGPT API calls" } },
      { id: "W152", type: "response", properties: { text: "Prompt engineering as a moat" } },
      {
        id: "W153",
        type: "response",
        properties: { text: "Fine-tuning models you don't understand" },
      },
      { id: "W154", type: "response", properties: { text: "Overfitting on the training data" } },
      {
        id: "W155",
        type: "response",
        properties: { text: "A/B tests with no statistical significance" },
      },
      {
        id: "W156",
        type: "response",
        properties: { text: "Data science without domain knowledge" },
      },
      { id: "W157", type: "response", properties: { text: "Dashboards nobody looks at" } },
      {
        id: "W158",
        type: "response",
        properties: { text: "Analytics that don't drive decisions" },
      },
      { id: "W159", type: "response", properties: { text: "Metrics that don't matter" } },
      {
        id: "W160",
        type: "response",
        properties: { text: "Reporting to investors with cherry-picked data" },
      },
      { id: "W161", type: "response", properties: { text: "San Francisco rent" } },
      { id: "W162", type: "response", properties: { text: "A studio apartment for $3,500/month" } },
      { id: "W163", type: "response", properties: { text: "Living in a hacker house" } },
      { id: "W164", type: "response", properties: { text: "8 roommates in a 3-bedroom" } },
      { id: "W165", type: "response", properties: { text: "Sleeping in a closet" } },
      { id: "W166", type: "response", properties: { text: "The Marina district" } },
      { id: "W167", type: "response", properties: { text: "SOMA before it was cool" } },
      { id: "W168", type: "response", properties: { text: "Palo Alto coffee shops" } },
      { id: "W169", type: "response", properties: { text: "Mountain View sprawl" } },
      { id: "W170", type: "response", properties: { text: "The Caltrain commute" } },
      { id: "W171", type: "response", properties: { text: "Traffic on 101" } },
      { id: "W172", type: "response", properties: { text: "BART delays" } },
      { id: "W173", type: "response", properties: { text: "Scooters everywhere" } },
      { id: "W174", type: "response", properties: { text: "Tech buses" } },
      { id: "W175", type: "response", properties: { text: "The Google shuttle" } },
      { id: "W176", type: "response", properties: { text: "Biking in San Francisco hills" } },
      { id: "W177", type: "response", properties: { text: "Walking to save money" } },
      { id: "W178", type: "response", properties: { text: "The Mission burrito debate" } },
      { id: "W179", type: "response", properties: { text: "$18 avocado toast" } },
      { id: "W180", type: "response", properties: { text: "Philz Coffee addiction" } },
      { id: "W181", type: "response", properties: { text: "Soylent for every meal" } },
      { id: "W182", type: "response", properties: { text: "Getting fired from your own startup" } },
      { id: "W183", type: "response", properties: { text: "Founder replacements" } },
      { id: "W184", type: "response", properties: { text: "Bringing in adult supervision" } },
      { id: "W185", type: "response", properties: { text: "Professional CEOs" } },
      { id: "W186", type: "response", properties: { text: "Co-founder breakups" } },
      { id: "W187", type: "response", properties: { text: "Sleeping with your co-founder" } },
      { id: "W188", type: "response", properties: { text: "Bro culture" } },
      { id: "W189", type: "response", properties: { text: "Diversity theater" } },
      { id: "W190", type: "response", properties: { text: "All-male founding teams" } },
      { id: "W191", type: "response", properties: { text: "Culture fit discrimination" } },
      { id: "W192", type: "response", properties: { text: "Mandatory fun" } },
      { id: "W193", type: "response", properties: { text: "Ping pong tables nobody uses" } },
      { id: "W194", type: "response", properties: { text: "Open office plans" } },
      { id: "W195", type: "response", properties: { text: "Working from coffee shops" } },
      { id: "W196", type: "response", properties: { text: "Remote work before COVID" } },
      { id: "W197", type: "response", properties: { text: "You're on mute" } },
      { id: "W198", type: "response", properties: { text: "Can you hear me?" } },
      { id: "W199", type: "response", properties: { text: "Accidentally sharing the wrong tab" } },
      { id: "W200", type: "response", properties: { text: "Deploying on Friday afternoon" } },
      { id: "W201", type: "response", properties: { text: "Deleting the production database" } },
      { id: "W202", type: "response", properties: { text: "3 AM production incidents" } },
      { id: "W203", type: "response", properties: { text: "AWS bills that make you cry" } },
      { id: "W204", type: "response", properties: { text: "Testing in production" } },
      { id: "W205", type: "response", properties: { text: "It works on my machine" } },
      { id: "W206", type: "response", properties: { text: "Flaky tests" } },
      { id: "W207", type: "response", properties: { text: "API keys in GitHub" } },
      { id: "W208", type: "response", properties: { text: "Security through obscurity" } },
      { id: "W209", type: "response", properties: { text: "Data breaches" } },
      { id: "W210", type: "response", properties: { text: "GDPR compliance" } },
      { id: "W211", type: "response", properties: { text: "Cookie consent banners" } },
      { id: "W212", type: "response", properties: { text: "Getting penalized by Google" } },
      { id: "W213", type: "response", properties: { text: "Facebook ads" } },
      { id: "W214", type: "response", properties: { text: "Network effects (theoretical)" } },
      { id: "W215", type: "response", properties: { text: "Chicken and egg problems" } },
      { id: "W216", type: "response", properties: { text: "Platform risk" } },
      { id: "W217", type: "response", properties: { text: "Dependency on AWS" } },
      { id: "W218", type: "response", properties: { text: "Getting fired by your board" } },
      { id: "W219", type: "response", properties: { text: "Losing control of your company" } },
      { id: "W220", type: "response", properties: { text: "Layoffs" } },
      { id: "W221", type: "response", properties: { text: "Firing your friends" } },
      { id: "W222", type: "response", properties: { text: "Shutting down" } },
      { id: "W223", type: "response", properties: { text: "Bankruptcy" } },
      { id: "W224", type: "response", properties: { text: "Theranos comparisons" } },
      { id: "W225", type: "response", properties: { text: "WeWork comparisons" } },
      { id: "W226", type: "response", properties: { text: "The dot-com bubble" } },
      { id: "W227", type: "response", properties: { text: "Crypto winter" } },
      { id: "W228", type: "response", properties: { text: "AI hype cycle" } },
    ],
  };

  // Insert YCombinator Against Humanity (static, non-daily)
  // Check if already exists first (partial unique index doesn't work well with onConflict)
  const existingYcah = await db
    .selectFrom("game_content")
    .where("game_slug", "=", "ycombinator-against-humanity")
    .where("date", "is", null)
    .select("id")
    .executeTakeFirst();

  if (!existingYcah) {
    await db
      .insertInto("game_content")
      .values({
        game_slug: "ycombinator-against-humanity",
        schema_type: "card_deck",
        schema_version: 1,
        date: null,
        content: JSON.stringify(ycahCards),
      })
      .execute();
    console.log("Seeded YCombinator Against Humanity content (card_deck)");
  } else {
    console.log("YCombinator Against Humanity content already exists, skipping");
  }

  // ============================================================================
  // Password Daily - challenge schema with dates
  // ============================================================================

  const today = new Date();
  const passwordData = [
    {
      word: "PLANET",
      clues: ["Orbits", "Earth", "Gravity", "Moons", "Saturn"],
    },
    {
      word: "CASTLE",
      clues: ["Towers", "Medieval", "Fortress", "Moat", "Stone"],
    },
    {
      word: "ROCKET",
      clues: ["Space", "Fuel", "NASA", "Launch", "Speed"],
    },
    {
      word: "GARDEN",
      clues: ["Plants", "Flowers", "Soil", "Vegetables", "Outdoor"],
    },
    {
      word: "WISDOM",
      clues: ["Age", "Knowledge", "Experience", "Judgment", "Owl"],
    },
    {
      word: "BRIDGE",
      clues: ["Crossing", "Water", "Connection", "Supports", "Span"],
    },
    {
      word: "MOUNTAIN",
      clues: ["Peak", "Climbing", "Snow", "Altitude", "Everest"],
    },
    {
      word: "GUITAR",
      clues: ["Strings", "Music", "Frets", "Acoustic", "Strum"],
    },
    {
      word: "LIBRARY",
      clues: ["Books", "Quiet", "Reading", "Shelves", "Borrowing"],
    },
    {
      word: "THUNDER",
      clues: ["Storm", "Lightning", "Loud", "Rumble", "Weather"],
    },
    {
      word: "OCEAN",
      clues: ["Saltwater", "Waves", "Deep", "Blue", "Pacific"],
    },
  ];

  const passwordContent = [];
  for (let i = -5; i <= 5; i++) {
    const date = new Date(today);
    date.setDate(date.getDate() + i);
    const dateStr = date.toISOString().split("T")[0];
    const data = passwordData[i + 5];

    passwordContent.push({
      game_slug: "password-daily",
      schema_type: "challenge",
      schema_version: 1,
      date: dateStr,
      content: JSON.stringify({
        challenges: [
          {
            challenge: {
              answer: data.word,
            },
            items: data.clues.map((clue, idx) => ({
              id: `clue-${idx + 1}`,
              properties: { text: clue, order: idx + 1 },
            })),
          },
        ],
      }),
    });
  }

  // Insert password content, skipping duplicates
  for (const content of passwordContent) {
    const existing = await db
      .selectFrom("game_content")
      .where("game_slug", "=", content.game_slug)
      .where("date", "=", content.date)
      .select("id")
      .executeTakeFirst();

    if (!existing) {
      await db.insertInto("game_content").values(content).execute();
    }
  }

  console.log(`Seeded ${passwordContent.length} Password Daily challenges`);

  // ============================================================================
  // Survey Says Daily - challenge schema with dates
  // ============================================================================

  const surveyQuestions = [
    {
      question: "Name something people do at the beach",
      answers: [
        { rank: 1, text: "Swimming", points: 40 },
        { rank: 2, text: "Sunbathing", points: 25 },
        { rank: 3, text: "Building sandcastles", points: 15 },
        { rank: 4, text: "Playing volleyball", points: 10 },
        { rank: 5, text: "Reading", points: 6 },
        { rank: 6, text: "Walking", points: 4 },
      ],
    },
    {
      question: "Name something people eat at a picnic",
      answers: [
        { rank: 1, text: "Sandwiches", points: 35 },
        { rank: 2, text: "Fruit", points: 28 },
        { rank: 3, text: "Chips", points: 16 },
        { rank: 4, text: "Salad", points: 10 },
        { rank: 5, text: "Drinks", points: 7 },
        { rank: 6, text: "Dessert", points: 4 },
      ],
    },
    {
      question: "Name something you find in a kitchen",
      answers: [
        { rank: 1, text: "Refrigerator", points: 38 },
        { rank: 2, text: "Stove", points: 27 },
        { rank: 3, text: "Sink", points: 16 },
        { rank: 4, text: "Dishes", points: 9 },
        { rank: 5, text: "Utensils", points: 6 },
        { rank: 6, text: "Microwave", points: 4 },
      ],
    },
    {
      question: "Name a reason people are late",
      answers: [
        { rank: 1, text: "Traffic", points: 42 },
        { rank: 2, text: "Overslept", points: 26 },
        { rank: 3, text: "Lost track of time", points: 14 },
        { rank: 4, text: "Couldn't find keys", points: 8 },
        { rank: 5, text: "Bad weather", points: 6 },
        { rank: 6, text: "Got distracted", points: 4 },
      ],
    },
    {
      question: "Name something people do on a first date",
      answers: [
        { rank: 1, text: "Have dinner", points: 40 },
        { rank: 2, text: "Go to movies", points: 24 },
        { rank: 3, text: "Talk", points: 16 },
        { rank: 4, text: "Hold hands", points: 10 },
        { rank: 5, text: "Walk", points: 6 },
        { rank: 6, text: "Kiss", points: 4 },
      ],
    },
    {
      question: "Name something you need for camping",
      answers: [
        { rank: 1, text: "Tent", points: 38 },
        { rank: 2, text: "Sleeping bag", points: 28 },
        { rank: 3, text: "Food", points: 15 },
        { rank: 4, text: "Flashlight", points: 10 },
        { rank: 5, text: "Water", points: 5 },
        { rank: 6, text: "Matches", points: 4 },
      ],
    },
    {
      question: "Name a popular pizza topping",
      answers: [
        { rank: 1, text: "Pepperoni", points: 45 },
        { rank: 2, text: "Cheese", points: 24 },
        { rank: 3, text: "Sausage", points: 12 },
        { rank: 4, text: "Mushrooms", points: 9 },
        { rank: 5, text: "Peppers", points: 6 },
        { rank: 6, text: "Olives", points: 4 },
      ],
    },
  ];

  const surveyContent = [];
  // Start from yesterday (-1) to ensure today always has content even with timezone differences
  for (let i = -1; i < 7; i++) {
    const date = new Date(today);
    date.setDate(date.getDate() + i);
    const dateStr = date.toISOString().split("T")[0];
    const data = surveyQuestions[(i + 1 + surveyQuestions.length) % surveyQuestions.length];

    surveyContent.push({
      game_slug: "survey-says-daily",
      schema_type: "challenge",
      schema_version: 1,
      date: dateStr,
      content: JSON.stringify({
        challenges: [
          {
            challenge: {
              question: data.question,
            },
            items: data.answers.map((answer) => ({
              id: `answer-${answer.rank}`,
              properties: {
                text: answer.text,
                rank: answer.rank,
                points: answer.points,
              },
            })),
          },
        ],
      }),
    });
  }

  // Insert survey content, skipping duplicates
  for (const content of surveyContent) {
    const existing = await db
      .selectFrom("game_content")
      .where("game_slug", "=", content.game_slug)
      .where("date", "=", content.date)
      .select("id")
      .executeTakeFirst();

    if (!existing) {
      await db.insertInto("game_content").values(content).execute();
    }
  }

  console.log(`Seeded ${surveyContent.length} Survey Says Daily challenges`);
}
