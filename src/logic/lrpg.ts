// Файл для Life RPG: усі блоки цього пристрою (чиста логіка, без мережі).
// Формат описано в life-rpg/docs/English Path ↔ Life RPG.md.
import type { Session } from '../types.ts';

export type Device = 'phone' | 'pc';

export interface LrpgFile {
  app: 'english-path';
  v: 1;
  device: Device;
  updatedAt: string;
  blocks: Array<Required<Pick<Session, 'id' | 'at' | 'date' | 'block' | 'type' | 'minutes'>> & { source?: string }>;
}

export function buildFile(sessions: Session[], device: Device, now: Date = new Date()): LrpgFile {
  // Лише блоки цього пристрою: блоки з іншого пристрою (прийшли синхронізацією) він передає сам.
  const blocks = sessions
    .filter((s) => (s.device ?? device) === device)
    .map(({ id, at, date, block, type, minutes, source }) => ({
      id,
      // Старі блоки без часу — полудень їхнього дня (місцевий час).
      at: at ?? `${date}T12:00:00`,
      date,
      block,
      type,
      minutes,
      ...(source ? { source } : {}),
    }))
    .sort((a, b) => a.at.localeCompare(b.at));
  return { app: 'english-path', v: 1, device, updatedAt: now.toISOString(), blocks };
}

/** base64 для тексту з українськими літерами (btoa сам по собі їх не вміє). */
export function toBase64(text: string): string {
  let bin = '';
  for (const b of new TextEncoder().encode(text)) bin += String.fromCharCode(b);
  return btoa(bin);
}

/** Зворотне до toBase64 (GitHub віддає base64 з переносами рядків — atob їх пропускає). */
export function fromBase64(b64: string): string {
  return new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), (c) => c.charCodeAt(0)));
}
