// Сховище в браузері (IndexedDB). Дані живуть лише на цьому пристрої,
// тому є експорт/імпорт у JSON-файл — це і є резервна копія.
import type { Attempt, Card, DayPlan, ErrorEntry, ExportFile, Review, Session } from './types.ts';

const DB_NAME = 'english-path';
const DB_VERSION = 3;

type StoreName = 'sessions' | 'days' | 'meta' | 'errors' | 'attempts' | 'cards' | 'reviews';

let dbPromise: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('sessions')) {
        const s = db.createObjectStore('sessions', { keyPath: 'id' });
        s.createIndex('date', 'date');
      }
      if (!db.objectStoreNames.contains('days')) db.createObjectStore('days', { keyPath: 'date' });
      if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta');
      // V2: журнал помилок і відповіді у вправах «Каркаса речення».
      if (!db.objectStoreNames.contains('errors')) db.createObjectStore('errors', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('attempts')) db.createObjectStore('attempts', { keyPath: 'id' });
      // V3: картки «Словника» і відповіді в повторах.
      if (!db.objectStoreNames.contains('cards')) db.createObjectStore('cards', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('reviews')) db.createObjectStore('reviews', { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

function wrap<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function store(name: StoreName, mode: IDBTransactionMode = 'readonly'): Promise<IDBObjectStore> {
  const db = await open();
  return db.transaction(name, mode).objectStore(name);
}

// ---- Блоки (сесії) ----

export async function allSessions(): Promise<Session[]> {
  return wrap((await store('sessions')).getAll() as IDBRequest<Session[]>);
}

export async function sessionsOn(date: string): Promise<Session[]> {
  const st = await store('sessions');
  return wrap(st.index('date').getAll(date) as IDBRequest<Session[]>);
}

export async function addSession(s: Session): Promise<void> {
  await wrap((await store('sessions', 'readwrite')).put(s));
}

export async function deleteSession(id: string): Promise<void> {
  await wrap((await store('sessions', 'readwrite')).delete(id));
}

// ---- Тип дня ----

export async function allDays(): Promise<DayPlan[]> {
  return wrap((await store('days')).getAll() as IDBRequest<DayPlan[]>);
}

export async function setDay(plan: DayPlan): Promise<void> {
  await wrap((await store('days', 'readwrite')).put(plan));
}

// ---- Журнал помилок і відповіді ----

export async function allErrors(): Promise<ErrorEntry[]> {
  return wrap((await store('errors')).getAll() as IDBRequest<ErrorEntry[]>);
}

export async function putError(e: ErrorEntry): Promise<void> {
  await wrap((await store('errors', 'readwrite')).put(e));
}

export async function deleteError(id: string): Promise<void> {
  await wrap((await store('errors', 'readwrite')).delete(id));
}

export async function allAttempts(): Promise<Attempt[]> {
  return wrap((await store('attempts')).getAll() as IDBRequest<Attempt[]>);
}

export async function addAttempt(a: Attempt): Promise<void> {
  await wrap((await store('attempts', 'readwrite')).put(a));
}

// ---- Словник ----

export async function allCards(): Promise<Card[]> {
  return wrap((await store('cards')).getAll() as IDBRequest<Card[]>);
}

export async function getCard(id: string): Promise<Card | undefined> {
  return wrap((await store('cards')).get(id) as IDBRequest<Card | undefined>);
}

export async function putCard(c: Card): Promise<void> {
  await wrap((await store('cards', 'readwrite')).put(c));
}

/** Додає багато карток однією транзакцією (імпорт з Anki). */
export async function putCards(cards: Card[]): Promise<void> {
  const db = await open();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction('cards', 'readwrite');
    const st = tx.objectStore('cards');
    cards.forEach((c) => st.put(c));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export async function deleteCard(id: string): Promise<void> {
  await wrap((await store('cards', 'readwrite')).delete(id));
}

export async function allReviews(): Promise<Review[]> {
  return wrap((await store('reviews')).getAll() as IDBRequest<Review[]>);
}

/** Зберігає відповідь і оновлену картку разом. */
export async function saveReview(card: Card, review: Review): Promise<void> {
  const db = await open();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(['cards', 'reviews'], 'readwrite');
    tx.objectStore('cards').put(card);
    tx.objectStore('reviews').put(review);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

// ---- Різне (етап, таймер) ----

export async function getMeta<T>(key: string): Promise<T | undefined> {
  return wrap((await store('meta')).get(key) as IDBRequest<T | undefined>);
}

export async function setMeta(key: string, value: unknown): Promise<void> {
  const st = await store('meta', 'readwrite');
  if (value === undefined) await wrap(st.delete(key));
  else await wrap(st.put(value, key));
}

async function allMeta(): Promise<Record<string, unknown>> {
  const st = await store('meta');
  const keys = (await wrap(st.getAllKeys())) as string[];
  const st2 = await store('meta');
  const values = await wrap(st2.getAll());
  const out: Record<string, unknown> = {};
  keys.forEach((k, i) => (out[k] = values[i]));
  return out;
}

// ---- Експорт / імпорт ----

export async function exportAll(): Promise<ExportFile> {
  return {
    app: 'english-path',
    version: 3,
    exportedAt: new Date().toISOString(),
    sessions: await allSessions(),
    days: await allDays(),
    errors: await allErrors(),
    attempts: await allAttempts(),
    cards: await allCards(),
    reviews: await allReviews(),
    meta: await allMeta(),
  };
}

/** Перевіряє файл і повертає зрозумілу помилку українською, якщо щось не так. */
export function validateExport(data: unknown): ExportFile {
  const d = data as Partial<ExportFile>;
  if (!d || typeof d !== 'object' || d.app !== 'english-path') {
    throw new Error('Це не файл резервної копії English Path.');
  }
  if (d.version !== 1 && d.version !== 2 && d.version !== 3) throw new Error(`Невідома версія файлу: ${String(d.version)}.`);
  if (!Array.isArray(d.sessions) || !Array.isArray(d.days)) {
    throw new Error('У файлі бракує розділів sessions або days.');
  }
  for (const s of d.sessions) {
    if (!s || typeof s.id !== 'string' || typeof s.date !== 'string' || typeof s.minutes !== 'number') {
      throw new Error('У файлі є пошкоджений запис блоку.');
    }
  }
  for (const key of ['errors', 'attempts', 'cards', 'reviews'] as const) {
    if (d[key] !== undefined && !Array.isArray(d[key])) throw new Error(`Розділ ${key} пошкоджено.`);
  }
  for (const c of d.cards ?? []) {
    if (!c || typeof c.id !== 'string' || typeof c.front !== 'string' || typeof c.due !== 'string') {
      throw new Error('У файлі є пошкоджена картка словника.');
    }
  }
  return {
    ...d,
    errors: d.errors ?? [],
    attempts: d.attempts ?? [],
    cards: d.cards ?? [],
    reviews: d.reviews ?? [],
    meta: d.meta ?? {},
  } as ExportFile;
}

/** Замінює всі дані вмістом файлу (одна транзакція: або все, або нічого). */
export async function importAll(file: ExportFile): Promise<void> {
  const db = await open();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(['sessions', 'days', 'meta', 'errors', 'attempts', 'cards', 'reviews'], 'readwrite');
    const lists: Array<[StoreName, unknown[]]> = [
      ['sessions', file.sessions],
      ['days', file.days],
      ['errors', file.errors ?? []],
      ['attempts', file.attempts ?? []],
      ['cards', file.cards ?? []],
      ['reviews', file.reviews ?? []],
    ];
    for (const [name, items] of lists) {
      const st = tx.objectStore(name);
      st.clear();
      items.forEach((item) => st.put(item));
    }
    const meta = tx.objectStore('meta');
    meta.clear();
    Object.entries(file.meta).forEach(([k, v]) => meta.put(v, k));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

/** Просимо браузер не видаляти дані, коли мало місця. */
export async function askPersistentStorage(): Promise<void> {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) {
      await navigator.storage.persist();
    }
  } catch {
    /* не критично */
  }
}

export function newId(): string {
  return crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
