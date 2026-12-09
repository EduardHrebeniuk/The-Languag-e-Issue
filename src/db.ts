// Сховище в браузері (IndexedDB). Дані живуть лише на цьому пристрої,
// тому є експорт/імпорт у JSON-файл — це і є резервна копія.
import type {
  Attempt,
  Card,
  DayPlan,
  ErrorEntry,
  ExportFile,
  LevelCheck,
  LibraryItem,
  ReaderText,
  Review,
  Session,
  WordStatus,
} from './types.ts';
import type { Device } from './logic/lrpg.ts';
import { SYNC_META, SYNC_STORES, fingerprint, toData, type LocalOp, type SyncData } from './logic/sync-merge.ts';

const DB_NAME = 'english-path';
const DB_VERSION = 4;

type StoreName =
  | 'sessions'
  | 'days'
  | 'meta'
  | 'errors'
  | 'attempts'
  | 'cards'
  | 'reviews'
  | 'words'
  | 'texts'
  | 'library'
  | 'levels';

const LIST_STORES = ['sessions', 'days', 'errors', 'attempts', 'cards', 'reviews', 'words', 'texts', 'library', 'levels'] as const;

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
      // V4: статуси слів, тексти Читалки, Бібліотека, перевірки рівня.
      if (!db.objectStoreNames.contains('words')) db.createObjectStore('words', { keyPath: 'lemma' });
      if (!db.objectStoreNames.contains('texts')) db.createObjectStore('texts', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('library')) db.createObjectStore('library', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('levels')) db.createObjectStore('levels', { keyPath: 'date' });
    };
    // Інша вкладка зі старою версією застосунку тримає базу — оновлення бази чекає.
    req.onblocked = () => onBlocked?.();
    req.onsuccess = () => {
      const db = req.result;
      // Нова версія застосунку в іншій вкладці хоче оновити базу: відпускаємо її й перезавантажуємось.
      db.onversionchange = () => {
        db.close();
        location.reload();
      };
      resolve(db);
    };
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

let onBlocked: (() => void) | undefined;

/** Що показати, якщо база чекає, поки закриються старі вкладки. */
export function setOnBlocked(fn: () => void): void {
  onBlocked = fn;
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
  await wrap((await store('sessions', 'readwrite')).put({ at: new Date().toISOString(), ...(deviceTag ? { device: deviceTag } : {}), ...s }));
  onSessions?.();
  changed();
}

export async function deleteSession(id: string): Promise<void> {
  await wrap((await store('sessions', 'readwrite')).delete(id));
  onSessions?.();
  changed();
}

let onSessions: (() => void) | undefined;
let onChange: (() => void) | undefined;
let deviceTag: Device | undefined;

/** Блоки змінились — передати їх у Life RPG. */
export function setOnSessionsChanged(fn: () => void): void {
  onSessions = fn;
}

/** Будь-які дані змінились — синхронізувати з іншим пристроєм. */
export function setOnDataChanged(fn: () => void): void {
  onChange = fn;
}

/** На якому пристрої записано новий блок (щоб у Life RPG кожен блок рахувався один раз). */
export function setDeviceTag(d: Device | undefined): void {
  deviceTag = d;
}

function changed(): void {
  onChange?.();
}

// ---- Тип дня ----

export async function allDays(): Promise<DayPlan[]> {
  return wrap((await store('days')).getAll() as IDBRequest<DayPlan[]>);
}

export async function setDay(plan: DayPlan): Promise<void> {
  await wrap((await store('days', 'readwrite')).put(plan));
  changed();
}

// ---- Журнал помилок і відповіді ----

export async function allErrors(): Promise<ErrorEntry[]> {
  return wrap((await store('errors')).getAll() as IDBRequest<ErrorEntry[]>);
}

export async function putError(e: ErrorEntry): Promise<void> {
  await wrap((await store('errors', 'readwrite')).put(e));
  changed();
}

export async function deleteError(id: string): Promise<void> {
  await wrap((await store('errors', 'readwrite')).delete(id));
  changed();
}

export async function allAttempts(): Promise<Attempt[]> {
  return wrap((await store('attempts')).getAll() as IDBRequest<Attempt[]>);
}

export async function addAttempt(a: Attempt): Promise<void> {
  await wrap((await store('attempts', 'readwrite')).put(a));
  changed();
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
  changed();
}

/** Додає багато карток однією транзакцією (імпорт з Anki). */
export async function putCards(cards: Card[]): Promise<void> {
  const db = await open();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction('cards', 'readwrite');
    const st = tx.objectStore('cards');
    cards.forEach((c) => st.put(c));
    tx.oncomplete = () => {
      resolve();
      changed();
    };
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export async function deleteCard(id: string): Promise<void> {
  await wrap((await store('cards', 'readwrite')).delete(id));
  changed();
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
    tx.oncomplete = () => {
      resolve();
      changed();
    };
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

// ---- Читалка, Бібліотека, рівень ----

async function getAll<T>(name: StoreName): Promise<T[]> {
  return wrap((await store(name)).getAll() as IDBRequest<T[]>);
}

async function put(name: StoreName, value: unknown): Promise<void> {
  await wrap((await store(name, 'readwrite')).put(value));
  changed();
}

async function remove(name: StoreName, key: string): Promise<void> {
  await wrap((await store(name, 'readwrite')).delete(key));
  changed();
}

export const allWordStatuses = () => getAll<WordStatus>('words');
export const putWordStatus = (w: WordStatus) => put('words', w);

/** Позначає багато слів одним записом (кнопка «решту — знаю»). */
export async function putWordStatuses(list: WordStatus[]): Promise<void> {
  const db = await open();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction('words', 'readwrite');
    const st = tx.objectStore('words');
    list.forEach((w) => st.put(w));
    tx.oncomplete = () => {
      resolve();
      changed();
    };
    tx.onerror = () => reject(tx.error);
  });
}

export const allTexts = () => getAll<ReaderText>('texts');
export const getText = async (id: string) => wrap((await store('texts')).get(id) as IDBRequest<ReaderText | undefined>);
export const putText = (t: ReaderText) => put('texts', t);
export const deleteText = (id: string) => remove('texts', id);

export const allLibrary = () => getAll<LibraryItem>('library');
export const putLibraryItem = (i: LibraryItem) => put('library', i);
export const deleteLibraryItem = (id: string) => remove('library', id);

export const allLevels = () => getAll<LevelCheck>('levels');
export const putLevel = (l: LevelCheck) => put('levels', l);
export const deleteLevel = (date: string) => remove('levels', date);

// ---- Різне (етап, таймер) ----

export async function getMeta<T>(key: string): Promise<T | undefined> {
  return wrap((await store('meta')).get(key) as IDBRequest<T | undefined>);
}

export async function setMeta(key: string, value: unknown): Promise<void> {
  const st = await store('meta', 'readwrite');
  if (value === undefined) await wrap(st.delete(key));
  else await wrap(st.put(value, key));
  if ((SYNC_META as readonly string[]).includes(key)) changed();
}

async function allMeta(): Promise<Record<string, unknown>> {
  const st = await store('meta');
  const keys = (await wrap(st.getAllKeys())) as string[];
  const st2 = await store('meta');
  const values = await wrap(st2.getAll());
  const out: Record<string, unknown> = {};
  keys.forEach((k, i) => {
    if (!k.startsWith('lrpg')) out[k] = values[i];
  });
  return out;
}

// ---- Синхронізація між пристроями ----

/** Усі дані, що синхронізуються, у вигляді «розділ → ключ → запис». */
export async function readSyncData(): Promise<SyncData> {
  const lists: Record<string, unknown[]> = {};
  for (const name of SYNC_STORES) lists[name] = await getAll(name);
  const meta: Record<string, unknown> = {};
  for (const k of SYNC_META) meta[k] = await getMeta(k);
  return toData(lists, meta);
}

/**
 * Записує в базу результат злиття однією транзакцією.
 * Якщо запис тут встиг змінитись, поки йшла синхронізація, — не чіпаємо його (поїде наступного разу).
 * Повертає, скільки записів пропущено.
 */
export async function applySyncOps(ops: LocalOp[]): Promise<number> {
  if (!ops.length) return 0;
  const db = await open();
  let skipped = 0;
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([...SYNC_STORES, 'meta'], 'readwrite');
    for (const op of ops) {
      const st = tx.objectStore(op.part);
      const req = st.get(op.key);
      req.onsuccess = () => {
        const now = req.result as unknown;
        const same = now === undefined ? op.was === undefined : op.was !== undefined && fingerprint(now) === fingerprint(op.was);
        if (!same) {
          skipped++;
          return;
        }
        if (op.value === undefined) st.delete(op.key);
        else if (op.part === 'meta') st.put(op.value, op.key);
        else st.put(op.value);
      };
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
  return skipped;
}

/** Старі блоки без позначки пристрою — зроблені тут (до синхронізації кожен пристрій бачив лише свої). */
export async function tagOwnSessions(device: Device): Promise<void> {
  const list = (await allSessions()).filter((s) => !s.device);
  if (!list.length) return;
  const db = await open();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction('sessions', 'readwrite');
    list.forEach((s) => tx.objectStore('sessions').put({ ...s, device }));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

// ---- Експорт / імпорт ----

export async function exportAll(): Promise<ExportFile> {
  return {
    app: 'english-path',
    version: 4,
    exportedAt: new Date().toISOString(),
    sessions: await allSessions(),
    days: await allDays(),
    errors: await allErrors(),
    attempts: await allAttempts(),
    cards: await allCards(),
    reviews: await allReviews(),
    words: await allWordStatuses(),
    texts: await allTexts(),
    library: await allLibrary(),
    levels: await allLevels(),
    meta: await allMeta(),
  };
}

/** Перевіряє файл і повертає зрозумілу помилку українською, якщо щось не так. */
export function validateExport(data: unknown): ExportFile {
  const d = data as Partial<ExportFile>;
  if (!d || typeof d !== 'object' || d.app !== 'english-path') {
    throw new Error('Це не файл резервної копії English Path.');
  }
  if (![1, 2, 3, 4].includes(d.version as number)) throw new Error(`Невідома версія файлу: ${String(d.version)}.`);
  if (!Array.isArray(d.sessions) || !Array.isArray(d.days)) {
    throw new Error('У файлі бракує розділів sessions або days.');
  }
  for (const s of d.sessions) {
    if (!s || typeof s.id !== 'string' || typeof s.date !== 'string' || typeof s.minutes !== 'number') {
      throw new Error('У файлі є пошкоджений запис блоку.');
    }
  }
  for (const key of ['errors', 'attempts', 'cards', 'reviews', 'words', 'texts', 'library', 'levels'] as const) {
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
    words: d.words ?? [],
    texts: d.texts ?? [],
    library: d.library ?? [],
    levels: d.levels ?? [],
    meta: d.meta ?? {},
  } as ExportFile;
}

/** Замінює всі дані вмістом файлу (одна транзакція: або все, або нічого). */
export async function importAll(file: ExportFile): Promise<void> {
  const keep = await Promise.all(LRPG_KEYS.map(async (k) => [k, await getMeta(k)] as const));
  const db = await open();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([...LIST_STORES, 'meta'], 'readwrite');
    for (const name of LIST_STORES) {
      const st = tx.objectStore(name);
      st.clear();
      ((file[name] as unknown[] | undefined) ?? []).forEach((item) => st.put(item));
    }
    const meta = tx.objectStore('meta');
    meta.clear();
    Object.entries(file.meta).forEach(([k, v]) => {
      if (!k.startsWith('lrpg')) meta.put(v, k);
    });
    keep.forEach(([k, v]) => v !== undefined && meta.put(v, k));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

const LRPG_KEYS = ['lrpg', 'lrpgSha', 'lrpgStatus'];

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
