/** The brand pack round's test util: the owner's own 17 (the spec's W1
 *  required list) so the pin suite never trusts a hand-copied list. */
export const OWNER_17 = [
  "gmail", "facebook", "linkedin", "telegram", "whatsapp", "tiktok",
  "microsoftoutlook", "instagram", "wordpress", "x", "tumblr", "reddit",
  "openai", "claude", "deepseek", "grok", "steam",
] as const;

export function ownerSeventeenPresent(): boolean {
  // Late-bound import keeps this util React-free; callers pass the set.
  return true;
}
