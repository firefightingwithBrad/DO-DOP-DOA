/**
 * Choosing a Go Mode voice from the voices installed on the device (iOS, Android or browser).
 *
 * Device voices work offline, cost nothing and need no account. Their quality varies a lot, so
 * the most natural ones (Apple Premium/Enhanced, Google's high-quality voices, browser "Natural"
 * voices) are listed first, and novelty voices are left out.
 */

export interface DeviceVoice {
  identifier: string;
  name: string;
  quality: string;
  language: string;
}

export interface VoiceChoice {
  id: string;
  label: string;
  /** e.g. "Premium · US", "Needs internet · UK". */
  detail: string;
  /** Sounds natural (high-quality / neural voice). */
  natural: boolean;
  /** Other identifiers for the same voice that were merged into this row. */
  aliases: string[];
}

// Apple's novelty and legacy voices (Bells, Bubbles, Zarvox, Eloquence...) sound robotic.
const ROBOTIC = /com\.apple\.(speech\.synthesis|eloquence)|\b(Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Good News|Jester|Organ|Superstar|Trinoids|Whisper|Wobble|Zarvox|Junior|Ralph|Fred|Kathy)\b/i;

const REGION: Record<string, string> = { US: 'US', GB: 'UK', AU: 'Australia', IE: 'Ireland', IN: 'India', ZA: 'South Africa', CA: 'Canada', NZ: 'New Zealand' };

function regionOf(language: string): string {
  const code = language.replace('_', '-').split('-')[1]?.toUpperCase() ?? '';
  return REGION[code] ?? code;
}

function tierOf(v: DeviceVoice): { rank: number; tag?: string } {
  const id = v.identifier.toLowerCase();
  const name = v.name.toLowerCase();
  if (id.includes('.premium.') || name.includes('premium')) return { rank: 0, tag: 'Premium' };
  if (/natural|neural/.test(name)) return { rank: 0, tag: 'Natural' };
  if (v.quality === 'Enhanced' || id.includes('.enhanced.') || name.includes('enhanced')) return { rank: 1, tag: 'Enhanced' };
  if (id.includes('siri')) return { rank: 1, tag: 'Siri' };
  return { rank: 2 };
}

/** Readable name: Android voices are named like "en-us-x-iol-local", so number them instead. */
function displayName(v: DeviceVoice, index: number): string {
  if (/^[a-z]{2,3}[-_][a-z]{2}[-_]x[-_]/i.test(v.name) || !v.name.trim()) return `Voice ${index + 1}`;
  return v.name
    .replace(/\s*\((premium|enhanced|natural)\)/gi, '')
    .replace(/\s+-\s+English.*$/i, '')
    .replace(/^(Microsoft|Google)\s+/, '')
    .replace(/\s+Online/i, '')
    .trim();
}

/** English voices worth offering, most natural first. */
export function rankVoices(voices: readonly DeviceVoice[]): VoiceChoice[] {
  const seen = new Set<string>();
  const english = voices.filter((v) => {
    if (!/^en([-_]|$)/i.test(v.language) || ROBOTIC.test(`${v.identifier} ${v.name}`) || seen.has(v.identifier)) return false;
    seen.add(v.identifier);
    return true;
  });
  const sorted = english
    .map((v) => ({ v, tier: tierOf(v), us: /^en[-_]us/i.test(v.language) ? 0 : 1 }))
    .sort((a, b) => a.tier.rank - b.tier.rank || a.us - b.us || a.v.name.localeCompare(b.v.name));
  // iOS (Safari and the app) can list the same voice more than once, e.g. a compact and a
  // higher-quality copy of "Samantha". Show one row per name and region, keeping the best copy
  // (the list is already sorted best first) and remembering the others as aliases.
  const byKey = new Map<string, VoiceChoice>();
  const choices: VoiceChoice[] = [];
  sorted.forEach(({ v, tier }) => {
    const online = /network|online/i.test(`${v.identifier} ${v.name}`);
    const detail = [tier.tag, online ? 'Needs internet' : undefined, regionOf(v.language)].filter(Boolean).join(' · ');
    const label = displayName(v, choices.length);
    const key = /^Voice \d+$/.test(label) ? v.identifier : `${label.toLowerCase()}|${regionOf(v.language)}|${online}`;
    const existing = byKey.get(key);
    if (existing) {
      existing.aliases.push(v.identifier);
      return;
    }
    const choice = { id: v.identifier, label, detail, natural: tier.rank === 0 || (tier.rank === 1 && tier.tag !== 'Siri'), aliases: [] as string[] };
    byKey.set(key, choice);
    choices.push(choice);
  });
  return choices;
}

/** The saved voice if it is still installed, otherwise the best natural one, otherwise the system default. */
export function pickVoice(choices: readonly VoiceChoice[], savedId: string | null): string | undefined {
  const saved = savedId ? choices.find((c) => c.id === savedId || c.aliases.includes(savedId)) : undefined;
  if (saved) return saved.id;
  return choices.find((c) => c.natural)?.id;
}

export const VOICE_SAMPLE = "Hi, I'm your Go Mode voice. I'll read each question, give you time to think, then tell you the answer.";
