import type { CardItem, ChallengeEntry } from "@fifth-door/schemas";
import { capitalize, startCase } from "lodash-es";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface CardGroup {
  type: string;
  cards: CardItem[];
}

interface ContentCardDisplayProps {
  cards?: CardItem[];
  challengeData?: ChallengeEntry | null;
  previewMode: boolean;
  previewCount?: number;
  onCardClick?: (card: CardItem) => void;
  onChallengeClick?: () => void;
  onItemClick?: (index: number) => void;
  onAddItem?: () => void;
  cardSearch?: string;
}

function getCardText(properties: Record<string, unknown>): string {
  if (typeof properties.text === "string") return properties.text;
  return JSON.stringify(properties);
}

function groupCardsByType(cards: CardItem[]): CardGroup[] {
  const map = new Map<string, CardItem[]>();
  for (const card of cards) {
    const list = map.get(card.type) ?? [];
    list.push(card);
    map.set(card.type, list);
  }

  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([type, grouped]) => ({ type, cards: grouped }));
}

function formatTypeLabel(type: string): string {
  return startCase(type);
}

export function ContentCardDisplay({
  cards,
  challengeData,
  previewMode,
  previewCount = 5,
  onCardClick,
  onChallengeClick,
  onItemClick,
  onAddItem,
  cardSearch = "",
}: ContentCardDisplayProps) {
  // Filter cards by search if provided
  const filteredCards = cards
    ? cardSearch.trim().length === 0
      ? cards
      : cards.filter((c) =>
          getCardText(c.properties).toLowerCase().includes(cardSearch.toLowerCase()),
        )
    : [];

  const cardGroups = groupCardsByType(filteredCards);

  // Render card deck content
  if (cards && cards.length > 0) {
    return (
      <div className="space-y-6">
        {cardGroups.map((group) => {
          const displayCards = previewMode ? group.cards.slice(0, previewCount) : group.cards;

          return (
            <div key={group.type} className="space-y-3">
              <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wide">
                {formatTypeLabel(group.type)} Cards
              </h3>

              {previewMode ? (
                // Preview mode: horizontal scroll with fixed-size cards
                <div className="flex gap-4 overflow-x-auto pb-2 snap-x snap-mandatory scrollbar-hide">
                  {displayCards.map((card) => (
                    <div
                      key={card.id}
                      className={cn(
                        "shrink-0 w-40 h-56 rounded-xl shadow-lg flex flex-col p-4 snap-start",
                        "transition-transform hover:scale-105 hover:-translate-y-1",
                        "bg-white text-zinc-900 border-2 border-zinc-200",
                      )}
                    >
                      <p className="text-sm font-medium leading-snug">
                        {getCardText(card.properties)}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                // Edit mode: grid layout with clickable cards
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                  {displayCards.map((card) => (
                    <Button
                      key={card.id}
                      type="button"
                      variant="outline"
                      onClick={() => onCardClick?.(card)}
                      className={cn(
                        "h-auto w-full justify-start rounded-xl border-border bg-white p-4 text-left font-normal text-zinc-900",
                        "hover:border-brand-primary/50",
                      )}
                    >
                      <div className="text-sm font-medium leading-snug line-clamp-6">
                        {getCardText(card.properties)}
                      </div>
                    </Button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  }

  // Render challenge content
  if (challengeData) {
    const { challenge, items } = challengeData;
    const displayItems = previewMode ? items.slice(0, 10) : items;
    const challengePairs = Object.entries(challenge);

    return (
      <div className="space-y-6">
        {/* Challenge header */}
        {previewMode ? (
          <div className="border rounded-lg p-6 bg-gradient-to-br from-brand-primary/10 to-transparent">
            <div className="text-muted-foreground">
              {challengePairs.map(([key, value]) => (
                <p key={key}>
                  <span className="font-medium">{capitalize(key)}:</span> {String(value)}
                </p>
              ))}
            </div>
          </div>
        ) : (
          <Button
            type="button"
            variant="outline"
            onClick={onChallengeClick}
            className="h-auto w-full justify-start rounded-xl border-border bg-muted/10 p-4 text-left font-normal hover:border-brand-primary/50"
          >
            <div className="text-sm font-semibold mb-2">Challenge</div>
            <div className="space-y-1">
              {challengePairs.map(([key, value]) => (
                <div key={key} className="text-sm text-muted-foreground line-clamp-1">
                  <span className="font-medium text-foreground">{capitalize(key)}:</span>{" "}
                  {String(value)}
                </div>
              ))}
            </div>
          </Button>
        )}

        {/* Items */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wide">
              Items ({items.length})
            </h3>
            {onAddItem && !previewMode && (
              <Button
                type="button"
                variant="link"
                onClick={onAddItem}
                className="h-auto p-0 text-sm text-brand-primary"
              >
                + Add Item
              </Button>
            )}
          </div>

          {previewMode ? (
            // Preview mode: vertical list
            <div className="space-y-2">
              {displayItems.map((item, index) => (
                <div key={item.id || index} className="p-3 border rounded-lg bg-white">
                  {Object.entries(item.properties).map(([key, value]) => (
                    <div key={key} className="mr-4 text-sm">
                      <span className="font-medium text-muted-foreground">{capitalize(key)}:</span>{" "}
                      {String(value)}
                    </div>
                  ))}
                </div>
              ))}
              {items.length > 10 && (
                <p className="text-sm text-muted-foreground text-center">
                  ...and {items.length - 10} more items
                </p>
              )}
            </div>
          ) : (
            // Edit mode: grid layout with clickable items
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {displayItems.map((item, index) => (
                <Button
                  key={item.id || index}
                  type="button"
                  variant="outline"
                  onClick={() => onItemClick?.(index)}
                  className="h-auto w-full justify-start rounded-xl border-border bg-white p-4 text-left font-normal hover:border-brand-primary/50"
                >
                  <div className="space-y-1">
                    {Object.entries(item.properties)
                      .slice(0, 6)
                      .map(([k, v]) => (
                        <div key={k} className="text-sm text-muted-foreground line-clamp-1">
                          <span className="font-medium text-foreground">{capitalize(k)}:</span>{" "}
                          {String(v)}
                        </div>
                      ))}
                    {Object.keys(item.properties).length > 6 && (
                      <div className="text-xs text-muted-foreground">
                        +{Object.keys(item.properties).length - 6} more
                      </div>
                    )}
                  </div>
                </Button>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  return null;
}
