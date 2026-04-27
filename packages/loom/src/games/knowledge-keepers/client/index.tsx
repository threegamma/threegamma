import {
  Button,
  GameShell,
  Icon,
  Image,
  useAction,
  useAllActions,
  useAsset,
  useGameState,
} from "@fifth-door/loom-client";
import {
  checkThick as checkThickIcon,
  eyeOptic as eyeOpticIcon,
  flash1 as flashIcon,
  shield1 as shieldIcon,
  skull2Solid as skullIcon,
} from "@fifth-door/loom-client/icons/streamline-plump";
import type { IconifyIcon } from "@iconify/types";
import broadswordIcon from "@iconify-icons/game-icons/broadsword";
import crownIcon from "@iconify-icons/game-icons/crown";
import dragonHeadIcon from "@iconify-icons/game-icons/dragon-head";
import magicSwirlIcon from "@iconify-icons/game-icons/magic-swirl";
import potionBallIcon from "@iconify-icons/game-icons/potion-ball";
import trophyIcon from "@iconify-icons/game-icons/trophy";
import accountIcon from "@iconify-icons/mdi/account";
import alertIcon from "@iconify-icons/mdi/alert";
import bookIcon from "@iconify-icons/mdi/book";
import cartIcon from "@iconify-icons/mdi/cart";
import clockIcon from "@iconify-icons/mdi/clock";
import closeThickIcon from "@iconify-icons/mdi/close-thick";
import cloudIcon from "@iconify-icons/mdi/cloud";
import fireIcon from "@iconify-icons/mdi/fire";
import heartIcon from "@iconify-icons/mdi/heart";
import helpCircleIcon from "@iconify-icons/mdi/help-circle";
import leafIcon from "@iconify-icons/mdi/leaf";
import lockIcon from "@iconify-icons/mdi/lock";
import starIcon from "@iconify-icons/mdi/star";
import { AnimatePresence, motion } from "framer-motion";
import React from "react";
import type {
  AchievementId,
  BattleAction,
  CourseId,
  DamageResult,
  Difficulty,
  KnowledgeKeepersClientState,
  PlayerClass,
  ShopItemId,
} from "../state";
import { ACHIEVEMENTS, CLASS_DATA, COURSES, DIFFICULTY_DATA, SHOP_ITEMS } from "../state";

const ICON_MAP: Record<string, IconifyIcon> = {
  star: starIcon,
  dragon: dragonHeadIcon,
  warning: alertIcon,
  sword: broadswordIcon,
  heart: heartIcon,
  eye: eyeOpticIcon,
  cloud: cloudIcon,
  skull: skullIcon,
  fire: fireIcon,
  shield: shieldIcon,
  book: bookIcon,
  clock: clockIcon,
  magic: magicSwirlIcon,
  lightning: flashIcon,
  check: checkThickIcon,
  x: closeThickIcon,
  trophy: trophyIcon,
  cart: cartIcon,
  question: helpCircleIcon,
  person: accountIcon,
  potion: potionBallIcon,
  crown: crownIcon,
  leaf: leafIcon,
  lock: lockIcon,
};

// Monster image mapping
const MONSTER_IMAGES: Record<string, string> = {
  "The Tutorial Imp": "monster-imp",
  "Gridiron Golem": "monster-golem",
  "Screen Specter": "monster-specter",
  "Meme Lord": "monster-meme",
  "Lab Phantom": "monster-phantom",
  "Chronicle Wraith": "monster-wraith",
  "Atlas Titan": "monster-titan",
  "The Omniscient": "monster-omniscient",
  // Sports course
  "Pigskin Phantom": "monster-golem",
  "Hardwood Haunter": "monster-golem",
  "Diamond Demon": "monster-golem",
  "Pitch Poltergeist": "monster-golem",
  "Ice Wraith": "monster-wraith",
  "Bunker Beast": "monster-golem",
  "The Champion": "monster-omniscient",
  // Entertainment course
  "Silver Screen Spirit": "monster-specter",
  "Streaming Shade": "monster-specter",
  "Grammy Ghost": "monster-specter",
  "Viral Vampire": "monster-meme",
  "Celebrity Specter": "monster-specter",
  "Oscar Oracle": "monster-titan",
  "The Superstar": "monster-omniscient",
  // Science course
  "Beaker Beast": "monster-phantom",
  "Quantum Quake": "monster-phantom",
  "DNA Demon": "monster-phantom",
  "Nebula Nightmare": "monster-phantom",
  "Electron Entity": "monster-phantom",
  "Einstein's Echo": "monster-titan",
  "The Professor": "monster-omniscient",
  // Forbidden Archives
  "The Forgotten One": "monster-wraith",
  "Void Scholar": "monster-phantom",
  "Memory Eater": "monster-specter",
  "Time Paradox": "monster-meme",
  "Lost Cartographer": "monster-titan",
  "Ghost of Champions": "monster-golem",
  "The Archivist": "monster-omniscient",
};

const CLASS_IMAGES: Record<PlayerClass, string> = {
  warrior: "class-warrior",
  paladin: "class-paladin",
  mage: "class-mage",
  rogue: "class-rogue",
};

// ============================================================================
// Components
// ============================================================================

function XpDisplay({ xp, small = false }: { xp: number; small?: boolean }) {
  return (
    <div className={`flex items-center gap-1 ${small ? "text-xs" : "text-sm"} text-game-warning`}>
      <Icon icon={starIcon} className={small ? "text-xs" : "text-sm"} />
      <span className="font-bold">{xp} XP</span>
    </div>
  );
}

function HealthBar({
  current,
  max,
  label,
  colorClass,
}: {
  current: number;
  max: number;
  label: string;
  colorClass: string;
}) {
  const percent = Math.max(0, Math.min(100, (current / max) * 100));

  return (
    <div className="w-full">
      <div className="flex justify-between text-xs text-game-text-muted mb-1">
        <span>{label}</span>
        <span>
          {current}/{max}
        </span>
      </div>
      <div className="h-4 bg-game-secondary rounded-full overflow-hidden">
        <motion.div
          className={`h-full ${colorClass} rounded-full`}
          initial={{ width: `${percent}%` }}
          animate={{ width: `${percent}%` }}
          transition={{ duration: 0.3, ease: "easeOut" }}
        />
      </div>
    </div>
  );
}

function MonsterDisplay({
  name,
  category,
  hp,
  maxHp,
}: {
  name: string;
  category: string;
  hp: number;
  maxHp: number;
}) {
  const getAsset = useAsset();
  const imageSlug = MONSTER_IMAGES[name] || "monster-imp";
  const monsterImage = getAsset(imageSlug);

  return (
    <motion.div
      className="flex flex-col items-center gap-3 p-4 bg-game-secondary rounded-xl"
      initial={{ scale: 0.8, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: "spring", damping: 15 }}
    >
      <div className="relative">
        {monsterImage ? (
          <Image src={monsterImage} fit="contain" borderRadius={8} className="w-24 h-24" />
        ) : (
          <div className="w-24 h-24 bg-game-primary rounded-lg flex items-center justify-center">
            <Icon icon={dragonHeadIcon} className="text-4xl text-game-text-muted" />
          </div>
        )}
        {hp <= maxHp * 0.25 && (
          <motion.div
            className="absolute -top-1 -right-1"
            animate={{ scale: [1, 1.2, 1] }}
            transition={{ repeat: Infinity, duration: 0.5 }}
          >
            <Icon icon={alertIcon} className="text-game-warning text-lg" />
          </motion.div>
        )}
      </div>

      <div className="text-center">
        <div className="font-bold text-game-text">{name}</div>
        <div className="text-xs text-game-text-muted capitalize">{category} Keeper</div>
      </div>

      <HealthBar current={hp} max={maxHp} label="HP" colorClass="bg-game-monster-hp" />
    </motion.div>
  );
}

function AbilityButton({
  playerClass,
  usesRemaining,
  battleCryActive,
  smokeBombActive,
  eliminatedOptionIndices,
  playerHp,
  playerMaxHp,
  onUse,
}: {
  playerClass: PlayerClass;
  usesRemaining: number;
  battleCryActive: boolean;
  smokeBombActive: boolean;
  eliminatedOptionIndices: number[];
  playerHp: number;
  playerMaxHp: number;
  onUse: () => void;
}) {
  const ability = CLASS_DATA[playerClass].ability;

  const canUse = (() => {
    if (usesRemaining <= 0) return false;
    switch (playerClass) {
      case "warrior":
        return !battleCryActive;
      case "paladin":
        return playerHp < playerMaxHp;
      case "mage":
        return eliminatedOptionIndices.length === 0;
      case "rogue":
        return !smokeBombActive;
      default:
        return false;
    }
  })();

  const isActive =
    (playerClass === "warrior" && battleCryActive) || (playerClass === "rogue" && smokeBombActive);

  return (
    <motion.button
      onClick={onUse}
      disabled={!canUse}
      className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-all
        ${
          canUse
            ? "bg-game-button text-game-contrast hover:bg-game-button/90"
            : isActive
              ? "bg-game-success/20 text-game-success border border-game-success"
              : "bg-game-secondary/50 text-game-text-muted"
        }`}
      whileTap={canUse ? { scale: 0.95 } : {}}
    >
      <Icon icon={ICON_MAP[ability.icon]} />
      <span>{ability.name}</span>
      <span className="text-xs opacity-70">({usesRemaining})</span>
      {isActive && (
        <motion.span
          animate={{ opacity: [1, 0.5, 1] }}
          transition={{ repeat: Infinity, duration: 1 }}
        >
          ✓
        </motion.span>
      )}
    </motion.button>
  );
}

function PlayerStats({
  hp,
  maxHp,
  playerClass,
  combo,
  monstersDefeated,
  abilityUsesRemaining,
  battleCryActive,
  smokeBombActive,
  eliminatedOptionIndices,
  onUseAbility,
  showAbility,
  xpEarnedThisRun,
  hasExtraLife,
  hasCritBoost,
  hasComboShield,
  hasXpBoost,
  extraLifeUsed,
  comboShieldUsed,
}: {
  hp: number;
  maxHp: number;
  playerClass: PlayerClass | null;
  combo: number;
  monstersDefeated: number;
  abilityUsesRemaining: number;
  battleCryActive: boolean;
  smokeBombActive: boolean;
  eliminatedOptionIndices: number[];
  onUseAbility: () => void;
  showAbility: boolean;
  xpEarnedThisRun: number;
  hasExtraLife: boolean;
  hasCritBoost: boolean;
  hasComboShield: boolean;
  hasXpBoost: boolean;
  extraLifeUsed: boolean;
  comboShieldUsed: boolean;
}) {
  const classInfo = playerClass ? CLASS_DATA[playerClass] : null;

  return (
    <div className="bg-game-secondary rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {classInfo && (
            <span className="text-sm font-medium text-game-text">{classInfo.name}</span>
          )}
          {!classInfo && <span className="text-sm text-game-text-muted">Adventurer</span>}
        </div>
        <div className="flex items-center gap-3 text-sm">
          <XpDisplay xp={xpEarnedThisRun} small />
          <div className="flex items-center gap-1">
            <Icon icon={skullIcon} className="text-game-text-muted" />
            <span className="text-game-text">{monstersDefeated}</span>
          </div>
          {combo > 0 && (
            <motion.div
              className="flex items-center gap-1 text-game-combo"
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
            >
              <Icon icon={fireIcon} />
              <span className="font-bold">{combo}x</span>
            </motion.div>
          )}
        </div>
      </div>

      <HealthBar current={hp} max={maxHp} label="Your HP" colorClass="bg-game-player-hp" />

      {/* Active buffs */}
      {(hasExtraLife || hasCritBoost || hasComboShield || hasXpBoost) && (
        <div className="flex flex-wrap gap-2">
          {hasExtraLife && !extraLifeUsed && (
            <span className="text-xs px-2 py-1 bg-game-warning/20 text-game-warning rounded-full">
              <Icon icon={heartIcon} className="inline mr-1" />
              Phoenix
            </span>
          )}
          {hasCritBoost && (
            <span className="text-xs px-2 py-1 bg-game-critical/20 text-game-critical rounded-full">
              <Icon icon={clockIcon} className="inline mr-1" />
              12s Crit
            </span>
          )}
          {hasComboShield && !comboShieldUsed && (
            <span className="text-xs px-2 py-1 bg-game-success/20 text-game-success rounded-full">
              <Icon icon={shieldIcon} className="inline mr-1" />
              Shield
            </span>
          )}
          {hasXpBoost && (
            <span className="text-xs px-2 py-1 bg-game-warning/20 text-game-warning rounded-full">
              <Icon icon={bookIcon} className="inline mr-1" />
              +50% XP
            </span>
          )}
        </div>
      )}

      {playerClass && showAbility && (
        <AbilityButton
          playerClass={playerClass}
          usesRemaining={abilityUsesRemaining}
          battleCryActive={battleCryActive}
          smokeBombActive={smokeBombActive}
          eliminatedOptionIndices={eliminatedOptionIndices}
          playerHp={hp}
          playerMaxHp={maxHp}
          onUse={onUseAbility}
        />
      )}

      {classInfo && (
        <div className="text-xs text-game-text-muted">
          <Icon icon={magicSwirlIcon} className="inline mr-1" />
          {classInfo.specialAbility}
        </div>
      )}
    </div>
  );
}

function QuestionDisplay({
  question,
  options,
  onAnswer,
  disabled,
  questionStartedAt,
  eliminatedOptionIndices,
  battleCryActive,
  hasCritBoost,
}: {
  question: string;
  options: string[];
  onAnswer: (index: number) => void;
  disabled: boolean;
  questionStartedAt: number | null;
  eliminatedOptionIndices: number[];
  battleCryActive: boolean;
  hasCritBoost: boolean;
}) {
  const [elapsed, setElapsed] = React.useState(0);

  React.useEffect(() => {
    if (!questionStartedAt) return;
    const interval = setInterval(() => {
      setElapsed(Math.floor((Date.now() - questionStartedAt) / 1000));
    }, 100);
    return () => clearInterval(interval);
  }, [questionStartedAt]);

  const critWindow = hasCritBoost ? 12 : 7;
  const isCriticalWindow = elapsed < critWindow || battleCryActive;

  return (
    <div className="space-y-4">
      <div className="bg-game-secondary rounded-xl p-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs text-game-text-muted">Question</span>
          {questionStartedAt && (
            <motion.span
              className={`text-sm font-mono ${isCriticalWindow ? "text-game-critical font-bold" : "text-game-text-muted"}`}
              animate={isCriticalWindow ? { scale: [1, 1.1, 1] } : {}}
              transition={{ repeat: Infinity, duration: 0.5 }}
            >
              {isCriticalWindow && <Icon icon={flashIcon} className="inline mr-1" />}
              {elapsed}s
            </motion.span>
          )}
        </div>
        <p className="text-game-text font-medium">{question}</p>
      </div>

      <div className="grid grid-cols-1 gap-2">
        {options.map((option, index) => {
          const isEliminated = eliminatedOptionIndices.includes(index);

          if (isEliminated) {
            return (
              <motion.div
                key={index}
                className="relative h-auto py-3 px-4 rounded-md border border-game-error/50 bg-game-error/10"
                initial={{ opacity: 1 }}
                animate={{ opacity: 0.5 }}
              >
                <span className="font-bold text-game-error/50 mr-2">
                  {String.fromCharCode(65 + index)}.
                </span>
                <span className="line-through text-game-error/50">{option}</span>
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-game-error text-xs">
                  ✗ Eliminated
                </span>
              </motion.div>
            );
          }

          return (
            <Button
              key={index}
              onClick={() => onAnswer(index)}
              disabled={disabled}
              variant="outline"
              className="justify-start text-left h-auto py-3 px-4"
            >
              <span className="font-bold text-game-text-muted mr-2">
                {String.fromCharCode(65 + index)}.
              </span>
              {option}
            </Button>
          );
        })}
      </div>
    </div>
  );
}

function FeedbackDisplay({
  correct,
  damageResult,
  playerDamageTaken,
  onContinue,
  options,
  correctAnswerIndex,
}: {
  correct: boolean;
  damageResult: DamageResult | null;
  playerDamageTaken: number | null;
  onContinue: () => void;
  options: string[] | null;
  correctAnswerIndex: number | null;
}) {
  return (
    <motion.div
      className="space-y-4"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
    >
      {correct && damageResult && (
        <div className="bg-game-success/20 border border-game-success rounded-xl p-4 text-center">
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: "spring", damping: 10 }}
          >
            <Icon icon={checkThickIcon} className="text-4xl text-game-success mb-2" />
          </motion.div>
          <div className="text-game-success font-bold text-lg mb-2">Correct!</div>
          <div className="space-y-1 text-sm">
            <div className="flex flex-wrap justify-center gap-x-4 gap-y-1">
              <span className="text-game-text-muted">Base: {damageResult.baseDamage}</span>
              {damageResult.comboBonus > 0 && (
                <span className="text-game-combo">Combo: +{damageResult.comboBonus}</span>
              )}
              {damageResult.classBonus !== 0 && (
                <span
                  className={damageResult.classBonus > 0 ? "text-game-success" : "text-game-error"}
                >
                  Class: {damageResult.classBonus > 0 ? "+" : ""}
                  {damageResult.classBonus}
                </span>
              )}
              {damageResult.rageBonus > 0 && (
                <span className="text-game-error font-bold">
                  🔥 Rage: +{damageResult.rageBonus}
                </span>
              )}
            </div>
            {damageResult.isCritical && (
              <motion.div
                className="text-game-critical font-bold"
                animate={{ scale: [1, 1.1, 1] }}
                transition={{ repeat: 3, duration: 0.2 }}
              >
                {damageResult.wasBattleCry ? "⚔️ BATTLE CRY" : "⚡"} CRITICAL HIT! x
                {damageResult.criticalMultiplier}
              </motion.div>
            )}
            <div className="text-game-text font-bold text-xl">
              {damageResult.totalDamage} Damage!
            </div>
            {damageResult.healed && damageResult.healed > 0 && (
              <div className="text-game-player-hp">
                <Icon icon={heartIcon} className="inline mr-1" />
                Healed {damageResult.healed} HP
              </div>
            )}
            {damageResult.manaSurge && (
              <div className="text-game-accent">
                <Icon icon={magicSwirlIcon} className="inline mr-1" />
                +1 Premonition!
              </div>
            )}
          </div>
        </div>
      )}

      {!correct && playerDamageTaken !== null && (
        <div className="bg-game-error/20 border border-game-error rounded-xl p-4 text-center">
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1, rotate: [0, -10, 10, 0] }}
            transition={{ type: "spring", damping: 10 }}
          >
            <Icon icon={closeThickIcon} className="text-4xl text-game-error mb-2" />
          </motion.div>
          <div className="text-game-error font-bold text-lg mb-2">Wrong!</div>
          {playerDamageTaken > 0 ? (
            <>
              <div className="text-game-text">
                You took <span className="text-game-error font-bold">{playerDamageTaken}</span>{" "}
                damage!
              </div>
              <div className="text-game-text-muted text-sm">Combo reset</div>
            </>
          ) : (
            <div className="text-game-success">
              <Icon icon={cloudIcon} className="inline mr-1" />
              Smoke Bomb absorbed the hit!
            </div>
          )}

          {/* Show correct answer */}
          {options && correctAnswerIndex !== null && (
            <div className="mt-4 pt-3 border-t border-game-error/30">
              <div className="text-game-text-muted text-xs mb-2">Correct answer:</div>
              <div className="bg-game-success/20 border border-game-success rounded-lg px-3 py-2 text-game-success font-medium">
                <Icon icon={checkThickIcon} className="inline mr-2" />
                {String.fromCharCode(65 + correctAnswerIndex)}. {options[correctAnswerIndex]}
              </div>
            </div>
          )}
        </div>
      )}

      <Button onClick={onContinue} className="w-full">
        Continue
      </Button>
    </motion.div>
  );
}

function StartScreen({
  xp,
  onStartTutorial,
  onSkipTutorial,
  onOpenShop,
  onOpenHowToPlay,
  onOpenAchievements,
  showShopButton,
  achievementCount,
}: {
  xp: number;
  onStartTutorial: () => void;
  onSkipTutorial: () => void;
  onOpenShop: () => void;
  onOpenHowToPlay: () => void;
  onOpenAchievements: () => void;
  showShopButton: boolean;
  achievementCount: number;
}) {
  const getAsset = useAsset();
  const impImage = getAsset("monster-imp");

  return (
    <div className="flex flex-col h-full p-4 items-center justify-center">
      <motion.div
        className="text-center space-y-6 max-w-sm"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <div className="space-y-2">
          <h1 className="text-2xl font-bold text-game-text">Knowledge Keepers</h1>
          <p className="text-game-text-muted">Battle 7 mythical Keepers of Knowledge!</p>
        </div>

        {xp > 0 && <XpDisplay xp={xp} />}

        {impImage && (
          <motion.img
            src={impImage}
            alt="Tutorial Imp"
            className="w-32 h-32 mx-auto object-contain"
            animate={{ y: [0, -8, 0] }}
            transition={{ repeat: Infinity, duration: 2, ease: "easeInOut" }}
          />
        )}

        <div className="space-y-3">
          {showShopButton && (
            <Button onClick={onOpenShop} variant="outline" className="w-full">
              <Icon icon={cartIcon} className="mr-2" />
              Shop
            </Button>
          )}

          <Button onClick={onOpenAchievements} variant="outline" className="w-full">
            <Icon icon={trophyIcon} className="mr-2" />
            Achievements
            {achievementCount > 0 && (
              <span className="ml-2 text-xs bg-game-success text-game-background px-2 py-0.5 rounded-full">
                {achievementCount}
              </span>
            )}
          </Button>

          <Button onClick={onOpenHowToPlay} variant="outline" className="w-full">
            <Icon icon={bookIcon} className="mr-2" />
            How to Play
          </Button>

          <Button onClick={onStartTutorial} variant="outline" className="w-full">
            <Icon icon={helpCircleIcon} className="mr-2" />
            Play Tutorial
          </Button>

          <Button onClick={onSkipTutorial} className="w-full">
            <Icon icon={broadswordIcon} className="mr-2" />
            Start Battle
          </Button>
        </div>
      </motion.div>
    </div>
  );
}

function ShopScreen({
  xp,
  consumables,
  unlockedCourses,
  onBuyItem,
  onClose,
}: {
  xp: number;
  consumables: { extraLife: number; critBoost: number; comboShield: number; xpBoost: number };
  unlockedCourses: CourseId[];
  onBuyItem: (itemId: ShopItemId) => void;
  onClose: () => void;
}) {
  return (
    <div className="flex flex-col h-full p-4">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-bold text-game-text">Shop</h2>
        <XpDisplay xp={xp} />
      </div>

      <div className="flex-1 overflow-y-auto space-y-3">
        {SHOP_ITEMS.map((item) => {
          // Check if already unlocked (for courses)
          if (item.type === "course") {
            const courseId = item.id.replace("course_", "") as CourseId;
            if (unlockedCourses.includes(courseId)) return null;
          }

          const canAfford = xp >= item.price;
          const owned = (() => {
            switch (item.id) {
              case "extra_life":
                return consumables.extraLife;
              case "crit_boost":
                return consumables.critBoost;
              case "combo_shield":
                return consumables.comboShield;
              case "xp_boost":
                return consumables.xpBoost;
              default:
                return 0;
            }
          })();

          return (
            <motion.button
              key={item.id}
              onClick={() => canAfford && onBuyItem(item.id)}
              disabled={!canAfford}
              className={`w-full p-4 rounded-xl text-left transition-all ${
                canAfford
                  ? "bg-game-secondary hover:bg-game-secondary/80"
                  : "bg-game-secondary/50 opacity-60"
              }`}
              whileTap={canAfford ? { scale: 0.98 } : {}}
            >
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 bg-game-primary rounded-lg flex items-center justify-center">
                  <Icon icon={ICON_MAP[item.icon]} className="text-xl text-game-contrast" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-game-text">{item.name}</span>
                    <span
                      className={`text-sm font-bold ${canAfford ? "text-game-warning" : "text-game-text-muted"}`}
                    >
                      {item.price} XP
                    </span>
                  </div>
                  <p className="text-sm text-game-text-muted">{item.description}</p>
                  {owned > 0 && <span className="text-xs text-game-success">Owned: {owned}</span>}
                </div>
              </div>
            </motion.button>
          );
        })}
      </div>

      <Button onClick={onClose} variant="outline" className="mt-4">
        Back
      </Button>
    </div>
  );
}

function CourseSelectionScreen({
  unlockedCourses,
  onSelectCourse,
}: {
  unlockedCourses: CourseId[];
  onSelectCourse: (courseId: CourseId) => void;
}) {
  return (
    <div className="flex flex-col h-full p-4">
      <div className="text-center mb-6">
        <h2 className="text-xl font-bold text-game-text mb-2">Choose Your Course</h2>
        <p className="text-sm text-game-text-muted">Each course has unique monsters and themes!</p>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto">
        {unlockedCourses.map((courseId) => {
          const course = COURSES[courseId];
          if (!course) return null;

          return (
            <motion.button
              key={courseId}
              onClick={() => onSelectCourse(courseId)}
              className="w-full p-4 bg-game-secondary rounded-xl text-left"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-game-primary rounded-lg flex items-center justify-center">
                  <Icon icon={ICON_MAP[course.icon]} className="text-2xl text-game-contrast" />
                </div>
                <div>
                  <div className="font-bold text-game-text">{course.name}</div>
                  <div className="text-sm text-game-text-muted">{course.description}</div>
                </div>
              </div>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}

function DifficultySelectionScreen({ onSelect }: { onSelect: (d: Difficulty) => void }) {
  const difficulties: Difficulty[] = ["easy", "medium", "hard", "all-knowing"];

  const getColorClass = (d: Difficulty) => {
    switch (d) {
      case "easy":
        return "bg-game-success";
      case "medium":
        return "bg-game-warning";
      case "hard":
        return "bg-game-error";
      case "all-knowing":
        return "bg-purple-600";
    }
  };

  return (
    <div className="flex flex-col h-full p-4">
      <div className="text-center mb-6">
        <h2 className="text-xl font-bold text-game-text mb-2">Select Difficulty</h2>
        <p className="text-sm text-game-text-muted">Harder difficulties give more XP!</p>
      </div>

      <div className="flex-1 space-y-3">
        {difficulties.map((d) => {
          const info = DIFFICULTY_DATA[d];
          return (
            <motion.button
              key={d}
              onClick={() => onSelect(d)}
              className="w-full p-4 bg-game-secondary rounded-xl text-left"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              <div className="flex items-center gap-3">
                <div
                  className={`w-12 h-12 ${getColorClass(d)} rounded-lg flex items-center justify-center`}
                >
                  <Icon icon={ICON_MAP[info.icon]} className="text-2xl text-game-contrast" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-game-text">{info.name}</span>
                    <span
                      className={`text-sm font-bold ${info.xpMultiplier >= 1 ? "text-game-success" : "text-game-error"}`}
                    >
                      {info.xpMultiplier}x XP
                    </span>
                  </div>
                  <div className="text-sm text-game-text-muted">{info.description}</div>
                </div>
              </div>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}

function ClassSelectionScreen({ onSelect }: { onSelect: (pc: PlayerClass) => void }) {
  const getAsset = useAsset();
  const classes: PlayerClass[] = ["warrior", "paladin", "mage", "rogue"];

  return (
    <div className="flex flex-col h-full p-4">
      <div className="text-center mb-6">
        <h2 className="text-xl font-bold text-game-text mb-2">Choose Your Class</h2>
      </div>

      <div className="flex-1 grid grid-cols-2 gap-3">
        {classes.map((pc) => {
          const info = CLASS_DATA[pc];
          const image = getAsset(CLASS_IMAGES[pc]);

          return (
            <motion.button
              key={pc}
              onClick={() => onSelect(pc)}
              className="bg-game-secondary rounded-xl p-3 flex flex-col items-center text-center"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              {image ? (
                <Image src={image} fit="contain" borderRadius={8} className="w-16 h-16 mb-2" />
              ) : (
                <div className="w-16 h-16 bg-game-primary rounded-lg flex items-center justify-center mb-2">
                  <Icon icon={accountIcon} className="text-2xl text-game-text-muted" />
                </div>
              )}
              <div className="font-bold text-game-text">{info.name}</div>
              <div className="text-xs text-game-text-muted mb-2">{info.description}</div>
              <div className="text-xs space-y-1 w-full">
                <div className="flex justify-between">
                  <span className="text-game-text-muted">HP:</span>
                  <span className="text-game-text">{info.maxHp}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-game-text-muted">DMG:</span>
                  <span className="text-game-text">{info.baseDamage}</span>
                </div>
                <div className="text-game-success text-xs">Strong: {info.strongCategory}</div>
                <div className="text-game-error text-xs">Weak: {info.weakCategory}</div>
                <div className="text-game-accent text-xs mt-1 pt-1 border-t border-game-border">
                  <Icon icon={ICON_MAP[info.ability.icon]} className="inline mr-1" />
                  {info.ability.name} ({info.ability.maxUses}x)
                </div>
              </div>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}

function AchievementsScreen({
  achievements,
  onClose,
}: {
  achievements: AchievementId[];
  onClose: () => void;
}) {
  const unlockedCount = achievements.length;
  const totalCount = ACHIEVEMENTS.filter((a) => !a.secret).length;

  return (
    <div className="flex flex-col h-full p-4">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-bold text-game-text">Achievements</h2>
        <span className="text-sm text-game-text-muted">
          {unlockedCount}/{totalCount}
        </span>
      </div>

      <div className="flex-1 overflow-y-auto space-y-2">
        {ACHIEVEMENTS.map((achievement) => {
          const isUnlocked = achievements.includes(achievement.id);
          // Hide secret achievements that aren't unlocked
          if (achievement.secret && !isUnlocked) return null;

          return (
            <motion.div
              key={achievement.id}
              className={`p-3 rounded-xl flex items-center gap-3 ${
                isUnlocked
                  ? "bg-game-success/20 border border-game-success"
                  : "bg-game-secondary/50 opacity-60"
              }`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <div
                className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                  isUnlocked
                    ? "bg-game-success text-game-background"
                    : "bg-game-secondary text-game-text-muted"
                }`}
              >
                <Icon
                  icon={isUnlocked ? ICON_MAP[achievement.icon] : lockIcon}
                  className="text-xl"
                />
              </div>
              <div className="flex-1">
                <div
                  className={`font-bold ${isUnlocked ? "text-game-text" : "text-game-text-muted"}`}
                >
                  {achievement.name}
                </div>
                <div className="text-xs text-game-text-muted">{achievement.description}</div>
              </div>
              {isUnlocked && <Icon icon={checkThickIcon} className="text-game-success" />}
            </motion.div>
          );
        })}
      </div>

      <Button onClick={onClose} variant="outline" className="mt-4">
        Back
      </Button>
    </div>
  );
}

function HowToPlayScreen({ onClose }: { onClose: () => void }) {
  return (
    <div className="flex flex-col h-full p-4">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-bold text-game-text">How to Play</h2>
      </div>

      <div className="flex-1 overflow-y-auto space-y-4 text-sm">
        {/* Combat */}
        <div className="bg-game-secondary rounded-xl p-4">
          <h3 className="font-bold text-game-text mb-2 flex items-center gap-2">
            <Icon icon={broadswordIcon} className="text-game-accent" /> Combat
          </h3>
          <ul className="space-y-1 text-game-text-muted">
            <li>• Answer trivia questions to damage monsters</li>
            <li>• Wrong answers deal damage to YOU</li>
            <li>• Defeat all 7 Keepers to win!</li>
          </ul>
        </div>

        {/* Critical Hits */}
        <div className="bg-game-secondary rounded-xl p-4">
          <h3 className="font-bold text-game-text mb-2 flex items-center gap-2">
            <Icon icon={flashIcon} className="text-game-critical" /> Critical Hits
          </h3>
          <ul className="space-y-1 text-game-text-muted">
            <li>
              • Answer within <span className="text-game-critical font-bold">7 seconds</span> for 2x
              damage!
            </li>
            <li>• The timer glows yellow during the crit window</li>
            <li>• Time Dilation power-up extends this to 12 seconds</li>
          </ul>
        </div>

        {/* Combos */}
        <div className="bg-game-secondary rounded-xl p-4">
          <h3 className="font-bold text-game-text mb-2 flex items-center gap-2">
            <Icon icon={fireIcon} className="text-game-combo" /> Combos
          </h3>
          <ul className="space-y-1 text-game-text-muted">
            <li>• Consecutive correct answers build your combo</li>
            <li>• Higher combos = more bonus damage</li>
            <li>• Wrong answers reset your combo to 0</li>
          </ul>
        </div>

        {/* Classes */}
        <div className="bg-game-secondary rounded-xl p-4">
          <h3 className="font-bold text-game-text mb-2 flex items-center gap-2">
            <Icon icon={accountIcon} className="text-game-success" /> Classes
          </h3>
          <ul className="space-y-1 text-game-text-muted">
            <li>
              • <span className="text-game-text font-medium">Warrior:</span> High HP, Battle Cry
              ability
            </li>
            <li>
              • <span className="text-game-text font-medium">Paladin:</span> Healing powers, Lay on
              Hands
            </li>
            <li>
              • <span className="text-game-text font-medium">Mage:</span> High damage, 50/50
              Premonition
            </li>
            <li>
              • <span className="text-game-text font-medium">Rogue:</span> Fast combos, Smoke Bomb
            </li>
            <li>• Each class is strong vs one category, weak vs another</li>
          </ul>
        </div>

        {/* XP & Shop */}
        <div className="bg-game-secondary rounded-xl p-4">
          <h3 className="font-bold text-game-text mb-2 flex items-center gap-2">
            <Icon icon={starIcon} className="text-game-warning" /> XP & Shop
          </h3>
          <ul className="space-y-1 text-game-text-muted">
            <li>• Earn XP from correct answers, crits, and combos</li>
            <li>• XP persists between runs</li>
            <li>• Spend XP on power-ups and new courses</li>
            <li>• Power-ups activate automatically next run</li>
          </ul>
        </div>

        {/* Courses */}
        <div className="bg-game-secondary rounded-xl p-4">
          <h3 className="font-bold text-game-text mb-2 flex items-center gap-2">
            <Icon icon={trophyIcon} className="text-game-accent" /> Courses
          </h3>
          <ul className="space-y-1 text-game-text-muted">
            <li>
              • <span className="text-game-text font-medium">The Gauntlet:</span> All categories
              (free)
            </li>
            <li>
              • <span className="text-game-text font-medium">Sports Arena:</span> Football,
              basketball, etc.
            </li>
            <li>
              • <span className="text-game-text font-medium">Hollywood Studio:</span> Movies, TV,
              music
            </li>
            <li>
              • <span className="text-game-text font-medium">Science Lab:</span> Biology, physics,
              space
            </li>
          </ul>
        </div>
      </div>

      <Button onClick={onClose} variant="outline" className="mt-4">
        Back
      </Button>
    </div>
  );
}

function RevivePrompt({ onRevive }: { onRevive: () => void }) {
  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-center justify-center bg-game-overlay p-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
    >
      <motion.div
        className="bg-game-background rounded-xl p-6 text-center max-w-sm"
        initial={{ scale: 0.9 }}
        animate={{ scale: 1 }}
      >
        <motion.div animate={{ scale: [1, 1.2, 1] }} transition={{ repeat: Infinity, duration: 1 }}>
          <Icon icon={heartIcon} className="text-5xl text-game-warning mb-4" />
        </motion.div>
        <h3 className="text-xl font-bold text-game-text mb-2">You Fell!</h3>
        <p className="text-game-text-muted mb-4">
          Use your Phoenix Feather to rise again with 50% HP?
        </p>
        <Button onClick={onRevive} className="w-full">
          <Icon icon={fireIcon} className="mr-2" />
          Rise from the Ashes!
        </Button>
      </motion.div>
    </motion.div>
  );
}

// ============================================================================
// Main Game Component
// ============================================================================

function KnowledgeKeepersGame() {
  const { state } = useGameState<KnowledgeKeepersClientState>();
  const action = useAction<BattleAction>();
  const allActions = useAllActions<BattleAction>();

  const answerActions = allActions.filter((a) => a.name === "answer");
  const classActions = allActions.filter((a) => a.name === "selectClass");
  const courseActions = allActions.filter((a) => a.name === "selectCourse");
  const difficultyActions = allActions.filter((a) => a.name === "selectDifficulty");
  const abilityAction = allActions.find((a) => a.name === "useAbility");
  const hasStartActions = allActions.some(
    (a) => a.name === "startTutorial" || a.name === "skipTutorial",
  );
  const hasShopActions = allActions.some(
    (a) => a.name === "openShop" || a.name === "closeShop" || a.name === "buyItem",
  );
  const hasReviveAction = allActions.some((a) => a.name === "useRevive");

  const handleAnswer = React.useCallback(
    async (index: number) => {
      await action("answer", { index });
    },
    [action],
  );
  const handleContinue = React.useCallback(async () => {
    await action("continue");
  }, [action]);
  const handleSelectClass = React.useCallback(
    async (pc: PlayerClass) => {
      await action("selectClass", { playerClass: pc });
    },
    [action],
  );
  const handleSelectCourse = React.useCallback(
    async (courseId: CourseId) => {
      await action("selectCourse", { courseId });
    },
    [action],
  );
  const handleSelectDifficulty = React.useCallback(
    async (difficulty: Difficulty) => {
      await action("selectDifficulty", { difficulty });
    },
    [action],
  );
  const handleUseAbility = React.useCallback(async () => {
    await action("useAbility");
  }, [action]);
  const handleStartTutorial = React.useCallback(async () => {
    await action("startTutorial");
  }, [action]);
  const handleSkipTutorial = React.useCallback(async () => {
    await action("skipTutorial");
  }, [action]);
  const handleOpenShop = React.useCallback(async () => {
    await action("openShop");
  }, [action]);
  const handleCloseShop = React.useCallback(async () => {
    await action("closeShop");
  }, [action]);
  const handleOpenHowToPlay = React.useCallback(async () => {
    await action("openHowToPlay");
  }, [action]);
  const handleCloseHowToPlay = React.useCallback(async () => {
    await action("closeHowToPlay");
  }, [action]);
  const handleOpenAchievements = React.useCallback(async () => {
    await action("openAchievements");
  }, [action]);
  const handleCloseAchievements = React.useCallback(async () => {
    await action("closeAchievements");
  }, [action]);
  const handleBuyItem = React.useCallback(
    async (itemId: ShopItemId) => {
      await action("buyItem", { itemId });
    },
    [action],
  );
  const handleRevive = React.useCallback(async () => {
    await action("useRevive");
  }, [action]);

  // Revive prompt
  if (state.showRevivePrompt && hasReviveAction) {
    return (
      <GameShell>
        <RevivePrompt onRevive={handleRevive} />
      </GameShell>
    );
  }

  // Achievements screen
  if (state.showAchievements) {
    return (
      <GameShell>
        <AchievementsScreen achievements={state.achievements} onClose={handleCloseAchievements} />
      </GameShell>
    );
  }

  // How to Play screen
  if (state.showHowToPlay) {
    return (
      <GameShell>
        <HowToPlayScreen onClose={handleCloseHowToPlay} />
      </GameShell>
    );
  }

  // Shop screen
  if (state.showShop && hasShopActions) {
    return (
      <GameShell>
        <ShopScreen
          xp={state.xp}
          consumables={state.consumables}
          unlockedCourses={state.unlockedCourses}
          onBuyItem={handleBuyItem}
          onClose={handleCloseShop}
        />
      </GameShell>
    );
  }

  // Start/Tutorial choice screen
  if (state.showTutorialChoice && hasStartActions) {
    return (
      <GameShell>
        <StartScreen
          xp={state.xp}
          onStartTutorial={handleStartTutorial}
          onSkipTutorial={handleSkipTutorial}
          onOpenShop={handleOpenShop}
          onOpenHowToPlay={handleOpenHowToPlay}
          onOpenAchievements={handleOpenAchievements}
          showShopButton={state.xp > 0 || state.totalXpEarned > 0}
          achievementCount={state.achievements.length}
        />
      </GameShell>
    );
  }

  // Course selection screen
  if (state.showCourseSelection && courseActions.length > 0) {
    return (
      <GameShell>
        <CourseSelectionScreen
          unlockedCourses={state.unlockedCourses}
          onSelectCourse={handleSelectCourse}
        />
      </GameShell>
    );
  }

  // Difficulty selection screen
  if (state.showDifficultySelection && difficultyActions.length > 0) {
    return (
      <GameShell>
        <DifficultySelectionScreen onSelect={handleSelectDifficulty} />
      </GameShell>
    );
  }

  // Class selection screen
  if (state.showClassSelection && classActions.length > 0) {
    return (
      <GameShell>
        <ClassSelectionScreen onSelect={handleSelectClass} />
      </GameShell>
    );
  }

  // Loading state
  if (!state.monster || !state.question) {
    return (
      <GameShell>
        <div className="flex flex-col h-full items-center justify-center gap-3">
          <div className="w-8 h-8 border-4 border-game-primary border-t-transparent rounded-full animate-spin" />
          <span className="text-game-text-muted">Summoning a challenger...</span>
        </div>
      </GameShell>
    );
  }

  // Battle screen
  return (
    <GameShell
      headerContent={
        <div className="flex items-center gap-2 text-game-contrast">
          {state.inTutorial ? (
            <span className="font-medium">Tutorial</span>
          ) : (
            <>
              <Icon icon={skullIcon} className="text-game-contrast/70" />
              <span className="font-medium">{state.monstersDefeated}/7</span>
            </>
          )}
          {state.combo > 0 && (
            <span className="ml-2 text-game-combo font-bold">{state.combo}x</span>
          )}
        </div>
      }
    >
      <div className="flex flex-col h-full p-4 gap-4 overflow-auto">
        <MonsterDisplay
          name={state.monster.name}
          category={state.monster.category}
          hp={state.monster.hp}
          maxHp={state.monster.maxHp}
        />

        <PlayerStats
          hp={state.playerHp}
          maxHp={state.playerMaxHp}
          playerClass={state.playerClass}
          combo={state.combo}
          monstersDefeated={state.monstersDefeated}
          abilityUsesRemaining={state.abilityUsesRemaining}
          battleCryActive={state.battleCryActive}
          smokeBombActive={state.smokeBombActive}
          eliminatedOptionIndices={state.eliminatedOptionIndices}
          onUseAbility={handleUseAbility}
          showAbility={state.lastAnswerCorrect === null && !!abilityAction}
          xpEarnedThisRun={state.xpEarnedThisRun}
          hasExtraLife={state.hasExtraLife}
          hasCritBoost={state.hasCritBoost}
          hasComboShield={state.hasComboShield}
          hasXpBoost={state.hasXpBoost}
          extraLifeUsed={state.extraLifeUsed}
          comboShieldUsed={state.comboShieldUsed}
        />

        <AnimatePresence mode="wait">
          {state.lastAnswerCorrect === null && answerActions.length > 0 ? (
            <motion.div
              key="question"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <QuestionDisplay
                question={state.question}
                options={state.options ?? []}
                onAnswer={handleAnswer}
                disabled={answerActions.length === 0}
                questionStartedAt={state.questionStartedAt}
                eliminatedOptionIndices={state.eliminatedOptionIndices}
                battleCryActive={state.battleCryActive}
                hasCritBoost={state.hasCritBoost}
              />
            </motion.div>
          ) : (
            <motion.div
              key="feedback"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <FeedbackDisplay
                correct={state.lastAnswerCorrect ?? false}
                damageResult={state.lastDamageResult}
                playerDamageTaken={state.playerDamageTaken}
                onContinue={handleContinue}
                options={state.options}
                correctAnswerIndex={state.correctAnswerIndex}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </GameShell>
  );
}

export default KnowledgeKeepersGame;
