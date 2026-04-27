import type { Kysely } from "kysely";
import type { Database } from "../database";

interface AssetSetItem {
  slug: string;
  filePath: string;
}

interface AssetSet {
  id: number;
  name: string;
  basePrefix: string;
  items: AssetSetItem[];
}

export class AssetSetRepository {
  private database: Kysely<Database>;

  constructor(database: Kysely<Database>) {
    this.database = database;
  }

  // Hardcoded asset sets
  // Later: this will query from asset_sets and asset_set_items tables

  private STANDARD_PLAYING_CARDS: AssetSet = {
    id: 1,
    name: "Standard Playing Cards",
    basePrefix: "generic_playing_cards",
    items: [
      // Clubs
      { slug: "2-clubs", filePath: "2C.jpg" },
      { slug: "3-clubs", filePath: "3C.jpg" },
      { slug: "4-clubs", filePath: "4C.jpg" },
      { slug: "5-clubs", filePath: "5C.jpg" },
      { slug: "6-clubs", filePath: "6C.jpg" },
      { slug: "7-clubs", filePath: "7C.jpg" },
      { slug: "8-clubs", filePath: "8C.jpg" },
      { slug: "9-clubs", filePath: "9C.jpg" },
      { slug: "10-clubs", filePath: "10C.jpg" },
      { slug: "j-clubs", filePath: "JC.jpg" },
      { slug: "q-clubs", filePath: "QC.jpg" },
      { slug: "k-clubs", filePath: "KC.jpg" },
      { slug: "a-clubs", filePath: "AC.jpg" },

      // Diamonds
      { slug: "2-diamonds", filePath: "2D.jpg" },
      { slug: "3-diamonds", filePath: "3D.jpg" },
      { slug: "4-diamonds", filePath: "4D.jpg" },
      { slug: "5-diamonds", filePath: "5D.jpg" },
      { slug: "6-diamonds", filePath: "6D.jpg" },
      { slug: "7-diamonds", filePath: "7D.jpg" },
      { slug: "8-diamonds", filePath: "8D.jpg" },
      { slug: "9-diamonds", filePath: "9D.jpg" },
      { slug: "10-diamonds", filePath: "10D.jpg" },
      { slug: "j-diamonds", filePath: "JD.jpg" },
      { slug: "q-diamonds", filePath: "QD.jpg" },
      { slug: "k-diamonds", filePath: "KD.jpg" },
      { slug: "a-diamonds", filePath: "AD.jpg" },

      // Hearts
      { slug: "2-hearts", filePath: "2H.jpg" },
      { slug: "3-hearts", filePath: "3H.jpg" },
      { slug: "4-hearts", filePath: "4H.jpg" },
      { slug: "5-hearts", filePath: "5H.jpg" },
      { slug: "6-hearts", filePath: "6H.jpg" },
      { slug: "7-hearts", filePath: "7H.jpg" },
      { slug: "8-hearts", filePath: "8H.jpg" },
      { slug: "9-hearts", filePath: "9H.jpg" },
      { slug: "10-hearts", filePath: "10H.jpg" },
      { slug: "j-hearts", filePath: "JH.jpg" },
      { slug: "q-hearts", filePath: "QH.jpg" },
      { slug: "k-hearts", filePath: "KH.jpg" },
      { slug: "a-hearts", filePath: "AH.jpg" },

      // Spades
      { slug: "2-spades", filePath: "2S.jpg" },
      { slug: "3-spades", filePath: "3S.jpg" },
      { slug: "4-spades", filePath: "4S.jpg" },
      { slug: "5-spades", filePath: "5S.jpg" },
      { slug: "6-spades", filePath: "6S.jpg" },
      { slug: "7-spades", filePath: "7S.jpg" },
      { slug: "8-spades", filePath: "8S.jpg" },
      { slug: "9-spades", filePath: "9S.jpg" },
      { slug: "10-spades", filePath: "10S.jpg" },
      { slug: "j-spades", filePath: "JS.jpg" },
      { slug: "q-spades", filePath: "QS.jpg" },
      { slug: "k-spades", filePath: "KS.jpg" },
      { slug: "a-spades", filePath: "AS.jpg" },

      // Card back
      { slug: "card-back", filePath: "card-back.jpg" },
    ],
  };

  private SURVEY_SAYS_SOUNDS: AssetSet = {
    id: 2,
    name: "Survey Says Sounds",
    basePrefix: "survey_says_sounds",
    items: [
      { slug: "chime-sound", filePath: "chime-sound.m4a" },
      { slug: "buzz-sound", filePath: "buzz-sound.m4a" },
    ],
  };

  private LOVE_LETTER_CARDS: AssetSet = {
    id: 2,
    name: "Love Letter Cards",
    basePrefix: "love_letter",
    items: [
      { slug: "guard", filePath: "guard.jpg" },
      { slug: "priest", filePath: "priest.jpg" },
      { slug: "baron", filePath: "baron.jpg" },
      { slug: "handmaid", filePath: "handmaid.jpg" },
      { slug: "prince", filePath: "prince.jpg" },
      { slug: "king", filePath: "king.jpg" },
      { slug: "countess", filePath: "countess.jpg" },
      { slug: "princess", filePath: "princess.jpg" },
      { slug: "card-back", filePath: "card-back.jpg" },
      { slug: "token", filePath: "token.jpg" },
    ],
  };

  private MONSTER_CLASH_CARDS: AssetSet = {
    id: 3,
    name: "Monster Clash Cards",
    basePrefix: "monster_clash",
    items: [
      // Fire Monsters (4)
      { slug: "fire-imp", filePath: "fire-imp.jpg" },
      { slug: "lava-beast", filePath: "lava-beast.jpg" },
      { slug: "tiny-dragon", filePath: "tiny-dragon.jpg" },
      { slug: "chaos-imp", filePath: "chaos-imp.jpg" },

      // Ice Monsters (4)
      { slug: "frost-bat", filePath: "frost-bat.jpg" },
      { slug: "crystal-yeti", filePath: "crystal-yeti.jpg" },
      { slug: "snow-serpent", filePath: "snow-serpent.jpg" },
      { slug: "ice-golem", filePath: "ice-golem.jpg" },

      // Beast Monsters (4)
      { slug: "forest-wolf", filePath: "forest-wolf.jpg" },
      { slug: "cave-troll", filePath: "cave-troll.jpg" },
      { slug: "sand-scorpion", filePath: "sand-scorpion.jpg" },
      { slug: "thunder-rhino", filePath: "thunder-rhino.jpg" },

      // Undead Monsters (4)
      { slug: "skeleton-guard", filePath: "skeleton-guard.jpg" },
      { slug: "undead-hound", filePath: "undead-hound.jpg" },
      { slug: "bone-giant", filePath: "bone-giant.jpg" },
      { slug: "ghoul-mage", filePath: "ghoul-mage.jpg" },

      // Human Monsters (4)
      { slug: "armored-knight", filePath: "armored-knight.jpg" },
      { slug: "shadow-thief", filePath: "shadow-thief.jpg" },
      { slug: "battle-cleric", filePath: "battle-cleric.jpg" },
      { slug: "archer-captain", filePath: "archer-captain.jpg" },

      // Elemental Monsters (4)
      { slug: "rock-golem", filePath: "rock-golem.jpg" },
      { slug: "lightning-sprite", filePath: "lightning-sprite.jpg" },
      { slug: "mud-elemental", filePath: "mud-elemental.jpg" },
      { slug: "mystic-owl", filePath: "mystic-owl.jpg" },

      // Universal Buffs (6)
      { slug: "power-surge", filePath: "power-surge.jpg" },
      { slug: "iron-skin", filePath: "iron-skin.jpg" },
      { slug: "stone-armor", filePath: "stone-armor.jpg" },
      { slug: "quick-reflexes", filePath: "quick-reflexes.jpg" },
      { slug: "healing-light", filePath: "healing-light.jpg" },
      { slug: "strength-of-giants", filePath: "strength-of-giants.jpg" },

      // Trait-Specific Buffs (9)
      { slug: "infernal-rage", filePath: "infernal-rage.jpg" },
      { slug: "flame-shield", filePath: "flame-shield.jpg" },
      { slug: "frozen-aura", filePath: "frozen-aura.jpg" },
      { slug: "frost-weapon", filePath: "frost-weapon.jpg" },
      { slug: "pack-instinct", filePath: "pack-instinct.jpg" },
      { slug: "natures-resilience", filePath: "natures-resilience.jpg" },
      { slug: "dark-resilience", filePath: "dark-resilience.jpg" },
      { slug: "divine-armor", filePath: "divine-armor.jpg" },
      { slug: "arcane-surge", filePath: "arcane-surge.jpg" },

      // Universal Debuffs (6)
      { slug: "poison", filePath: "poison.jpg" },
      { slug: "weakness", filePath: "weakness.jpg" },
      { slug: "slow", filePath: "slow.jpg" },
      { slug: "shattered-armor", filePath: "shattered-armor.jpg" },
      { slug: "fragile", filePath: "fragile.jpg" },
      { slug: "cursed", filePath: "cursed.jpg" },

      // Trait-Specific Debuffs (9)
      { slug: "extinguish", filePath: "extinguish.jpg" },
      { slug: "melt", filePath: "melt.jpg" },
      { slug: "hunters-mark", filePath: "hunters-mark.jpg" },
      { slug: "rotting-touch", filePath: "rotting-touch.jpg" },
      { slug: "doubt", filePath: "doubt.jpg" },
      { slug: "silence", filePath: "silence.jpg" },
      { slug: "disrupt", filePath: "disrupt.jpg" },
      { slug: "shock-overload", filePath: "shock-overload.jpg" },
      { slug: "hex-of-binding", filePath: "hex-of-binding.jpg" },

      // Card back
      { slug: "card-back", filePath: "card-back.jpg" },
    ],
  };

  /**
   * Get asset sets linked to a game version
   * For now: returns appropriate asset set based on game slug
   * Later: will query game_asset_set_links table
   */
  async listForGameVersion(gameVersionId: number): Promise<AssetSet[]> {
    const gameVersion = await this.database
      .selectFrom("gameVersions")
      .innerJoin("games", "games.id", "gameVersions.gameId")
      .select("games.slug")
      .where("gameVersions.id", "=", gameVersionId)
      .executeTakeFirst();

    if (!gameVersion) {
      return [this.STANDARD_PLAYING_CARDS];
    }

    // Return appropriate asset set based on game slug
    switch (gameVersion.slug) {
      case "love-letter":
        return [this.LOVE_LETTER_CARDS];
      case "monster-clash":
        return [this.MONSTER_CLASH_CARDS];
      case "survey-says":
      case "survey-says-daily":
      case "password-daily":
        return [this.SURVEY_SAYS_SOUNDS];
      default:
        return [this.STANDARD_PLAYING_CARDS];
    }
  }
}
