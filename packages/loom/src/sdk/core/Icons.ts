/**
 * Type-safe icon system for Loom games.
 *
 * Icons are mapped to Iconify identifiers for rendering.
 * Use these constants instead of raw emoji strings for type safety.
 *
 * @example
 * ```typescript
 * import { Icons } from "@fifth-door/loom";
 *
 * // In input options
 * const options = [
 *   { id: "hearts", label: "Hearts", icon: "suitHearts" },
 *   { id: "diamonds", label: "Diamonds", icon: "suitDiamonds" },
 * ];
 *
 * // In components
 * Chip({ id: "coin-0", icon: "coin", action: "collect" });
 * ```
 */
export const Icons = {
  // ═══════════════════════════════════════════════════════════════════════════
  // STATUS & FEEDBACK
  // ═══════════════════════════════════════════════════════════════════════════
  heart: "mdi:heart",
  heartEmpty: "mdi:heart-outline",
  star: "mdi:star",
  starEmpty: "mdi:star-outline",
  check: "streamline-plump:check-thick",
  x: "mdi:close-thick",
  close: "mdi:close",
  warning: "mdi:alert",
  sparkles: "mdi:sparkles",
  zap: "mdi:lightning-bolt",
  question: "mdi:help-circle",
  info: "mdi:information",
  thumbUp: "streamline-plump:like-1",
  thumbDown: "mdi:thumb-down",

  // ═══════════════════════════════════════════════════════════════════════════
  // GAME REWARDS
  // ═══════════════════════════════════════════════════════════════════════════
  trophy: "game-icons:trophy",
  medal: "game-icons:medal",
  crown: "game-icons:crown",
  coin: "game-icons:two-coins",
  gem: "mdi:diamond",
  chest: "game-icons:open-chest",
  gift: "streamline-plump:gift",
  ribbon: "mdi:ribbon",
  badge: "mdi:shield-star",
  money: "mdi:cash",

  // ═══════════════════════════════════════════════════════════════════════════
  // GAME MECHANICS
  // ═══════════════════════════════════════════════════════════════════════════
  target: "mdi:target",
  dice: "game-icons:perspective-dice-six-faces-six",
  gamepad: "streamline-plump:controller-1",
  clock: "mdi:clock",
  hourglass: "mdi:timer-sand",
  timer: "mdi:timer",
  flag: "mdi:flag",
  key: "mdi:key",
  lock: "mdi:lock",
  unlock: "mdi:lock-open",
  puzzle: "mdi:puzzle",
  spinner: "game-icons:cartwheel",
  cards: "mdi:cards",
  chip: "game-icons:token",

  // ═══════════════════════════════════════════════════════════════════════════
  // CARD SUITS
  // ═══════════════════════════════════════════════════════════════════════════
  suitHearts: "mdi:cards-heart",
  suitDiamonds: "mdi:cards-diamond",
  suitClubs: "mdi:cards-club",
  suitSpades: "mdi:cards-spade",

  // ═══════════════════════════════════════════════════════════════════════════
  // SHAPES
  // ═══════════════════════════════════════════════════════════════════════════
  circle: "mdi:circle",
  circleOutline: "mdi:circle-outline",
  square: "mdi:square",
  squareOutline: "mdi:square-outline",
  triangle: "mdi:triangle",
  triangleOutline: "mdi:triangle-outline",
  diamond: "mdi:rhombus",
  diamondOutline: "mdi:rhombus-outline",
  hexagon: "mdi:hexagon",
  hexagonOutline: "mdi:hexagon-outline",

  // ═══════════════════════════════════════════════════════════════════════════
  // NAVIGATION & UI
  // ═══════════════════════════════════════════════════════════════════════════
  menu: "mdi:dots-vertical",
  arrowUp: "mdi:arrow-up-bold",
  "arrow-up": "mdi:arrow-up-bold",
  arrowDown: "mdi:arrow-down-bold",
  "arrow-down": "mdi:arrow-down-bold",
  arrowLeft: "mdi:arrow-left-bold",
  "arrow-left": "mdi:arrow-left-bold",
  arrowRight: "mdi:arrow-right-bold",
  "arrow-right": "mdi:arrow-right-bold",
  camera: "streamline-plump:camera-1",
  play: "mdi:play",
  pause: "mdi:pause",
  refresh: "mdi:refresh",
  shuffle: "streamline-plump:shuffle",
  skip: "mdi:skip-next",
  undo: "mdi:undo",
  redo: "mdi:redo",
  settings: "mdi:cog",
  eye: "streamline-plump:eye-optic",
  eyeOff: "mdi:eye-off",
  ear: "streamline-plump:ear-speciality",
  search: "mdi:magnify",
  edit: "mdi:pencil",
  trash: "mdi:delete",
  link: "mdi:link",
  calendar: "mdi:calendar",
  copy: "mdi:content-copy",
  share: "mdi:share-variant",
  download: "mdi:download",
  upload: "mdi:upload",
  expand: "mdi:arrow-expand",
  collapse: "mdi:arrow-collapse",
  volumeOn: "mdi:volume-high",
  volumeOff: "mdi:volume-off",
  plus: "mdi:plus",
  minus: "mdi:minus",
  hashtag: "mdi:pound",
  percent: "mdi:percent",

  // ═══════════════════════════════════════════════════════════════════════════
  // COMMUNICATION
  // ═══════════════════════════════════════════════════════════════════════════
  chat: "mdi:chat",
  chatQuestion: "mdi:chat-question",
  bell: "mdi:bell",
  mail: "mdi:email",
  microphone: "mdi:microphone",
  speaker: "mdi:speaker",

  // ═══════════════════════════════════════════════════════════════════════════
  // EMOTIONS
  // ═══════════════════════════════════════════════════════════════════════════
  happy: "mdi:emoticon-happy",
  sad: "mdi:emoticon-sad",
  angry: "mdi:emoticon-angry",
  confused: "mdi:head-question-outline",
  surprised: "mdi:emoticon-excited",
  sleeping: "mdi:sleep",
  party: "mdi:party-popper",
  love: "mdi:emoticon-kiss",
  cool: "mdi:emoticon-cool",
  thinking: "mdi:head-cog",
  wink: "mdi:emoticon-wink",
  cry: "mdi:emoticon-cry",

  // ═══════════════════════════════════════════════════════════════════════════
  // NATURE & ENVIRONMENT
  // ═══════════════════════════════════════════════════════════════════════════
  tree: "mdi:tree",
  flower: "streamline-plump:potted-flower",
  leaf: "mdi:leaf",
  grass: "mdi:grass",
  sun: "mdi:white-balance-sunny",
  moon: "mdi:moon-waning-crescent",
  planet: "streamline-plump:earth-1",
  world: "streamline-plump:earth-1",
  cloud: "mdi:cloud",
  rain: "mdi:weather-rainy",
  snow: "mdi:snowflake",
  lightning: "streamline-plump:flash-1",
  wind: "mdi:weather-windy",
  fire: "mdi:fire",
  water: "mdi:water",
  waves: "streamline:tidal-wave",
  mountains: "mingcute:mountain-2-line",
  rock: "game-icons:rock",
  island: "streamline-plump:beach",

  // ═══════════════════════════════════════════════════════════════════════════
  // ANIMALS
  // ═══════════════════════════════════════════════════════════════════════════
  dragon: "game-icons:dragon-head",
  wolf: "game-icons:wolf-head",
  horse: "mdi:horse",
  bird: "mdi:bird",
  fish: "streamline-plump:fish",
  snake: "game-icons:snake",
  bear: "game-icons:bear-face",
  cat: "mdi:cat",
  dog: "streamline-plump:dog-1",
  bug: "streamline-plump:bug",
  spider: "mdi:spider",
  bee: "mdi:bee",
  butterfly: "mdi:butterfly",
  rabbit: "mdi:rabbit",
  turtle: "mdi:turtle",
  owl: "mdi:owl",
  frog: "game-icons:frog",
  pig: "streamline-plump:pork-meat",
  cow: "mdi:cow",
  chicken: "mdi:food-drumstick",

  // ═══════════════════════════════════════════════════════════════════════════
  // COMBAT & RPG
  // ═══════════════════════════════════════════════════════════════════════════
  sword: "game-icons:broadsword",
  swords: "game-icons:crossed-swords",
  axe: "game-icons:battle-axe",
  hammer: "mdi:hammer",
  bowArrow: "mdi:bow-arrow",
  dagger: "game-icons:stiletto",
  spear: "game-icons:spear-hook",
  crossbow: "game-icons:crossbow",
  wand: "game-icons:fairy-wand",
  staff: "game-icons:wizard-staff",
  shield: "streamline-plump:shield-1",
  armor: "game-icons:chest-armor",
  helmet: "game-icons:visored-helm",
  boots: "game-icons:boots",
  ring: "game-icons:ring",
  amulet: "game-icons:gem-pendant",
  potion: "game-icons:potion-ball",
  scroll: "game-icons:scroll-unfurled",
  magic: "game-icons:magic-swirl",
  skull: "streamline-plump:skull-2-solid",
  bomb: "mdi:bomb",
  torch: "game-icons:torch",

  // ═══════════════════════════════════════════════════════════════════════════
  // BUILDINGS & LOCATIONS
  // ═══════════════════════════════════════════════════════════════════════════
  home: "mdi:home",
  castle: "game-icons:castle",
  tower: "game-icons:stone-tower",
  tent: "mdi:tent",
  gate: "mdi:gate",
  bridge: "game-icons:stone-bridge",
  warehouse: "mdi:warehouse",
  door: "mdi:door",
  shop: "mdi:store",
  temple: "game-icons:temple-door",
  factory: "streamline-plump:factory-plant",
  hospital: "mdi:hospital-building",
  school: "mdi:school",
  farm: "mdi:barn",
  cave: "game-icons:cave-entrance",
  dungeon: "game-icons:dungeon-gate",
  forest: "mdi:forest",

  // ═══════════════════════════════════════════════════════════════════════════
  // VEHICLES & TRANSPORT
  // ═══════════════════════════════════════════════════════════════════════════
  ship: "streamline-plump:sail-ship-solid",
  boat: "mdi:sail-boat",
  rocket: "mdi:rocket",
  car: "mdi:car",
  plane: "streamline-plump:airplane-enabled",
  train: "mdi:train",
  bicycle: "mdi:bicycle",
  helicopter: "mdi:helicopter",
  submarine: "mdi:submarine",
  cart: "mdi:cart",

  // ═══════════════════════════════════════════════════════════════════════════
  // CHARACTERS
  // ═══════════════════════════════════════════════════════════════════════════
  person: "mdi:account",
  user: "mdi:account",
  robot: "streamline-plump:cyborg-2",
  wizard: "game-icons:wizard-face",
  knight: "game-icons:mounted-knight",
  king: "game-icons:imperial-crown",
  queen: "game-icons:queen-crown",
  pirate: "game-icons:pirate-captain",
  ninja: "game-icons:ninja-head",
  ghost: "mdi:ghost",
  alien: "streamline-plump:alien-solid",
  zombie: "game-icons:shambling-zombie",
  vampire: "game-icons:vampire-dracula",
  angel: "game-icons:angel-wings",
  demon: "game-icons:daemon-skull",

  // ═══════════════════════════════════════════════════════════════════════════
  // FOOD & CONSUMABLES
  // ═══════════════════════════════════════════════════════════════════════════
  apple: "mdi:food-apple",
  pizza: "mdi:pizza",
  cake: "mdi:cake",
  cookie: "mdi:cookie",
  candy: "mdi:candy",
  bread: "mdi:bread-slice",
  meat: "mdi:food-steak",
  drink: "mdi:glass-cocktail",
  coffee: "streamline-plump:coffee-mug",
  beer: "streamline-plump:beer-pitch",
  wine: "streamline-plump:wine",
  burger: "streamline-plump:burger",
  cheese: "streamline-plump:cheese",
  watermelon: "streamline-plump:water-melon",
  strawberry: "streamline-plump:strawberry",
  chefHat: "streamline-plump:chef-toque-hat",
  refrigerator: "streamline-plump:refrigerator",

  // ═══════════════════════════════════════════════════════════════════════════
  // SPORTS & ACTIVITIES
  // ═══════════════════════════════════════════════════════════════════════════
  basketball: "streamline-plump:ball",
  soccer: "mdi:soccer",
  baseball: "mdi:baseball",
  tennis: "mdi:tennis",
  golf: "mdi:golf",
  bowling: "mdi:bowling",
  running: "mdi:run",

  // ═══════════════════════════════════════════════════════════════════════════
  // OBJECTS
  // ═══════════════════════════════════════════════════════════════════════════
  lightbulb: "mdi:lightbulb",
  flashlight: "mdi:flashlight",
  lighthouse: "mingcute:lighthouse-line",
  book: "mdi:book",
  handshake: "mdi:handshake",
  block: "mdi:cancel",
  balloon: "streamline-plump:balloon",
  music: "streamline-plump:music-note-2",
  pill: "streamline-plump:tablet-capsule",
} as const;

/** Union type of all valid icon keys */
export type IconKey = keyof typeof Icons;

/** Union type of all valid Iconify identifiers */
export type IconIdentifier = (typeof Icons)[IconKey];

/**
 * Get the Iconify identifier for an icon key.
 *
 * @example
 * ```typescript
 * const iconId = getIcon("trophy"); // "streamline-plump:award-trophy-fill"
 * ```
 */
export function getIcon(key: IconKey): IconIdentifier {
  return Icons[key];
}

/**
 * Type guard to check if a string is a valid icon key.
 *
 * @example
 * ```typescript
 * if (isValidIconKey(userInput)) {
 *   // userInput is now typed as IconKey
 *   const iconId = getIcon(userInput);
 * }
 * ```
 */
export function isValidIconKey(key: string): key is IconKey {
  return key in Icons;
}

/**
 * Resolve an icon key to its Iconify identifier.
 * Returns the key unchanged if it's not a known key (may already be an identifier).
 *
 * @example
 * ```typescript
 * resolveIcon("trophy") // "game-icons:trophy"
 * resolveIcon("game-icons:custom") // "game-icons:custom" (fallback)
 * ```
 */
export function resolveIcon(iconKey: string): string {
  return Icons[iconKey as IconKey] ?? iconKey;
}

/** List of all available icon keys for documentation */
export const ICON_KEYS = Object.keys(Icons) as IconKey[];
