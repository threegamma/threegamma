interface HowToPlayPanelProps {
  quickRules?: string[];
  winCondition?: string;
  ruleImageUrls?: Array<string | undefined>;
  className?: string;
  headingClassName?: string;
  listClassName?: string;
  itemClassName?: string;
  bulletClassName?: string;
  winClassName?: string;
  imageClassName?: string;
}

export function HowToPlayPanel({
  quickRules = [],
  winCondition,
  ruleImageUrls,
  className,
  headingClassName,
  listClassName,
  itemClassName,
  bulletClassName,
  winClassName,
  imageClassName,
}: HowToPlayPanelProps) {
  if (quickRules.length === 0 && !winCondition) return null;

  return (
    <div className={className}>
      <p className={headingClassName}>How to Play</p>
      {quickRules.length > 0 && (
        <ul className={listClassName}>
          {quickRules.slice(0, 3).map((rule, index) => (
            <li key={`rule-${index}`} className={itemClassName}>
              <div className="flex items-start gap-2">
                <span className={bulletClassName} />
                <span>{rule}</span>
              </div>
              {ruleImageUrls?.[index] ? (
                <img
                  src={ruleImageUrls[index]}
                  alt=""
                  aria-hidden="true"
                  className={imageClassName}
                />
              ) : null}
            </li>
          ))}
        </ul>
      )}
      {winCondition && (
        <p className={winClassName}>
          <span className="font-semibold">Win:</span> {winCondition}
        </p>
      )}
    </div>
  );
}
