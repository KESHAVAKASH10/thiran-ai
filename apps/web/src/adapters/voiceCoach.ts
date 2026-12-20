import type { LanguageCode } from '@thiran/contracts';

let lastSpokenText = '';
let lastSpokenAt = 0;

export function isVoiceCoachSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance !== 'undefined'
  );
}

export function stopVoiceCoach(): void {
  if (!isVoiceCoachSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore restricted browser speech errors
  }
}

/**
 * Speaks camera setup instructions, sudden pause alerts, resume prompts, and
 * celebration messages in English (`en-US`) or Tamil (`ta-IN`).
 * Deduplicates repeated messages unless `priority: true` (for unexpected pauses/goal completion).
 */
export function speakVoiceInstruction(
  text: string,
  language: LanguageCode,
  enabled: boolean,
  options?: { priority?: boolean; cooldownMs?: number }
): void {
  if (!enabled || !text.trim() || !isVoiceCoachSupported()) return;

  const now = Date.now();
  const cooldown = options?.cooldownMs ?? 2800;
  if (!options?.priority && text === lastSpokenText && now - lastSpokenAt < cooldown) {
    return;
  }
  if (!options?.priority && now - lastSpokenAt < 1400) {
    return;
  }

  lastSpokenText = text;
  lastSpokenAt = now;

  try {
    if (options?.priority) {
      window.speechSynthesis.cancel();
    }
    const utterance = new window.SpeechSynthesisUtterance(text);
    utterance.lang = language === 'ta' ? 'ta-IN' : 'en-US';
    utterance.rate = language === 'ta' ? 0.94 : 1.0;
    utterance.volume = 1;
    window.speechSynthesis.speak(utterance);
  } catch {
    // ignore blocked autoplay speech in headless browsers
  }
}
