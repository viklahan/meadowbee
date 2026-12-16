// Browser SpeechSynthesis pronouncer + Web Speech API voice-to-letter spelling parser

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [altIndex: number]: {
        transcript: string;
        confidence: number;
      };
    };
  };
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

const SPOKEN_LETTER_MAP: Record<string, string> = {
  a: 'a', ay: 'a', eh: 'a', hey: 'a', alpha: 'a',
  b: 'b', be: 'b', bee: 'b', bea: 'b', bravo: 'b',
  c: 'c', see: 'c', sea: 'c', si: 'c', cee: 'c', charlie: 'c',
  d: 'd', de: 'd', dee: 'd', delta: 'd',
  e: 'e', ee: 'e', echo: 'e',
  f: 'f', ef: 'f', eff: 'f', foxtrot: 'f',
  g: 'g', gee: 'g', ji: 'g', golf: 'g',
  h: 'h', aitch: 'h', haitch: 'h', age: 'h', hotel: 'h',
  i: 'i', eye: 'i', aye: 'i', india: 'i',
  j: 'j', jay: 'j', jae: 'j', juliet: 'j',
  k: 'k', kay: 'k', okay: 'k', ok: 'k', kilo: 'k',
  l: 'l', el: 'l', ell: 'l', elle: 'l', lima: 'l',
  m: 'm', em: 'm', mike: 'm',
  n: 'n', en: 'n', in: 'n', november: 'n',
  o: 'o', oh: 'o', owe: 'o', oscar: 'o',
  p: 'p', pe: 'p', pee: 'p', pea: 'p', papa: 'p',
  q: 'q', cue: 'q', queue: 'q', kew: 'q', quebec: 'q',
  r: 'r', ar: 'r', are: 'r', our: 'r', romeo: 'r',
  s: 's', es: 's', ess: 's', sierra: 's',
  t: 't', te: 't', tee: 't', tea: 't', tango: 't',
  u: 'u', you: 'u', ewe: 'u', yew: 'u', uniform: 'u',
  v: 'v', ve: 'v', vee: 'v', victor: 'v',
  w: 'w', doubleu: 'w', doubleyou: 'w', whiskey: 'w',
  x: 'x', ex: 'x', eggs: 'x', xray: 'x',
  y: 'y', why: 'y', wye: 'y', yankee: 'y',
  z: 'z', ze: 'z', zee: 'z', zed: 'z', zulu: 'z',
};

/**
 * Parses a spoken spelling transcript (e.g., "b e e", "double l", "c-a-t", or "bee")
 * into clean lowercase letters. Handles both letter-by-letter spelling and when Chrome
 * collapses spaced letters into a word.
 */
export function parseSpokenSpelling(transcript: string, targetWord?: string): string {
  const cleaned = transcript
    .toLowerCase()
    .replace(/[^a-z\s-]/g, ' ')
    .replace(/-/g, ' ')
    .trim();

  if (!cleaned) return '';

  // Remove polite filler words children often say at the start/end
  const rawTokens = cleaned.split(/\s+/).filter(Boolean);
  const tokens = rawTokens.filter(
    (t) => !['um', 'uh', 'umm', 'hmm', 'letter', 'is', 'the', 'word', 'spelled', 'spell'].includes(t)
  );

  // If the child said the entire word at the beginning AND then spelled it (classic Bee habit: "clover, c l o v e r")
  const target = targetWord?.toLowerCase() ?? '';
  let working = [...tokens];
  if (target && working.length > 2 && working[0] === target) {
    working = working.slice(1);
  }
  if (target && working.length > 2 && working[working.length - 1] === target) {
    working = working.slice(0, -1);
  }

  if (target && isWholeWordWithoutSpelling(working, target)) {
    return '';
  }

  let result = '';
  for (let i = 0; i < working.length; i++) {
    const token = working[i];

    // Handle "double u" -> w, or "double <letter>" -> <letter><letter>
    if (token === 'double' && i + 1 < working.length) {
      const next = working[i + 1];
      if (next === 'u' || next === 'you' || next === 'ewe') {
        result += 'w';
        i++;
        continue;
      }
      const mappedNext = SPOKEN_LETTER_MAP[next];
      if (mappedNext) {
        result += mappedNext + mappedNext;
        i++;
        continue;
      }
    }

    // Direct single-letter or phonetic homophone match
    if (SPOKEN_LETTER_MAP[token]) {
      result += SPOKEN_LETTER_MAP[token];
      continue;
    }

    // Sometimes Web Speech merges spelled letters like "clov" or "bee"
    if (/^[a-z]+$/.test(token)) {
      result += token;
    }
  }

  return result;
}

/**
 * Decides whether the child just SAID the word instead of spelling it.
 *
 * Bug this guards (verified): transcript "clover" for target "clover" currently parses to
 * "clover" and is graded CORRECT — the kid never spelled a single letter.
 *
 * Tension: Chrome's recognizer sometimes collapses quickly-spoken letters into one
 * token (e.g. "c a t" -> "cat"), so a blunt rule can punish a kid who DID spell it.
 *
 * @param tokens  filler-stripped, lowercase tokens (leading/trailing repeat of the
 *                word already removed when followed by spelled letters)
 * @param target  the lowercase target word
 * @returns true  -> treat as "not spelled" (parser returns '', game asks to spell it)
 */
export function isWholeWordWithoutSpelling(tokens: string[], target: string): boolean {
  // TODO(V): your call — see the trade-off above. Returning false keeps today's behavior.
  void tokens;
  void target;
  return false;
}

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as {
    SpeechRecognition?: unknown;
    webkitSpeechRecognition?: unknown;
  };
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export function createSpeechRecognizer(callbacks: {
  onStart?: () => void;
  onResult: (rawTranscript: string, isFinal: boolean) => void;
  onError: (code: string, friendlyMessage: string) => void;
  onEnd?: () => void;
}): SpeechRecognitionLike | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!Ctor) return null;

  const rec = new Ctor();
  rec.continuous = true;
  rec.interimResults = true;
  rec.lang = 'en-US';
  rec.maxAlternatives = 3;

  rec.onstart = () => {
    callbacks.onStart?.();
  };

  rec.onresult = (event: SpeechRecognitionEventLike) => {
    let fullTranscript = '';
    let hasFinal = false;
    for (let i = 0; i < event.results.length; i++) {
      const res = event.results[i];
      if (res[0]?.transcript) {
        fullTranscript += ' ' + res[0].transcript;
      }
      if (res.isFinal) {
        hasFinal = true;
      }
    }
    callbacks.onResult(fullTranscript.trim(), hasFinal);
  };

  rec.onerror = (event: { error: string }) => {
    const map: Record<string, string> = {
      'not-allowed': 'Microphone permission is turned off. You can allow it in your browser or use the letter pad below.',
      'no-speech': 'I didn’t hear any letters yet. Tap the microphone and speak clearly, or use the letter pad!',
      'audio-capture': 'No microphone was found on this device. Use the colorful letter pad below to spell!',
      network: 'Voice recognition had a quick hiccup. Try again or spell with the letter pad below.',
      aborted: '',
    };
    const msg = map[event.error] ?? 'Voice helper paused. You can try again or tap letters below.';
    callbacks.onError(event.error, msg);
  };

  rec.onend = () => {
    callbacks.onEnd?.();
  };

  return rec;
}

let cachedVoice: SpeechSynthesisVoice | null = null;

function pickWarmEnglishVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  if (cachedVoice) return cachedVoice;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  const preferred = [
    'Google US English',
    'Samantha',
    'Karen',
    'Moira',
    'Aria',
    'Jenny',
    'Zira',
  ];

  for (const name of preferred) {
    const match = voices.find((v) => v.name.includes(name) && v.lang.startsWith('en'));
    if (match) {
      cachedVoice = match;
      return match;
    }
  }

  const enUS = voices.find((v) => v.lang === 'en-US') || voices.find((v) => v.lang.startsWith('en'));
  cachedVoice = enUS || null;
  return cachedVoice;
}

export function speakText(
  text: string,
  options: { slow?: boolean; onStart?: () => void; onEnd?: () => void } = {}
): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    options.onEnd?.();
    return;
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const voice = pickWarmEnglishVoice();
    if (voice) utterance.voice = voice;
    utterance.lang = 'en-US';
    utterance.rate = options.slow ? 0.68 : 0.92;
    utterance.pitch = 1.04;
    utterance.volume = 1;

    utterance.onstart = () => options.onStart?.();
    utterance.onend = () => options.onEnd?.();
    utterance.onerror = () => options.onEnd?.();

    window.speechSynthesis.speak(utterance);
  } catch {
    options.onEnd?.();
  }
}

export function stopSpeaking(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

/** Masks the target word inside an example sentence so kids don't see the spelling during tests */
export function maskWordInSentence(sentence: string, word: string): string {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`\\b${escaped}(?:s|es|ed|ing|d)?\\b`, 'gi');
  return sentence.replace(regex, '______');
}
