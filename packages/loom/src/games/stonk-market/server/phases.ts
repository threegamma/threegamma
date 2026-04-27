import type { AvailableAction, PhaseResult } from "../../../sdk";
import { createGameFactories } from "../../../sdk";
import type { StonkAction } from "../state";
import {
  LOCATION_IDS,
  LOCATIONS,
  type LocationId,
  STOCK_IDS,
  type StockId,
  type StonkState,
} from "../state";
import {
  applyViralPerk,
  calculatePriceChanges,
  discountRepayAmount,
  generateAlphaLeak,
  generatePrices,
  getNetWorth,
  maxBuyable,
  maybeEvent,
  pumpPremiumPrice,
  sharesHeld,
  yoloBonusShares,
} from "./helpers";

const { phase, action } = createGameFactories<StonkState, StonkAction>();

export const phases = {
  // ── Event phase: show a random event before trading ──
  event: phase({
    async onEnter(_services, state): Promise<PhaseResult<StonkState>> {
      if (state.currentEvent) {
        return { state };
      }
      return { state, reset: "trading" };
    },

    async getActions(_services, state, _playerId) {
      if (state.currentEvent) {
        return [action({ name: "dismiss_event", label: "Continue" })];
      }
      return [];
    },

    async onAction(services, state, _playerId, action): Promise<PhaseResult<StonkState>> {
      if (action.name === "dismiss_event") {
        state.currentEvent = null;
        await services.events.playSound("card-flip");
        return { state, reset: "trading" };
      }
      return { state };
    },
  }),

  // ── Main trading phase ──
  trading: phase({
    async getActions(_services, state, _playerId) {
      const actions: AvailableAction<StonkAction>[] = [];

      const loc = state.currentLocation;

      // Buy actions for each stock
      for (const stockId of STOCK_IDS) {
        const max = maxBuyable(state, stockId as StockId);
        if (max > 0) {
          actions.push(
            action({
              name: "buy",
              label: `Buy $${stockId}`,
              data: { stockId, quantity: 1 },
              input: {
                quantity: {
                  type: "number" as const,
                  min: 1,
                  max,
                },
              },
            }),
          );
        }
      }

      // Sell actions — Discord "Pump Premium" perk affects display
      for (const stockId of STOCK_IDS) {
        const held = sharesHeld(state, stockId as StockId);
        if (held > 0) {
          actions.push(
            action({
              name: "sell",
              label: `Sell $${stockId}`,
              data: { stockId, quantity: held },
              input: {
                quantity: {
                  type: "number" as const,
                  min: 1,
                  max: held,
                },
              },
            }),
          );
        }
      }

      // Travel to other locations
      for (const locId of LOCATION_IDS) {
        if (locId !== state.currentLocation) {
          const locDef = LOCATIONS[locId];
          actions.push(
            action({
              name: "travel",
              label: `${locDef.emoji} ${locDef.name}`,
              data: { locationId: locId },
            }),
          );
        }
      }

      // Borrow money
      if (state.debt === 0) {
        actions.push(
          action({
            name: "borrow",
            label: "💰 Borrow from Broker",
            data: { amount: 5000 },
            input: {
              amount: {
                type: "number" as const,
                min: 1000,
                max: 10000,
              },
            },
          }),
        );
      }

      // Normal repay
      if (state.debt > 0 && state.cash >= state.debt) {
        actions.push(
          action({
            name: "repay",
            label: `💸 Repay $${state.debt.toLocaleString()}`,
          }),
        );
      }

      // LinkedIn perk: discount repay
      if (loc === "linkedin" && state.debt > 0) {
        const discountAmount = discountRepayAmount(state.debt);
        if (state.cash >= discountAmount) {
          actions.push(
            action({
              name: "discount_repay",
              label: `🛡️ Repay at 50% off ($${discountAmount.toLocaleString()})`,
            }),
          );
        }
      }

      // End turn
      actions.push(
        action({
          name: "end_turn",
          label: "⏭️ End Turn",
        }),
      );

      return actions;
    },

    async onAction(services, state, playerId, action): Promise<PhaseResult<StonkState>> {
      const loc = state.currentLocation;

      if (action.name === "buy") {
        const { stockId, quantity: requestedQty } = action.data;
        const price = state.prices[stockId] ?? 0;
        const cost = price * requestedQty;
        if (cost > state.cash || requestedQty <= 0) return { state };

        state.cash -= cost;

        // Calculate actual shares received (perks may modify)
        let actualShares = requestedQty;
        let bonusMsg = "";

        // WSB YOLO Bonus: +20% free shares
        if (loc === "wsb") {
          const bonus = yoloBonusShares(requestedQty);
          if (bonus > 0) {
            actualShares += bonus;
            bonusMsg = ` (+${bonus} YOLO bonus! 🦍)`;
          }
        }

        // /biz/ Degen Gamble: 50/50 double or half shares
        if (loc === "biz") {
          const isLucky = await services.random.coinFlip();
          if (isLucky) {
            actualShares = requestedQty * 2;
            state.lastDegenResult = "double";
            bonusMsg = ` (DOUBLED! 🎲🎉)`;
          } else {
            actualShares = Math.max(1, Math.floor(requestedQty / 2));
            state.lastDegenResult = "half";
            bonusMsg = ` (halved... 🎲💀)`;
          }
        }

        if (!state.portfolio[stockId]) {
          state.portfolio[stockId] = { quantity: 0, avgBuyPrice: 0 };
        }
        const holding = state.portfolio[stockId];
        const totalCost = holding.avgBuyPrice * holding.quantity + price * actualShares;
        holding.quantity += actualShares;
        holding.avgBuyPrice = Math.round(totalCost / holding.quantity);
        state.hasTraded = true;

        await services.events.playSound("coin-collect");
        await services.events.toast({
          message: `Bought ${actualShares}x $${stockId} @ $${price}${bonusMsg}`,
          type: "success",
        });
        return { state };
      }

      if (action.name === "sell") {
        const { stockId, quantity } = action.data;
        let price = state.prices[stockId] ?? 0;
        const holding = state.portfolio[stockId];
        if (!holding || holding.quantity < quantity || quantity <= 0) return { state };

        // Discord Pump Premium: +25% sell price
        let bonusMsg = "";
        if (loc === "discord") {
          price = pumpPremiumPrice(price);
          bonusMsg = " (📢 Pump Premium!)";
        }

        const revenue = price * quantity;
        state.cash += revenue;
        holding.quantity -= quantity;
        if (holding.quantity === 0) {
          delete state.portfolio[stockId];
        }
        state.hasTraded = true;

        const profit = (price - holding.avgBuyPrice) * quantity;
        if (profit >= 0) {
          await services.events.playSound("coin-collect");
          await services.events.toast({
            message: `Sold ${quantity}x $${stockId} for $${revenue.toLocaleString()}${bonusMsg}`,
            type: "success",
          });
        } else {
          await services.events.playSound("buzz");
          await services.events.toast({
            message: `Sold ${quantity}x $${stockId} for $${revenue.toLocaleString()}${bonusMsg}`,
            type: "error",
          });
        }
        return { state };
      }

      if (action.name === "travel") {
        const locationId = action.data.locationId as LocationId;
        if (!LOCATIONS[locationId]) return { state };

        const oldPrices = { ...state.prices };
        state.currentLocation = locationId;
        state.prices = await generatePrices(services, state, locationId);

        // Reset perk state
        state.alphaLeak = null;
        state.viralStock = null;
        state.lastDegenResult = null;

        // Apply arrival perks
        // FinTok: Going Viral — one stock gets 2x price
        if (locationId === "fintok") {
          await applyViralPerk(services, state);
        }

        // Crypto Twitter: Alpha Leak — see a price hint
        if (locationId === "crypto_twitter") {
          await generateAlphaLeak(services, state);
        }

        state.priceChanges = calculatePriceChanges(oldPrices, state.prices);
        state.hasTraded = false;
        state.turn++;

        // Apply debt interest (LinkedIn Safe Harbor: no interest)
        if (state.debt > 0 && locationId !== "linkedin") {
          state.debt = Math.round(state.debt * 1.1);
        }

        // Check game over
        if (state.turn > state.maxTurns) {
          const netWorth = getNetWorth(state);
          await services.events.playSound("win-fanfare");
          return {
            state,
            complete: true,
            results: [
              {
                playerId,
                outcome: "complete" as const,
                score: Math.max(0, netWorth),
              },
            ],
          };
        }

        await maybeEvent(services, state);
        await services.events.playSound("piece-move");

        if (state.currentEvent) {
          return { state, reset: "event" };
        }
        return { state };
      }

      if (action.name === "borrow") {
        const amount = action.data.amount;
        if (state.debt > 0 || amount < 1000 || amount > 10000) return { state };
        state.debt = amount;
        state.cash += amount;
        state.debtTakenTurn = state.turn;

        await services.events.playSound("coin-collect");
        await services.events.toast({
          message: `Borrowed $${amount.toLocaleString()} (10% interest/turn)`,
          type: "info",
        });
        return { state };
      }

      if (action.name === "repay") {
        if (state.debt > 0 && state.cash >= state.debt) {
          state.cash -= state.debt;
          await services.events.playSound("coin-collect");
          await services.events.toast({
            message: `Repaid $${state.debt.toLocaleString()} debt!`,
            type: "success",
          });
          state.debt = 0;
          state.debtTakenTurn = 0;
        }
        return { state };
      }

      // LinkedIn perk: discount repay at 50%
      if (action.name === "discount_repay") {
        if (loc !== "linkedin" || state.debt <= 0) return { state };
        const discountAmount = discountRepayAmount(state.debt);
        if (state.cash >= discountAmount) {
          state.cash -= discountAmount;
          await services.events.playSound("coin-collect");
          await services.events.toast({
            message: `🛡️ Repaid debt at 50% off! Saved $${(state.debt - discountAmount).toLocaleString()}!`,
            type: "success",
          });
          state.debt = 0;
          state.debtTakenTurn = 0;
        }
        return { state };
      }

      if (action.name === "end_turn") {
        const oldPrices = { ...state.prices };
        state.prices = await generatePrices(services, state, state.currentLocation);

        // Reset perk state for new turn
        state.viralStock = null;
        state.lastDegenResult = null;

        // Re-apply FinTok viral perk if staying
        if (state.currentLocation === "fintok") {
          await applyViralPerk(services, state);
        }

        // Refresh alpha leak if staying at Crypto Twitter
        if (state.currentLocation === "crypto_twitter") {
          await generateAlphaLeak(services, state);
        }

        state.priceChanges = calculatePriceChanges(oldPrices, state.prices);
        state.hasTraded = false;
        state.turn++;

        // Apply debt interest (LinkedIn Safe Harbor: no interest)
        if (state.debt > 0 && state.currentLocation !== "linkedin") {
          state.debt = Math.round(state.debt * 1.1);
        }

        if (state.turn > state.maxTurns) {
          const netWorth = getNetWorth(state);
          await services.events.playSound("win-fanfare");
          return {
            state,
            complete: true,
            results: [
              {
                playerId,
                outcome: "complete" as const,
                score: Math.max(0, netWorth),
              },
            ],
          };
        }

        await maybeEvent(services, state);
        await services.events.playSound("tile-place");

        if (state.currentEvent) {
          return { state, reset: "event" };
        }
        return { state };
      }

      return { state };
    },
  }),
};
