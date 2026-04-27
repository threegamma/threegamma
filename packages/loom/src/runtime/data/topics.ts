/**
 * Curated topic list for LLM entropy injection.
 *
 * These topics are designed to inject variety into LLM prompts for word games
 * like Connections, Survey Says, and similar puzzle generators.
 *
 * Each topic should be:
 * - Broad enough to generate multiple related words/answers
 * - Specific enough to feel like a coherent theme
 * - Family-friendly and culturally accessible
 */

import type { Topic, TopicCategory } from "../../sdk/core/services/TopicService";

/**
 * All available topic categories.
 */
export const ALL_CATEGORIES: TopicCategory[] = [
  "pop-culture",
  "science",
  "technology",
  "nature",
  "health",
  "food",
  "history",
  "geography",
  "politics",
  "economics",
  "philosophy",
  "language",
  "arts",
  "design",
  "sports",
  "games",
  "travel",
  "everyday-life",
  "relationships",
  "business",
  "types-of-things",
];

/**
 * Full curated topic list organized by category.
 */
export const TOPIC_LIST: Topic[] = [
  // Pop Culture
  { id: "90s-sitcoms", label: "90s Sitcoms", category: "pop-culture" },
  { id: "80s-music", label: "80s Music", category: "pop-culture" },
  { id: "disney-movies", label: "Disney Movies", category: "pop-culture" },
  { id: "superhero-films", label: "Superhero Films", category: "pop-culture" },
  { id: "reality-tv-shows", label: "Reality TV Shows", category: "pop-culture" },
  { id: "boy-bands", label: "Boy Bands", category: "pop-culture" },
  { id: "oscar-winners", label: "Oscar-Winning Films", category: "pop-culture" },
  { id: "tv-catchphrases", label: "TV Catchphrases", category: "pop-culture" },
  { id: "famous-actors", label: "Famous Actors", category: "pop-culture" },
  { id: "viral-internet-moments", label: "Viral Internet Moments", category: "pop-culture" },
  { id: "classic-cartoons", label: "Classic Cartoons", category: "pop-culture" },
  { id: "horror-movies", label: "Horror Movies", category: "pop-culture" },
  { id: "rom-coms", label: "Romantic Comedies", category: "pop-culture" },
  { id: "talk-show-hosts", label: "Talk Show Hosts", category: "pop-culture" },
  { id: "one-hit-wonders", label: "One-Hit Wonders", category: "pop-culture" },

  // Science
  { id: "types-of-clouds", label: "Types of Clouds", category: "science" },
  { id: "planets", label: "Planets in Our Solar System", category: "science" },
  { id: "elements", label: "Chemical Elements", category: "science" },
  { id: "body-parts", label: "Parts of the Human Body", category: "science" },
  { id: "dinosaurs", label: "Types of Dinosaurs", category: "science" },
  { id: "states-of-matter", label: "States of Matter", category: "science" },
  { id: "famous-scientists", label: "Famous Scientists", category: "science" },
  { id: "astronomy-terms", label: "Astronomy Terms", category: "science" },
  { id: "biology-terms", label: "Biology Terms", category: "science" },
  { id: "physics-concepts", label: "Physics Concepts", category: "science" },
  { id: "lab-equipment", label: "Laboratory Equipment", category: "science" },
  { id: "space-missions", label: "Space Missions", category: "science" },
  { id: "types-of-rocks", label: "Types of Rocks", category: "science" },
  { id: "weather-phenomena", label: "Weather Phenomena", category: "science" },

  // Technology
  { id: "social-media-platforms", label: "Social Media Platforms", category: "technology" },
  { id: "programming-languages", label: "Programming Languages", category: "technology" },
  { id: "tech-companies", label: "Tech Companies", category: "technology" },
  { id: "smartphone-features", label: "Smartphone Features", category: "technology" },
  { id: "video-game-consoles", label: "Video Game Consoles", category: "technology" },
  { id: "computer-parts", label: "Computer Components", category: "technology" },
  { id: "internet-slang", label: "Internet Slang", category: "technology" },
  { id: "app-categories", label: "Types of Apps", category: "technology" },
  { id: "tech-inventions", label: "Tech Inventions", category: "technology" },
  { id: "streaming-services", label: "Streaming Services", category: "technology" },

  // Nature
  { id: "types-of-trees", label: "Types of Trees", category: "nature" },
  { id: "birds", label: "Types of Birds", category: "nature" },
  { id: "flowers", label: "Types of Flowers", category: "nature" },
  { id: "ocean-creatures", label: "Ocean Creatures", category: "nature" },
  { id: "insects", label: "Types of Insects", category: "nature" },
  { id: "wild-cats", label: "Wild Cats", category: "nature" },
  { id: "freshwater-fish", label: "Freshwater Fish", category: "nature" },
  { id: "reptiles", label: "Types of Reptiles", category: "nature" },
  { id: "mammals", label: "Types of Mammals", category: "nature" },
  { id: "endangered-species", label: "Endangered Species", category: "nature" },
  { id: "national-parks", label: "National Parks", category: "nature" },
  { id: "biomes", label: "Types of Biomes", category: "nature" },
  { id: "dog-breeds", label: "Dog Breeds", category: "nature" },
  { id: "cat-breeds", label: "Cat Breeds", category: "nature" },

  // Health
  { id: "vitamins", label: "Types of Vitamins", category: "health" },
  { id: "exercise-types", label: "Types of Exercise", category: "health" },
  { id: "yoga-poses", label: "Yoga Poses", category: "health" },
  { id: "medical-specialists", label: "Medical Specialists", category: "health" },
  { id: "healthy-habits", label: "Healthy Habits", category: "health" },
  { id: "sleep-terms", label: "Sleep-Related Terms", category: "health" },
  { id: "mental-health", label: "Mental Health Terms", category: "health" },
  { id: "fitness-equipment", label: "Fitness Equipment", category: "health" },

  // Food
  { id: "breakfast-foods", label: "Breakfast Foods", category: "food" },
  { id: "desserts", label: "Types of Desserts", category: "food" },
  { id: "pasta-shapes", label: "Pasta Shapes", category: "food" },
  { id: "cheeses", label: "Types of Cheese", category: "food" },
  { id: "spices", label: "Cooking Spices", category: "food" },
  { id: "fruits", label: "Types of Fruit", category: "food" },
  { id: "vegetables", label: "Types of Vegetables", category: "food" },
  { id: "cuisines", label: "World Cuisines", category: "food" },
  { id: "coffee-drinks", label: "Coffee Drinks", category: "food" },
  { id: "pizza-toppings", label: "Pizza Toppings", category: "food" },
  { id: "sushi-types", label: "Types of Sushi", category: "food" },
  { id: "baked-goods", label: "Baked Goods", category: "food" },
  { id: "condiments", label: "Condiments", category: "food" },
  { id: "fast-food-chains", label: "Fast Food Chains", category: "food" },
  { id: "ice-cream-flavors", label: "Ice Cream Flavors", category: "food" },

  // History
  { id: "ancient-civilizations", label: "Ancient Civilizations", category: "history" },
  { id: "world-wars", label: "World War Events", category: "history" },
  { id: "famous-leaders", label: "Famous Historical Leaders", category: "history" },
  { id: "inventions", label: "Historical Inventions", category: "history" },
  { id: "historical-eras", label: "Historical Eras", category: "history" },
  { id: "ancient-wonders", label: "Ancient Wonders", category: "history" },
  { id: "us-presidents", label: "U.S. Presidents", category: "history" },
  { id: "revolutions", label: "Famous Revolutions", category: "history" },
  { id: "medieval-terms", label: "Medieval Terms", category: "history" },
  { id: "famous-explorers", label: "Famous Explorers", category: "history" },

  // Geography
  { id: "capitals", label: "World Capitals", category: "geography" },
  { id: "mountains", label: "Famous Mountains", category: "geography" },
  { id: "rivers", label: "Major Rivers", category: "geography" },
  { id: "deserts", label: "World Deserts", category: "geography" },
  { id: "islands", label: "Famous Islands", category: "geography" },
  { id: "us-states", label: "U.S. States", category: "geography" },
  { id: "european-countries", label: "European Countries", category: "geography" },
  { id: "asian-countries", label: "Asian Countries", category: "geography" },
  { id: "african-countries", label: "African Countries", category: "geography" },
  { id: "landmarks", label: "Famous Landmarks", category: "geography" },
  { id: "oceans-seas", label: "Oceans and Seas", category: "geography" },
  { id: "city-nicknames", label: "City Nicknames", category: "geography" },

  // Politics
  { id: "government-branches", label: "Government Branches", category: "politics" },
  { id: "political-terms", label: "Political Terms", category: "politics" },
  { id: "international-orgs", label: "International Organizations", category: "politics" },
  { id: "voting-terms", label: "Voting and Election Terms", category: "politics" },

  // Economics
  { id: "currencies", label: "World Currencies", category: "economics" },
  { id: "financial-terms", label: "Financial Terms", category: "economics" },
  { id: "stock-market", label: "Stock Market Terms", category: "economics" },
  { id: "business-models", label: "Business Models", category: "economics" },

  // Philosophy
  { id: "philosophical-terms", label: "Philosophical Terms", category: "philosophy" },
  { id: "ethical-theories", label: "Ethical Theories", category: "philosophy" },
  { id: "famous-philosophers", label: "Famous Philosophers", category: "philosophy" },
  { id: "logical-fallacies", label: "Logical Fallacies", category: "philosophy" },

  // Language
  { id: "figures-of-speech", label: "Figures of Speech", category: "language" },
  { id: "grammar-terms", label: "Grammar Terms", category: "language" },
  { id: "world-languages", label: "World Languages", category: "language" },
  { id: "word-origins", label: "Word Origins", category: "language" },
  { id: "punctuation", label: "Punctuation Marks", category: "language" },
  { id: "literary-devices", label: "Literary Devices", category: "language" },

  // Arts
  { id: "art-movements", label: "Art Movements", category: "arts" },
  { id: "famous-painters", label: "Famous Painters", category: "arts" },
  { id: "musical-instruments", label: "Musical Instruments", category: "arts" },
  { id: "dance-styles", label: "Dance Styles", category: "arts" },
  { id: "theater-terms", label: "Theater Terms", category: "arts" },
  { id: "music-genres", label: "Music Genres", category: "arts" },
  { id: "famous-sculptures", label: "Famous Sculptures", category: "arts" },
  { id: "orchestra-sections", label: "Orchestra Sections", category: "arts" },
  { id: "photography-terms", label: "Photography Terms", category: "arts" },
  { id: "film-genres", label: "Film Genres", category: "arts" },

  // Design
  { id: "colors", label: "Colors", category: "design" },
  { id: "fonts", label: "Font Types", category: "design" },
  { id: "design-principles", label: "Design Principles", category: "design" },
  { id: "architecture-styles", label: "Architecture Styles", category: "design" },
  { id: "interior-design", label: "Interior Design Styles", category: "design" },
  { id: "fashion-styles", label: "Fashion Styles", category: "design" },

  // Sports
  { id: "olympic-sports", label: "Olympic Sports", category: "sports" },
  { id: "team-sports", label: "Team Sports", category: "sports" },
  { id: "winter-sports", label: "Winter Sports", category: "sports" },
  { id: "water-sports", label: "Water Sports", category: "sports" },
  { id: "martial-arts", label: "Martial Arts", category: "sports" },
  { id: "baseball-terms", label: "Baseball Terms", category: "sports" },
  { id: "football-terms", label: "Football Terms", category: "sports" },
  { id: "basketball-terms", label: "Basketball Terms", category: "sports" },
  { id: "soccer-terms", label: "Soccer Terms", category: "sports" },
  { id: "golf-terms", label: "Golf Terms", category: "sports" },
  { id: "tennis-terms", label: "Tennis Terms", category: "sports" },
  { id: "sports-equipment", label: "Sports Equipment", category: "sports" },

  // Games
  { id: "board-games", label: "Board Games", category: "games" },
  { id: "card-games", label: "Card Games", category: "games" },
  { id: "video-games", label: "Video Games", category: "games" },
  { id: "casino-games", label: "Casino Games", category: "games" },
  { id: "party-games", label: "Party Games", category: "games" },
  { id: "puzzle-types", label: "Types of Puzzles", category: "games" },
  { id: "playground-games", label: "Playground Games", category: "games" },
  { id: "game-mechanics", label: "Game Mechanics", category: "games" },

  // Travel
  { id: "airport-terms", label: "Airport Terms", category: "travel" },
  { id: "hotel-amenities", label: "Hotel Amenities", category: "travel" },
  { id: "tourist-attractions", label: "Tourist Attractions", category: "travel" },
  { id: "transportation", label: "Types of Transportation", category: "travel" },
  { id: "vacation-types", label: "Types of Vacations", category: "travel" },
  { id: "camping-gear", label: "Camping Gear", category: "travel" },
  { id: "cruise-terms", label: "Cruise Ship Terms", category: "travel" },

  // Everyday Life
  { id: "household-chores", label: "Household Chores", category: "everyday-life" },
  { id: "kitchen-appliances", label: "Kitchen Appliances", category: "everyday-life" },
  { id: "furniture", label: "Types of Furniture", category: "everyday-life" },
  { id: "office-supplies", label: "Office Supplies", category: "everyday-life" },
  { id: "cleaning-products", label: "Cleaning Products", category: "everyday-life" },
  { id: "bathroom-items", label: "Bathroom Items", category: "everyday-life" },
  { id: "clothing-items", label: "Clothing Items", category: "everyday-life" },
  { id: "shoes", label: "Types of Shoes", category: "everyday-life" },
  { id: "jewelry", label: "Types of Jewelry", category: "everyday-life" },
  { id: "tools", label: "Hand Tools", category: "everyday-life" },
  { id: "garden-tools", label: "Garden Tools", category: "everyday-life" },
  { id: "car-parts", label: "Car Parts", category: "everyday-life" },
  { id: "holidays", label: "Holidays", category: "everyday-life" },
  { id: "seasons", label: "Seasons", category: "everyday-life" },
  { id: "months", label: "Months of the Year", category: "everyday-life" },
  { id: "days-of-week", label: "Days of the Week", category: "everyday-life" },

  // Relationships
  { id: "family-members", label: "Family Members", category: "relationships" },
  { id: "emotions", label: "Emotions", category: "relationships" },
  { id: "personality-traits", label: "Personality Traits", category: "relationships" },
  { id: "love-languages", label: "Love Languages", category: "relationships" },
  { id: "wedding-terms", label: "Wedding Terms", category: "relationships" },

  // Business
  { id: "job-titles", label: "Job Titles", category: "business" },
  { id: "office-jargon", label: "Office Jargon", category: "business" },
  { id: "industries", label: "Industries", category: "business" },
  { id: "meeting-types", label: "Types of Meetings", category: "business" },
  { id: "startup-terms", label: "Startup Terms", category: "business" },

  // Types of Things (great for wordplay/connections)
  { id: "things-that-spin", label: "Things That Spin", category: "types-of-things" },
  { id: "things-that-are-round", label: "Things That Are Round", category: "types-of-things" },
  { id: "things-that-are-red", label: "Things That Are Red", category: "types-of-things" },
  { id: "things-that-are-blue", label: "Things That Are Blue", category: "types-of-things" },
  { id: "things-that-are-green", label: "Things That Are Green", category: "types-of-things" },
  { id: "things-that-float", label: "Things That Float", category: "types-of-things" },
  { id: "things-in-pairs", label: "Things That Come in Pairs", category: "types-of-things" },
  { id: "things-that-make-noise", label: "Things That Make Noise", category: "types-of-things" },
  { id: "things-that-are-cold", label: "Things That Are Cold", category: "types-of-things" },
  { id: "things-that-are-hot", label: "Things That Are Hot", category: "types-of-things" },
  { id: "things-with-wheels", label: "Things With Wheels", category: "types-of-things" },
  { id: "things-that-are-soft", label: "Things That Are Soft", category: "types-of-things" },
  { id: "things-that-are-sharp", label: "Things That Are Sharp", category: "types-of-things" },
  { id: "things-at-the-beach", label: "Things at the Beach", category: "types-of-things" },
  { id: "things-in-a-kitchen", label: "Things in a Kitchen", category: "types-of-things" },
  { id: "things-in-a-classroom", label: "Things in a Classroom", category: "types-of-things" },
  { id: "things-in-a-hospital", label: "Things in a Hospital", category: "types-of-things" },
  { id: "things-you-plug-in", label: "Things You Plug In", category: "types-of-things" },
  { id: "things-with-buttons", label: "Things With Buttons", category: "types-of-things" },
  { id: "things-that-grow", label: "Things That Grow", category: "types-of-things" },
  { id: "things-that-melt", label: "Things That Melt", category: "types-of-things" },
  { id: "things-that-bounce", label: "Things That Bounce", category: "types-of-things" },
  { id: "things-you-fold", label: "Things You Fold", category: "types-of-things" },
  { id: "things-that-shine", label: "Things That Shine", category: "types-of-things" },
  { id: "things-you-open", label: "Things You Open", category: "types-of-things" },
];

/**
 * Get statistics about the topic list.
 */
export function getTopicListStats(): {
  total: number;
  byCategory: Record<TopicCategory, number>;
} {
  const byCategory = {} as Record<TopicCategory, number>;

  for (const cat of ALL_CATEGORIES) {
    byCategory[cat] = 0;
  }

  for (const topic of TOPIC_LIST) {
    byCategory[topic.category]++;
  }

  return {
    total: TOPIC_LIST.length,
    byCategory,
  };
}
