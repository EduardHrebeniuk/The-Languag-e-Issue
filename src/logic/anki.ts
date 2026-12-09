// Імпорт карток з Anki: файл «Notes in Plain Text» (.txt, табуляція) або CSV / TSV.

export interface ParsedTable {
  rows: string[][];
  /** Назви колонок, якщо Anki записав їх у рядок «#columns:». */
  columns?: string[];
  separator: string;
}

const SEPARATORS: Record<string, string> = { tab: '\t', comma: ',', semicolon: ';', pipe: '|', space: ' ' };

/** Розбирає текст з роздільником; підтримує лапки "..." і переноси рядків усередині них. */
export function parseDelimited(text: string, separator?: string): ParsedTable {
  let sep = separator;
  let columns: string[] | undefined;
  const lines = text.replace(/^﻿/, '').split(/\r?\n/);
  // Службові рядки Anki: #separator:tab, #html:true, #columns:Front	Back, #tags column:3 …
  let start = 0;
  while (start < lines.length && lines[start].startsWith('#')) {
    const [key, ...rest] = lines[start].slice(1).split(':');
    const value = rest.join(':').trim();
    if (key.trim() === 'separator') sep = SEPARATORS[value.toLowerCase()] ?? value;
    if (key.trim() === 'columns') columns = value.split(sep ?? '\t');
    start++;
  }
  const body = lines.slice(start).join('\n');
  sep ??= guessSeparator(body);
  if (columns && sep !== '\t') columns = lines.find((l) => l.startsWith('#columns:'))!.slice(9).split(sep);

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (quoted) {
      if (ch === '"' && body[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && cell === '') quoted = true;
    else if (ch === sep) {
      row.push(cell);
      cell = '';
    } else if (ch === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  if (cell !== '' || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return { rows: rows.filter((r) => r.some((c) => c.trim() !== '')), columns, separator: sep };
}

function guessSeparator(text: string): string {
  const sample = text.split('\n').slice(0, 10).join('\n');
  const count = (s: string) => sample.split(s).length - 1;
  if (count('\t') > 0) return '\t';
  return count(';') > count(',') ? ';' : ',';
}

/** Прибирає з поля Anki HTML-теги, [sound:…], cloze-розмітку {{c1::…}} і зайві пробіли. */
export function cleanField(html: string): string {
  return html
    .replace(/\[sound:[^\]]*\]/g, '')
    .replace(/\{\{c\d+::(.*?)(::[^}]*)?\}\}/g, '$1')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

/** Слово, сховане в cloze-полі Anki: 'I {{c1::play}} Dota' → 'play'. */
export function clozeAnswer(html: string): string | undefined {
  return html.match(/\{\{c\d+::(.*?)(::[^}]*)?\}\}/)?.[1];
}
