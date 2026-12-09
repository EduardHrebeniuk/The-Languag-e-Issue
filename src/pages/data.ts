// «Дані»: етап навчання, резервна копія (експорт/імпорт JSON).
import { exportAll, getMeta, importAll, setMeta, validateExport } from '../db.ts';
import { dateKey } from '../logic/day.ts';
import { STAGE_NAMES } from '../logic/plan.ts';
import { loadTimer } from '../timer.ts';
import type { Stage } from '../types.ts';
import { fill, h, toast } from '../ui.ts';
import { getLrpg, markDirty, saveLrpg, syncLrpg, type LrpgStatus } from '../lrpg-sync.ts';
import type { Device } from '../logic/lrpg.ts';

export async function renderData(root: HTMLElement): Promise<void> {
  const stage: Stage = (await getMeta<Stage>('stage')) ?? 0;
  const lastExport = await getMeta<string>('lastExport');
  const lrpg = await getLrpg();
  const lrpgStatus = await getMeta<LrpgStatus>('lrpgStatus');
  const syncStatus = await getMeta<LrpgStatus>('lrpgSyncStatus');
  const token = h('input', { class: 'input', type: 'password', autocomplete: 'off', placeholder: lrpg?.token ? 'збережено — встав новий, щоб замінити' : 'github_pat_…' }) as HTMLInputElement;
  const repo = h('input', { class: 'input', value: lrpg ? `${lrpg.owner}/${lrpg.repo}` : 'EduardHrebeniuk/life-rpg-data' }) as HTMLInputElement;
  const device = h('select', { class: 'input' },
    h('option', { value: 'phone', selected: lrpg?.device !== 'pc' }, 'Телефон'),
    h('option', { value: 'pc', selected: lrpg?.device === 'pc' }, 'ПК'),
  ) as HTMLSelectElement;

  const stageSelect = h('select', {
    class: 'input',
    id: 'stage',
    onchange: async (e: Event) => {
      const v = Number((e.target as HTMLSelectElement).value) as Stage;
      await setMeta('stage', v);
      toast(`Етап: ${v}. ${STAGE_NAMES[v]}`);
    },
  },
    ...([0, 1, 2, 3, 4] as Stage[]).map((s) =>
      h('option', { value: s, selected: s === stage }, `${s}. ${STAGE_NAMES[s]}`),
    ),
  );

  const fileInput = h('input', {
    type: 'file',
    accept: 'application/json,.json',
    hidden: true,
    onchange: async (e: Event) => {
      const input = e.target as HTMLInputElement;
      const file = input.files?.[0];
      input.value = '';
      if (!file) return;
      try {
        const parsed = validateExport(JSON.parse(await file.text()));
        const n = parsed.sessions.length;
        const e = parsed.errors?.length ?? 0;
        if (!confirm(`У файлі ${n} записів блоків і ${e} помилок у журналі. Замінити ними всі поточні дані на цьому пристрої?`)) return;
        await importAll(parsed);
        void markDirty();
        await loadTimer();
        toast('Дані відновлено з файлу');
        void renderData(root);
      } catch (err) {
        alert(`Не вдалося прочитати файл. ${err instanceof Error ? err.message : ''}`);
      }
    },
  }) as HTMLInputElement;

  fill(root,
    h('header', { class: 'page-head' }, h('h1', {}, 'Дані')),
    h('section', { class: 'card' },
      h('h2', {}, h('label', { for: 'stage' }, 'Етап навчання')),
      stageSelect,
      h('p', { class: 'small' }, h('a', { href: '#/level' }, 'Записати результат EF SET'), h('span', { class: 'muted' }, ' · історія — в «Аналітиці».')),
      h('p', { class: 'muted small' }, 'Етап змінюється за критерієм, а не за датою. Від етапу залежать підказки на екрані «Сьогодні».'),
    ),
    h('section', { class: 'card' },
      h('h2', {}, 'Резервна копія'),
      h('p', {}, 'Дані зберігаються в цьому браузері (а з синхронізацією — ще й у твоєму репозиторії GitHub). Файл-копія — запасний варіант.'),
      h('div', { class: 'row' },
        h('button', { class: 'btn primary', onclick: () => void doExport(root) }, 'Зберегти у файл'),
        h('button', { class: 'btn', onclick: () => fileInput.click() }, 'Відновити з файлу'),
      ),
      fileInput,
      h('p', { class: 'muted small' }, lastExport ? `Остання копія: ${new Date(lastExport).toLocaleString('uk-UA')}` : 'Копію ще не зберігали.'),
    ),
    h('section', { class: 'card' },
      h('h2', {}, 'Телефон ↔ ПК і Life RPG'),
      h('p', {}, 'Усі дані (блоки, слова, повтори, помилки, етап) самі синхронізуються між телефоном і ПК через твій приватний репозиторій GitHub. Блоки цього пристрою також передаються в Life RPG.'),
      h('p', { class: 'muted small' }, 'Один раз встав той самий токен на кожному пристрої й обери, який це пристрій. Далі нічого робити не треба.'),
      h('label', { class: 'small', style: 'display:block;margin-top:.5rem' }, 'Токен GitHub (доступ лише до цього репозиторію, Contents: read and write)', token),
      h('label', { class: 'small', style: 'display:block;margin-top:.5rem' }, 'Репозиторій', repo),
      h('label', { class: 'small', style: 'display:block;margin-top:.5rem' }, 'Цей пристрій', device),
      h('div', { class: 'row' },
        h('button', {
          class: 'btn primary',
          onclick: async () => {
            const [owner, name] = repo.value.trim().split('/');
            const t = token.value.trim() || lrpg?.token;
            if (!owner || !name || !t) return toast('Потрібні токен і репозиторій у вигляді власник/назва');
            await saveLrpg({ token: t, owner, repo: name, device: device.value as Device });
            await syncLrpg();
            void renderData(root);
          },
        }, 'Зберегти й синхронізувати'),
      ),
      h('p', { class: 'muted small' }, syncStatus ? `Синхронізація: ${syncStatus.text} · ${new Date(syncStatus.at).toLocaleString('uk-UA')}` : 'Синхронізації ще не було.'),
      h('p', { class: 'muted small' }, lrpgStatus ? `Life RPG: ${lrpgStatus.text} · ${new Date(lrpgStatus.at).toLocaleString('uk-UA')}` : 'У Life RPG ще не передавали.'),
    ),
    h('section', { class: 'card soft small' },
      h('p', {}, 'Без сповіщень, без стріків, без боргу. Пропущене не переноситься.'),
      h('p', { class: 'muted' }, 'English Path · v', __APP_VERSION__),
    ),
  );
}

async function doExport(root: HTMLElement): Promise<void> {
  const data = await exportAll();
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const name = `english-path-${dateKey()}.json`;
  const file = new File([blob], name, { type: 'application/json' });
  // На телефоні — системне меню «Поділитися» (можна зберегти в Файли/Диск).
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: name });
      await markExported(root);
      return;
    } catch (err) {
      if ((err as DOMException).name === 'AbortError') return;
    }
  }
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  await markExported(root);
}

async function markExported(root: HTMLElement): Promise<void> {
  await setMeta('lastExport', new Date().toISOString());
  toast('Копію збережено');
  void renderData(root);
}
