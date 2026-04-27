const easternTimePartsFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  hour12: false,
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

export function getTodayEasternDate(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
}

export function getSecondsToNextEasternDay(date = new Date()): number {
  const parts = easternTimePartsFormatter.formatToParts(date);
  const hours = Number(parts.find((part) => part.type === "hour")?.value ?? "0");
  const minutes = Number(parts.find((part) => part.type === "minute")?.value ?? "0");
  const seconds = Number(parts.find((part) => part.type === "second")?.value ?? "0");
  const elapsed = hours * 3600 + minutes * 60 + seconds;

  return Math.max(0, 24 * 3600 - elapsed);
}
