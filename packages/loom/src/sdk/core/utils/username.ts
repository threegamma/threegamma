/**
 * Extract initials from a Fifth Door username.
 * Expects "adjective-noun-number" format, returns first letter of adjective + noun.
 *
 * @example
 * getUsernameInitials("sunny-cat-42") // "SC"
 * getUsernameInitials("cheerful-breeze-7") // "CB"
 */
export function getUsernameInitials(username: string): string {
  const parts = username.split("-");
  if (parts.length < 2) {
    return username[0]?.toUpperCase() ?? "?";
  }
  return (parts[0][0] + parts[1][0]).toUpperCase();
}
