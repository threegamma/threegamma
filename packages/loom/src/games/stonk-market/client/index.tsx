import {
  Button,
  GameShell,
  Icon,
  Modal,
  useAction,
  useAllActions,
  useGameState,
  useTutorialHints,
} from "@fifth-door/loom-client";
import arrowDownIcon from "@iconify-icons/mdi/arrow-down-bold";
import arrowRightIcon from "@iconify-icons/mdi/arrow-right-bold";
import arrowUpIcon from "@iconify-icons/mdi/arrow-up-bold";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect } from "react";
import type { EventAction, StockId, StonkClientState, TradingAction } from "../state";
import { LOCATIONS, STOCK_EMOJIS, STOCK_IDS } from "../state";
import { useStore } from "./store";

type GameAction = TradingAction | EventAction;

const TUTORIAL_HINTS = [
  {
    id: "tutorial-prices",
    hint: "Current stock prices at this location. Green = up, red = down since last turn.",
  },
  {
    id: "tutorial-perk",
    hint: "Each community has a unique perk! Check the banner to see what bonus you get here.",
  },
];

function formatMoney(amount: number): string {
  if (amount >= 1000000) return `$${(amount / 1000000).toFixed(1)}M`;
  if (amount >= 10000) return `$${(amount / 1000).toFixed(1)}K`;
  return `$${amount.toLocaleString()}`;
}

// ── Event Screen ──
function EventScreen() {
  const { state } = useStore();
  const action = useAction<EventAction>();
  const event = state.currentEvent;

  if (!event) return null;

  return (
    <div className="flex flex-col items-center justify-center h-full p-6">
      <motion.div
        initial={{ scale: 0.5, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", damping: 15 }}
        className="bg-game-secondary rounded-2xl p-6 max-w-sm w-full text-center shadow-lg"
      >
        <div className="text-5xl mb-4">{event.emoji}</div>
        <h2 className="text-xl font-bold text-game-text mb-2">{event.title}</h2>
        <p className="text-game-text-muted mb-6">{event.description}</p>
        <Button className="w-full" onClick={() => action("dismiss_event")}>
          Continue Trading
        </Button>
      </motion.div>
    </div>
  );
}

// ── Perk Banner ──
function PerkBanner() {
  const { state } = useStore();
  const perk = state.currentPerk;

  return (
    <motion.div
      key={state.currentLocation}
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      className="mx-3 mb-1 px-3 py-1.5 rounded-lg bg-game-accent/15 border border-game-accent/30 flex items-center gap-2"
      id="tutorial-perk"
    >
      <span className="text-base">{perk.emoji}</span>
      <div className="flex-1 min-w-0">
        <span className="text-xs font-bold text-game-accent">{perk.name}</span>
        <span className="text-xs text-game-text-muted ml-1.5">{perk.description}</span>
      </div>
    </motion.div>
  );
}

// ── Alpha Leak Banner (Crypto Twitter perk) ──
function AlphaLeakBanner() {
  const { state } = useStore();
  if (!state.alphaLeak) return null;
  const { stockId, locationName, price } = state.alphaLeak;
  const emoji = STOCK_EMOJIS[stockId as StockId] ?? "📊";

  return (
    <motion.div
      initial={{ opacity: 0, x: -16 }}
      animate={{ opacity: 1, x: 0 }}
      className="mx-3 mb-1 px-3 py-1.5 rounded-lg bg-game-warning/15 border border-game-warning/30 flex items-center gap-2"
    >
      <span className="text-base">🔮</span>
      <div className="text-xs text-game-text">
        <span className="font-bold">Alpha Leak:</span> {emoji} ${stockId} is{" "}
        <span className="font-bold text-game-warning">{formatMoney(price)}</span> at {locationName}
      </div>
    </motion.div>
  );
}

// ── Stock Price Row ──
function StockRow({
  stockId,
  price,
  change,
  holding,
  isViral,
  onBuy,
  onSell,
}: {
  stockId: string;
  price: number;
  change: string;
  holding: { quantity: number; avgBuyPrice: number } | undefined;
  isViral: boolean;
  onBuy: () => void;
  onSell: () => void;
}) {
  const qty = holding?.quantity ?? 0;
  const pnl = qty > 0 && holding ? (price - holding.avgBuyPrice) * qty : 0;
  const emoji = STOCK_EMOJIS[stockId as StockId] ?? "📊";

  return (
    <div
      className={`flex items-center gap-2 py-2 px-3 rounded-lg ${
        isViral ? "bg-game-warning/15 border border-game-warning/40" : "bg-game-secondary/50"
      }`}
    >
      <div className="text-lg">{emoji}</div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5">
          <span className="font-bold text-sm text-game-text">${stockId}</span>
          {isViral && <span className="text-xs">🔥</span>}
          {change === "up" && <Icon icon={arrowUpIcon} className="size-3 text-game-success" />}
          {change === "down" && <Icon icon={arrowDownIcon} className="size-3 text-game-error" />}
        </div>
        <div className="flex items-center gap-2 text-xs text-game-text-muted">
          <span className="font-semibold text-game-text">{formatMoney(price)}</span>
          {isViral && <span className="text-game-warning font-semibold">VIRAL 2x</span>}
          {qty > 0 && (
            <span className={pnl >= 0 ? "text-game-success" : "text-game-error"}>
              {qty}x ({pnl >= 0 ? "+" : ""}
              {formatMoney(pnl)})
            </span>
          )}
        </div>
      </div>
      <div className="flex gap-1.5">
        <button
          type="button"
          onClick={onBuy}
          className="px-2.5 py-1 rounded-md text-xs font-semibold bg-game-success text-game-contrast active:opacity-80"
        >
          BUY
        </button>
        {qty > 0 && (
          <button
            type="button"
            onClick={onSell}
            className="px-2.5 py-1 rounded-md text-xs font-semibold bg-game-error text-game-contrast active:opacity-80"
          >
            SELL
          </button>
        )}
      </div>
    </div>
  );
}

// ── Trade Modal ──
function TradeModal() {
  const { state, tradeStock, tradeMode, tradeQuantity, setTradeQuantity, resetTrade } = useStore();
  const action = useAction<TradingAction>();

  if (!tradeStock || !tradeMode) return null;

  const basePrice = state.prices[tradeStock] ?? 0;
  // Discord perk: sell price is +25%
  const isSellWithPump = tradeMode === "sell" && state.currentLocation === "discord";
  const effectivePrice = isSellWithPump ? Math.round(basePrice * 1.25) : basePrice;

  const holding = state.portfolio[tradeStock];
  const maxBuy = basePrice > 0 ? Math.floor(state.cash / basePrice) : 0;
  const maxSell = holding?.quantity ?? 0;
  const max = tradeMode === "buy" ? maxBuy : maxSell;
  const qty = Math.min(tradeQuantity, max);
  const total = effectivePrice * qty;
  const emoji = STOCK_EMOJIS[tradeStock as StockId] ?? "📊";

  // Calculate perk preview
  const isWsbBuy = tradeMode === "buy" && state.currentLocation === "wsb";
  const isBizBuy = tradeMode === "buy" && state.currentLocation === "biz";
  const bonusShares = isWsbBuy ? Math.floor(qty * 0.2) : 0;

  const handleConfirm = () => {
    if (qty <= 0) return;
    if (tradeMode === "buy") {
      void action("buy", { stockId: tradeStock, quantity: qty });
    } else {
      void action("sell", { stockId: tradeStock, quantity: qty });
    }
    resetTrade();
  };

  return (
    <Modal open onClose={resetTrade}>
      <div className="p-4">
        <div className="text-center mb-4">
          <span className="text-3xl">{emoji}</span>
          <h3 className="text-lg font-bold text-game-text mt-1">
            {tradeMode === "buy" ? "Buy" : "Sell"} ${tradeStock}
          </h3>
          <p className="text-sm text-game-text-muted">@ {formatMoney(effectivePrice)} each</p>
          {isSellWithPump && (
            <p className="text-xs text-game-success font-semibold mt-0.5">📢 +25% Pump Premium!</p>
          )}
        </div>

        {/* Quantity slider */}
        <div className="mb-4">
          <div className="flex justify-between text-xs text-game-text-muted mb-1">
            <span>Quantity</span>
            <span>
              {qty} / {max}
            </span>
          </div>
          <input
            type="range"
            min={1}
            max={Math.max(1, max)}
            value={qty}
            onChange={(e) => setTradeQuantity(Number(e.target.value))}
            className="w-full accent-game-interactive"
          />
          <div className="flex gap-1.5 mt-2">
            {[1, Math.ceil(max * 0.25), Math.ceil(max * 0.5), max]
              .filter((v, i, arr) => v > 0 && arr.indexOf(v) === i)
              .map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setTradeQuantity(q)}
                  className={`flex-1 py-1 text-xs font-semibold rounded ${
                    qty === q
                      ? "bg-game-interactive text-game-contrast"
                      : "bg-game-secondary text-game-text"
                  }`}
                >
                  {q === max ? "MAX" : q}
                </button>
              ))}
          </div>
        </div>

        <div className="text-center text-sm font-semibold text-game-text mb-2">
          Total: {formatMoney(total)}
        </div>

        {/* Perk previews */}
        {isWsbBuy && bonusShares > 0 && (
          <div className="text-center text-xs text-game-success font-semibold mb-2">
            🦍 YOLO Bonus: +{bonusShares} free shares!
          </div>
        )}
        {isBizBuy && (
          <div className="text-center text-xs text-game-warning font-semibold mb-2">
            🎲 Degen Gamble: 50/50 chance of double or half shares!
          </div>
        )}

        <div className="flex gap-2 mt-3">
          <Button variant="secondary" className="flex-1" onClick={resetTrade}>
            Cancel
          </Button>
          <Button className="flex-1" onClick={handleConfirm} disabled={qty <= 0}>
            {tradeMode === "buy" ? "🟢 Buy" : "🔴 Sell"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

// ── Travel Panel ──
function TravelPanel() {
  const { state } = useStore();
  const action = useAction<TradingAction>();

  return (
    <div className="flex flex-col gap-2 p-3">
      <p className="text-xs text-game-text-muted text-center">
        Travel to a new community (uses 1 turn)
      </p>
      {Object.entries(state.locations).map(([locId, loc]) => {
        if (loc.isCurrent) return null;
        return (
          <button
            key={locId}
            type="button"
            onClick={() => action("travel", { locationId: locId })}
            className="flex items-center gap-3 p-3 rounded-xl bg-game-secondary active:opacity-80 transition-opacity text-left"
          >
            <span className="text-2xl">{loc.emoji}</span>
            <div className="flex-1 min-w-0">
              <div className="font-semibold text-sm text-game-text">{loc.name}</div>
              <div className="text-xs text-game-text-muted">{loc.description}</div>
              <div className="flex items-center gap-1 mt-0.5">
                <span className="text-xs">{loc.perk.emoji}</span>
                <span className="text-xs font-semibold text-game-accent">{loc.perk.name}</span>
                <span className="text-xs text-game-text-muted">— {loc.perk.description}</span>
              </div>
            </div>
            <Icon icon={arrowRightIcon} className="ml-auto size-4 text-game-text-muted shrink-0" />
          </button>
        );
      })}
    </div>
  );
}

// ── Portfolio Panel ──
function PortfolioPanel() {
  const { state } = useStore();
  const action = useAction<TradingAction>();
  const holdings = Object.entries(state.portfolio).filter(([, h]) => h.quantity > 0);

  return (
    <div className="p-3">
      <div className="flex justify-between items-center mb-3">
        <div>
          <div className="text-xs text-game-text-muted">Cash</div>
          <div className="text-lg font-bold text-game-text">{formatMoney(state.cash)}</div>
        </div>
        <div className="text-right">
          <div className="text-xs text-game-text-muted">Portfolio</div>
          <div className="text-lg font-bold text-game-text">
            {formatMoney(state.portfolioValue)}
          </div>
        </div>
      </div>

      {state.debt > 0 && (
        <div className="flex justify-between items-center bg-game-error/10 rounded-lg p-2 mb-3">
          <div>
            <div className="text-xs text-game-error font-semibold">Broker Debt</div>
            <div className="text-sm font-bold text-game-error">{formatMoney(state.debt)}</div>
            {state.currentLocation === "linkedin" && (
              <div className="text-xs text-game-success">🛡️ Interest frozen here</div>
            )}
          </div>
          <div className="flex gap-1.5">
            {state.cash >= state.debt && (
              <Button size="sm" variant="destructive" onClick={() => action("repay")}>
                Repay
              </Button>
            )}
            {state.currentLocation === "linkedin" && state.cash >= Math.round(state.debt * 0.5) && (
              <Button size="sm" onClick={() => action("discount_repay")}>
                🛡️ 50% Off
              </Button>
            )}
          </div>
        </div>
      )}

      {holdings.length === 0 ? (
        <div className="text-center py-8 text-game-text-muted text-sm">
          No stocks in portfolio yet. Start buying!
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {holdings.map(([stockId, holding]) => {
            const price = state.prices[stockId] ?? 0;
            const value = holding.quantity * price;
            const pnl = (price - holding.avgBuyPrice) * holding.quantity;
            const emoji = STOCK_EMOJIS[stockId as StockId] ?? "📊";
            return (
              <div
                key={stockId}
                className="flex items-center gap-2 p-2 rounded-lg bg-game-secondary/50"
              >
                <span className="text-lg">{emoji}</span>
                <div className="flex-1">
                  <div className="font-bold text-sm text-game-text">${stockId}</div>
                  <div className="text-xs text-game-text-muted">
                    {holding.quantity}x @ avg {formatMoney(holding.avgBuyPrice)}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-semibold text-game-text">{formatMoney(value)}</div>
                  <div
                    className={`text-xs font-semibold ${pnl >= 0 ? "text-game-success" : "text-game-error"}`}
                  >
                    {pnl >= 0 ? "+" : ""}
                    {formatMoney(pnl)}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {state.debt === 0 && (
        <div className="mt-3">
          <Button
            variant="outline"
            className="w-full"
            size="sm"
            onClick={() => action("borrow", { amount: 5000 })}
          >
            💰 Borrow from Broker
          </Button>
        </div>
      )}
    </div>
  );
}

// ── Main Trading Screen ──
function TradingScreen() {
  const { state, activeTab, setActiveTab } = useStore();
  const store = useStore();
  const action = useAction<TradingAction>();
  const loc = LOCATIONS[state.currentLocation];

  return (
    <div className="flex flex-col h-full">
      {/* Location banner */}
      <div className="px-3 pt-3 pb-1">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xl">{loc.emoji}</span>
            <div>
              <div className="font-bold text-sm text-game-text">{loc.name}</div>
              <div className="text-xs text-game-text-muted">{loc.description}</div>
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs text-game-text-muted">Net Worth</div>
            <div
              className={`text-sm font-bold ${state.netWorth >= 10000 ? "text-game-success" : "text-game-error"}`}
            >
              {formatMoney(state.netWorth)}
            </div>
          </div>
        </div>
      </div>

      {/* Perk Banner */}
      <PerkBanner />

      {/* Alpha Leak (Crypto Twitter perk) */}
      {state.alphaLeak && <AlphaLeakBanner />}

      {/* Tab bar */}
      <div className="flex px-3 gap-1 mb-1">
        {(["trade", "travel", "portfolio"] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-colors ${
              activeTab === tab
                ? "bg-game-primary text-game-contrast"
                : "bg-game-secondary text-game-text-muted"
            }`}
          >
            {tab === "trade" ? "📈 Trade" : tab === "travel" ? "✈️ Travel" : "💼 Portfolio"}
          </button>
        ))}
      </div>

      {/* Content area */}
      <section
        id="tutorial-prices"
        className="flex-1 min-h-0 overflow-y-auto"
        aria-label="Trading content"
      >
        {activeTab === "trade" && (
          <div className="flex flex-col gap-1.5 p-3">
            {/* Discord sell bonus hint */}
            {state.currentLocation === "discord" && (
              <div className="text-xs text-game-accent font-semibold text-center mb-1">
                📢 All sells get +25% price bonus here!
              </div>
            )}
            {STOCK_IDS.map((stockId) => (
              <StockRow
                key={stockId}
                stockId={stockId}
                price={state.prices[stockId] ?? 0}
                change={state.priceChanges[stockId] ?? "same"}
                holding={state.portfolio[stockId]}
                isViral={state.viralStock === stockId}
                onBuy={() => store.setTradeStock(stockId, "buy")}
                onSell={() => store.setTradeStock(stockId, "sell")}
              />
            ))}
          </div>
        )}
        {activeTab === "travel" && <TravelPanel />}
        {activeTab === "portfolio" && <PortfolioPanel />}
      </section>

      {/* Bottom action bar */}
      <div className="shrink-0 p-3 border-t border-game-border">
        <Button className="w-full" onClick={() => action("end_turn")}>
          ⏭️ End Turn ({state.turn}/{state.maxTurns})
        </Button>
      </div>

      <TradeModal />
    </div>
  );
}

// ── Root ──
function StonkMarket() {
  const { state, viewerId, isComplete } = useGameState<StonkClientState>();
  const sync = useStore((s) => s.sync);
  const storeState = useStore((s) => s.state);

  useTutorialHints(TUTORIAL_HINTS);

  useEffect(() => {
    sync(state, viewerId, isComplete);
  }, [state, viewerId, isComplete, sync]);

  const allActions = useAllActions<GameAction>();
  const isEventPhase = allActions.some((a) => a.name === "dismiss_event");

  const headerContent = (
    <div className="flex items-center gap-3 text-sm">
      <span className="font-semibold text-game-contrast">
        Turn {storeState.turn}/{storeState.maxTurns}
      </span>
      <span className="text-game-contrast/70">{formatMoney(storeState.cash)}</span>
    </div>
  );

  return (
    <GameShell headerContent={headerContent}>
      <AnimatePresence mode="wait">
        {isEventPhase ? (
          <motion.div
            key="event"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="h-full"
          >
            <EventScreen />
          </motion.div>
        ) : (
          <motion.div
            key="trading"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="h-full"
          >
            <TradingScreen />
          </motion.div>
        )}
      </AnimatePresence>
    </GameShell>
  );
}

export default StonkMarket;
