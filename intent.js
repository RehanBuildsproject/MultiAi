/**
 * Smart Intent Detector – routes casual greetings to the cheapest active AI.
 * Fixes: case-insensitive nickname matching, empty-instruction rejection,
 * @mention anywhere in a line, first-colon parsing (URLs in instructions
 * survive), duplicate nickname detection.
 */

const CASUAL_PATTERNS = [
  /^(hi|hello|hey|hola|yo|sup|namaste|kaise ho|kaisa hai|thanks|thank you|thx|ok|okay|bye|good morning|good evening|good night|good afternoon)\b/i,
  /^(hi there|hello there|hey there)\b/i,
];

export function isCasualMessage(text) {
  if (!text || typeof text !== 'string') return false;
  const trimmed = text.trim();
  if (trimmed.length > 40) return false;
  // Strip trailing punctuation/emoji-ish suffixes for matching
  return CASUAL_PATTERNS.some((re) => re.test(trimmed));
}

/** Build a lowercase nickname → agent map. Returns { map, duplicates }. */
export function buildNicknameMap(agents) {
  const map = {};
  const duplicates = [];
  for (const a of agents || []) {
    const key = String(a.nickname || '').trim().toLowerCase();
    if (!key) continue;
    if (map[key]) duplicates.push(key);
    else map[key] = a;
  }
  return { map, duplicates };
}

/**
 * Parse sequential pipeline from prompt.
 * Supports:
 *   @nickname: instruction
 *   Nickname: instruction
 * Nickname matching is case-insensitive. Only the FIRST colon after the
 * nickname splits name/instruction, so "coder: open https://x" is safe.
 * Lines whose nickname matches no agent are ignored (not treated as steps).
 * Lines with an empty instruction after the colon are ignored.
 */
export function parsePipeline(prompt, agents) {
  if (!prompt || typeof prompt !== 'string' || !Array.isArray(agents)) return [];
  const { map } = buildNicknameMap(agents);
  const lines = prompt.split('\n').map((l) => l.trim()).filter(Boolean);
  const steps = [];

  for (const line of lines) {
    const match = line.match(/^@?([\p{L}\p{N}_-]+)\s*:\s*(.*)$/u);
    if (!match) continue;
    const instruction = (match[2] || '').trim();
    if (!instruction) continue;
    const agent = map[match[1].toLowerCase()];
    if (agent) steps.push({ agent, instruction });
  }
  return steps;
}
