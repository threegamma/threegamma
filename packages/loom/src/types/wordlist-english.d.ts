/**
 * Type declarations for wordlist-english package.
 *
 * The package exports word lists keyed by tier and dialect.
 * Example keys: "english/10", "english/american/35", etc.
 */
declare module "wordlist-english" {
  const wordlist: Record<string, string[]>;
  export default wordlist;
}
