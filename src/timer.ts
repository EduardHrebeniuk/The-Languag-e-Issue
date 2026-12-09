// Таймер блоку на 15 хвилин.
// Час рахується від моменту старту (а не «тік за тіком»), тому таймер
// не збивається, якщо телефон заблоковано або сторінку перезавантажено.
import { addSession, getMeta, newId, setMeta } from './db.ts';
import { BLOCK_MINUTES } from './logic/day.ts';
import type { Block, Session, SessionType, TimerState } from './types.ts';

const KEY = 'timer';
const DURATION_MS = BLOCK_MINUTES * 60 * 1000;

let state: TimerState | null = null;
let audio: AudioContext | null = null;
const listeners = new Set<() => void>();

export function onTimerChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function emit(): void {
  listeners.forEach((fn) => fn());
}

async function save(): Promise<void> {
  await setMeta(KEY, state ?? undefined);
  emit();
}

export async function loadTimer(): Promise<void> {
  state = (await getMeta<TimerState>(KEY)) ?? null;
  await checkTimer();
}

export function timerState(): TimerState | null {
  return state;
}

export function elapsedMs(): number {
  if (!state) return 0;
  return state.accumulatedMs + (state.startedAt ? Date.now() - state.startedAt : 0);
}

export function remainingMs(): number {
  return Math.max(0, DURATION_MS - elapsedMs());
}

export function isRunning(): boolean {
  return !!state?.startedAt;
}

export async function startTimer(date: string, block: Block, type: SessionType): Promise<void> {
  unlockSound();
  state = { date, block, type, startedAt: Date.now(), accumulatedMs: 0 };
  await save();
}

export async function setTimerType(type: SessionType): Promise<void> {
  if (!state) return;
  state.type = type;
  await save();
}

export async function pauseTimer(): Promise<void> {
  if (!state?.startedAt) return;
  state.accumulatedMs += Date.now() - state.startedAt;
  state.startedAt = null;
  await save();
}

export async function resumeTimer(): Promise<void> {
  if (!state || state.startedAt) return;
  unlockSound();
  state.startedAt = Date.now();
  await save();
}

export async function cancelTimer(): Promise<void> {
  state = null;
  await save();
}

/** Завершити блок зараз і записати фактичні хвилини (мінімум 1). */
export async function finishTimer(source?: string): Promise<Session | null> {
  if (!state) return null;
  const minutes = Math.min(BLOCK_MINUTES, Math.max(1, Math.round(elapsedMs() / 60000)));
  return complete(minutes, source);
}

let pendingSource: string | undefined;
export function getPendingSource(): string {
  return pendingSource ?? '';
}
/** Назва відео/тексту, яку ввели під час таймера — збережеться з блоком. */
export function setPendingSource(src: string): void {
  pendingSource = src.trim() || undefined;
}

async function complete(minutes: number, source?: string): Promise<Session> {
  const s = state!;
  const session: Session = {
    id: newId(),
    date: s.date,
    block: s.block,
    type: s.type,
    minutes,
    source: source ?? pendingSource,
  };
  pendingSource = undefined;
  state = null;
  await addSession(session);
  await save();
  return session;
}

/** Викликається щосекунди: якщо 15 хв минули — записує блок і дає сигнал. */
export async function checkTimer(): Promise<Session | null> {
  if (!state || remainingMs() > 0) return null;
  const session = await complete(BLOCK_MINUTES);
  ding();
  return session;
}

// ---- Звуковий сигнал (без сповіщень) ----

function unlockSound(): void {
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') void audio.resume();
  } catch {
    audio = null;
  }
}

function ding(): void {
  try {
    navigator.vibrate?.([200, 100, 200]);
  } catch {
    /* немає вібрації */
  }
  if (!audio) return;
  const now = audio.currentTime;
  [0, 0.25].forEach((offset, i) => {
    const osc = audio!.createOscillator();
    const gain = audio!.createGain();
    osc.frequency.value = i === 0 ? 660 : 880;
    gain.gain.setValueAtTime(0.0001, now + offset);
    gain.gain.exponentialRampToValueAtTime(0.25, now + offset + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.4);
    osc.connect(gain).connect(audio!.destination);
    osc.start(now + offset);
    osc.stop(now + offset + 0.45);
  });
}
