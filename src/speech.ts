// Озвучка англійською через вбудований голос браузера (Web Speech API).
// Працює без інтернету, якщо в телефоні є англійський голос.

let voice: SpeechSynthesisVoice | null | undefined;

function pickVoice(): SpeechSynthesisVoice | null {
  const voices = speechSynthesis.getVoices();
  const en = voices.filter((v) => v.lang.toLowerCase().startsWith('en'));
  return (
    en.find((v) => /en[-_](us|gb)/i.test(v.lang) && v.localService) ??
    en.find((v) => /en[-_](us|gb)/i.test(v.lang)) ??
    en[0] ??
    null
  );
}

export function canSpeak(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

/** Промовляє англійський текст. rate < 1 — повільніше. */
export function speak(text: string, rate = 0.9): void {
  if (!canSpeak()) return;
  if (voice === undefined || voice === null) voice = pickVoice();
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = voice?.lang ?? 'en-US';
  if (voice) u.voice = voice;
  u.rate = rate;
  speechSynthesis.speak(u);
}

if (canSpeak()) {
  speechSynthesis.addEventListener?.('voiceschanged', () => {
    voice = pickVoice();
  });
}
