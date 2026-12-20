export type VoiceAssessorLang = 'en-IN' | 'ta-IN' | 'hi-IN';

export type ParsedVoiceIntent =
  | { type: 'start_flamingo' }
  | { type: 'next_athlete' }
  | { type: 'record_reps'; reps: number }
  | { type: 'query_district'; district: string }
  | { type: 'query_athlete'; query: string }
  | { type: 'query_total_reps' }
  | { type: 'query_strict_runs' }
  | { type: 'query_top_district' }
  | { type: 'query_athlete_count' }
  | { type: 'export_csv' }
  | { type: 'unknown'; raw: string };

const KNOWN_DISTRICTS = [
  'chennai',
  'coimbatore',
  'madurai',
  'salem',
  'trichy',
  'tiruchirappalli',
  'tirunelveli',
  'erode',
  'vellore',
  'thoothukudi',
  'thanjavur',
];

/**
 * Parses English, Tamil, and Hindi voice assessor commands & admin data queries.
 */
export function parseVoiceAssessorCommand(rawText: string): ParsedVoiceIntent {
  const clean = rawText.trim();
  const lower = clean.toLowerCase();

  // Flamingo balance test
  if (
    lower.includes('flamingo') ||
    clean.includes('ஃபிளமிங்கோ') ||
    clean.includes('फ्लेमिंगो') ||
    clean.includes('संतुलन')
  ) {
    return { type: 'start_flamingo' };
  }

  // Next athlete
  if (
    lower.includes('next athlete') ||
    lower.includes('next player') ||
    clean.includes('அடுத்த வீரர்') ||
    clean.includes('अगला खिलाड़ी') ||
    clean.includes('अगले खिलाड़ी')
  ) {
    return { type: 'next_athlete' };
  }

  // Record N reps (e.g. "record 42 reps", "42 reps", "42 எண்ணிக்கை", "42 रेप रिकॉर्ड")
  const repMatch = lower.match(/(?:record|log|save|பதிவு|रिकॉर्ड)?\s*(\d{1,3})\s*(?:reps?|count|எண்ணிக்கை|முறை|रेप|बार)/i);
  if (repMatch) {
    return { type: 'record_reps', reps: Number(repMatch[1]) };
  }
  const bareRecord = lower.match(/(?:record|log|save)\s+(\d{1,3})\b/);
  if (bareRecord) {
    return { type: 'record_reps', reps: Number(bareRecord[1]) };
  }

  // Export CSV
  if (
    lower.includes('export') ||
    lower.includes('csv') ||
    clean.includes('ஏற்றுமதி') ||
    clean.includes('निर्यात')
  ) {
    return { type: 'export_csv' };
  }

  // Top district
  if (
    lower.includes('top district') ||
    lower.includes('best district') ||
    lower.includes('leading district') ||
    clean.includes('சிறந்த மாவட்டம்') ||
    clean.includes('शीर्ष जिला') ||
    clean.includes('सबसे अच्छा जिला')
  ) {
    return { type: 'query_top_district' };
  }

  // Total reps
  if (
    lower.includes('total rep') ||
    lower.includes('how many rep') ||
    clean.includes('மொத்த எண்ணிக்கை') ||
    clean.includes('कुल रेप') ||
    clean.includes('कुल दोहराव')
  ) {
    return { type: 'query_total_reps' };
  }

  // Strict runs / assessments
  if (
    lower.includes('strict') ||
    clean.includes('கடுமை') ||
    clean.includes('सख्त')
  ) {
    return { type: 'query_strict_runs' };
  }

  // Athlete count
  if (
    lower.includes('how many athlete') ||
    lower.includes('how many player') ||
    lower.includes('total athlete') ||
    clean.includes('எத்தனை வீரர்') ||
    clean.includes('कितने खिलाड़ी')
  ) {
    return { type: 'query_athlete_count' };
  }

  // District filter query
  const matchedDistrict = KNOWN_DISTRICTS.find((d) => lower.includes(d));
  if (matchedDistrict) {
    return {
      type: 'query_district',
      district: matchedDistrict.charAt(0).toUpperCase() + matchedDistrict.slice(1),
    };
  }

  // Athlete lookup ("show Karthik", "find Ananya", etc.)
  const athleteMatch = clean.match(/(?:show|find|open|player|athlete|காட்டு|दिखाओ)\s+([a-zA-Z\u0900-\u097F\u0B80-\u0BFF\s.]{2,28})/i);
  if (athleteMatch) {
    return { type: 'query_athlete', query: athleteMatch[1].trim() };
  }

  return { type: 'unknown', raw: clean };
}

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as {
    SpeechRecognition?: unknown;
    webkitSpeechRecognition?: unknown;
  };
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export function startVoiceRecognition(
  lang: VoiceAssessorLang,
  handlers: {
    onResult: (transcript: string) => void;
    onError: (err: string) => void;
    onEnd: () => void;
  }
): { stop: () => void } | null {
  if (!isSpeechRecognitionSupported()) {
    handlers.onError('Voice recognition is not supported in this browser — use the command box below.');
    handlers.onEnd();
    return null;
  }
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  };
  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!Ctor) return null;

  try {
    const rec = new Ctor();
    rec.lang = lang;
    rec.continuous = false;
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (event) => {
      const text = event.results?.[0]?.[0]?.transcript ?? '';
      if (text) handlers.onResult(text);
    };
    rec.onerror = (event) => handlers.onError(event.error || 'mic-error');
    rec.onend = () => handlers.onEnd();
    rec.start();
    return { stop: () => rec.stop() };
  } catch (err) {
    handlers.onError(String(err));
    handlers.onEnd();
    return null;
  }
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function speakAssessorResponse(text: string, lang: VoiceAssessorLang): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text.trim()) return;
  try {
    const synth = window.speechSynthesis;
    synth.cancel();
    // Resume if browser suspended speech synthesis queue
    if (typeof synth.resume === 'function') {
      synth.resume();
    }
    const utt = new window.SpeechSynthesisUtterance(text);
    utt.lang = lang;
    utt.volume = 1;
    utt.rate = lang === 'en-IN' ? 1.0 : 0.94;
    // Pick best matching installed voice for EN/TA/HI if available
    const voices = typeof synth.getVoices === 'function' ? synth.getVoices() : [];
    const base = lang.split('-')[0].toLowerCase();
    const matched =
      voices.find((v) => v.lang.toLowerCase() === lang.toLowerCase()) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(base));
    if (matched) {
      utt.voice = matched;
    }
    synth.speak(utt);
  } catch {
    // ignore speech autoplay blocks
  }
}
