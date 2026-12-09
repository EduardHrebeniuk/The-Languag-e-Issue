// Теми «Каркаса речення» (12 тижнів, як юніти English File Elementary).
// Усі речення й переклади — власні, написані для цього застосунку (ліцензія MIT, як код).
//
// Як читати запис речення: 'w:I|v:am|o:a gamer.'
//   кожна плитка — «слот:текст», плитки розділені «|», у кінці — . ? або !
//   слоти: w — Хто, f — Як часто, v — Дія, o — Що / кого / який, p — Де, t — Коли,
//          a — допоміжне слово (do, does, not, can, am…)
import type { ErrorTag } from '../types.ts';

export interface TopicSentence {
  /** Плитки з розміткою слотів. */
  en: string;
  /** Переклад українською. */
  uk: string;
}

export interface Swap {
  /** Початкове речення. */
  from: string;
  /** Що змінити (українською). */
  cue: string;
  /** Правильна відповідь (можна кілька варіантів). */
  to: string[];
  tag?: ErrorTag;
}

export interface Topic {
  /** Тиждень початку теми (1–12); id теми. */
  week: number;
  /** Як показувати тижні: '4–5' для двотижневих тем. */
  weeks: string;
  title: string;
  /** Правило за 1 хвилину: короткі абзаци. */
  rule: string[];
  /** Формула теми словами. */
  formula: string;
  /** 3 приклади з розміткою слотів. */
  examples: string[];
  sentences: TopicSentence[];
  swaps: Swap[];
  /** Готові фрази (chunks): англійська — українська. */
  chunks: Array<[string, string]>;
  /** Мітка помилки за замовчуванням для теми. */
  tag: ErrorTag;
  /** Юніт English File Elementary — лише нотатка. */
  unit: string;
}

export const TOPICS: Topic[] = [
  {
    week: 1,
    weeks: '1',
    title: 'Формула речення, be (I am, you are)',
    unit: 'English File Elementary, юніт 1',
    tag: 'word-order',
    rule: [
      'В англійському реченні порядок слів сталий: Хто → Дія → Що → Де → Коли. В українській можна сказати «Вдома я граю в Доту», в англійській — тільки I play Dota at home.',
      'Дієслово be («бути») в теперішньому часі: I am, you are, he / she / it is, we / they are. Скорочено: I\'m, you\'re, he\'s.',
      'В українській «бути» часто пропускаємо («Я геймер»). В англійській — ніколи: I am a gamer.',
    ],
    formula: 'Хто + am / is / are + що / де',
    examples: ['w:I|v:am|o:a gamer.', 'w:She|v:is|p:at home.', 'w:We|v:play|o:Minecraft|t:in the evening.'],
    sentences: [
      { en: 'w:I|v:am|o:a gamer.', uk: 'Я геймер.' },
      { en: 'w:You|v:are|o:my friend.', uk: 'Ти мій друг.' },
      { en: 'w:She|v:is|p:at home.', uk: 'Вона вдома.' },
      { en: 'w:He|v:is|o:tired|t:today.', uk: 'Він сьогодні втомлений.' },
      { en: 'w:We|v:are|p:in Kyiv.', uk: 'Ми в Києві.' },
      { en: 'w:They|v:are|o:good players.', uk: 'Вони хороші гравці.' },
      { en: 'w:It|v:is|o:a new game.', uk: 'Це нова гра.' },
      { en: 'w:I|v:play|o:the guitar|t:in the evening.', uk: 'Я граю на гітарі ввечері.' },
      { en: 'w:We|v:play|o:Minecraft|p:at home.', uk: 'Ми граємо в Minecraft удома.' },
      { en: 'w:My brother|v:is|p:at work|t:now.', uk: 'Мій брат зараз на роботі.' },
      { en: 'w:I|v:watch|o:anime|t:on Sunday.', uk: 'Я дивлюся аніме в неділю.' },
      { en: 'w:You|v:are|p:in the game|t:now.', uk: 'Ти зараз у грі.' },
    ],
    swaps: [
      { from: 'I am a gamer.', cue: 'Хто → She', to: ['She is a gamer.'] },
      { from: 'You are tired.', cue: 'Хто → I', to: ['I am tired.'] },
      { from: 'He is at home.', cue: 'Хто → They', to: ['They are at home.'] },
      { from: 'We are in Kyiv.', cue: 'Хто → My sister', to: ['My sister is in Kyiv.'] },
      { from: 'I play the guitar in the evening.', cue: 'Коли → on Sunday', to: ['I play the guitar on Sunday.'] },
      { from: 'She is at work.', cue: 'Де → at home', to: ['She is at home.'] },
    ],
    chunks: [
      ['Nice to meet you.', 'Приємно познайомитися.'],
      ["I'm from Ukraine.", 'Я з України.'],
      ["How are you? — I'm fine, thanks.", 'Як справи? — Добре, дякую.'],
    ],
  },
  {
    week: 2,
    weeks: '2',
    title: 'Питання й заперечення з be',
    unit: 'English File Elementary, юніт 1–2',
    tag: 'word-order',
    rule: [
      'Заперечення: після be ставимо not. I am not tired. She is not (isn\'t) at home. They are not (aren\'t) online.',
      'Питання: be переходить на початок. You are tired → Are you tired? She is at home → Is she at home?',
      'Коротка відповідь: Yes, I am. / No, she isn\'t.',
    ],
    formula: 'Am / Is / Are + хто + …?   ·   Хто + am / is / are + not + …',
    examples: ['v:Are|w:you|o:tired?', 'w:She|v:is|a:not|p:at home.', 'v:Is|w:it|o:a free game?'],
    sentences: [
      { en: 'v:Are|w:you|o:tired?', uk: 'Ти втомлений?' },
      { en: 'v:Is|w:she|p:at home?', uk: 'Вона вдома?' },
      { en: 'w:I|v:am|a:not|o:hungry.', uk: 'Я не голодний.' },
      { en: 'w:He|v:is|a:not|o:a beginner.', uk: 'Він не новачок.' },
      { en: 'v:Is|w:it|o:a free game?', uk: 'Це безкоштовна гра?' },
      { en: 'w:They|v:are|a:not|p:online|t:now.', uk: 'Їх зараз немає онлайн.' },
      { en: 'v:Are|w:we|p:in the same team?', uk: 'Ми в одній команді?' },
      { en: 'w:The game|v:is|a:not|o:difficult.', uk: 'Гра не складна.' },
      { en: 'v:Is|w:your brother|p:at school|t:today?', uk: 'Твій брат сьогодні в школі?' },
      { en: 'w:We|v:are|a:not|p:at home|t:on Friday.', uk: 'У п’ятницю нас немає вдома.' },
      { en: 'v:Are|w:you|o:ready?', uk: 'Ти готовий?' },
      { en: 'w:It|v:is|a:not|o:my phone.', uk: 'Це не мій телефон.' },
    ],
    swaps: [
      { from: 'She is at home.', cue: 'Зроби питання', to: ['Is she at home?'] },
      { from: 'You are ready.', cue: 'Зроби питання', to: ['Are you ready?'] },
      { from: 'I am tired.', cue: 'Зроби заперечення', to: ['I am not tired.'] },
      { from: 'They are online.', cue: 'Зроби заперечення', to: ['They are not online.'] },
      { from: 'Is he at school?', cue: 'Хто → they', to: ['Are they at school?'] },
      { from: 'He is not hungry.', cue: 'Хто → We', to: ['We are not hungry.'] },
    ],
    chunks: [
      ['Are you OK?', 'Ти в порядку?'],
      ["I'm not sure.", 'Я не впевнений.'],
      ['Is it free?', 'Це безкоштовно?'],
    ],
  },
  {
    week: 3,
    weeks: '3',
    title: 'Прикметник перед іменником; множина',
    unit: 'English File Elementary, юніт 2',
    tag: 'article',
    rule: [
      'Прикметник стоїть перед іменником, як в українській: a new game, a big house.',
      'Прикметник не змінюється: a good player → good players (не goods).',
      'Множина: + s (game → games), + es після s, sh, ch, x (box → boxes). Винятки: man → men, woman → women, child → children, person → people.',
      'a / an — лише з одним предметом: a game, але просто games.',
    ],
    formula: '(a) + прикметник + іменник(-s)',
    examples: ['w:I|v:have|o:a new guitar.', 'w:They|v:are|o:good players.', 'w:We|v:have|o:two black cats.'],
    sentences: [
      { en: 'w:I|v:have|o:a new guitar.', uk: 'У мене нова гітара.' },
      { en: 'w:They|v:are|o:good players.', uk: 'Вони хороші гравці.' },
      { en: 'w:We|v:have|o:two black cats.', uk: 'У нас два чорні коти.' },
      { en: 'w:It|v:is|o:a scary game.', uk: 'Це страшна гра.' },
      { en: 'w:I|v:like|o:old songs.', uk: 'Мені подобаються старі пісні.' },
      { en: 'w:You|v:have|o:three new messages.', uk: 'У тебе три нові повідомлення.' },
      { en: 'w:The children|v:are|p:in the park.', uk: 'Діти в парку.' },
      { en: 'w:I|v:watch|o:short videos|t:in the morning.', uk: 'Я дивлюся короткі відео вранці.' },
      { en: 'w:These people|v:are|o:my friends.', uk: 'Ці люди — мої друзі.' },
      { en: 'w:We|v:build|o:big houses|p:in Minecraft.', uk: 'Ми будуємо великі будинки в Minecraft.' },
      { en: 'w:He|v:is|o:a good friend.', uk: 'Він хороший друг.' },
      { en: 'w:I|v:need|o:two new strings.', uk: 'Мені потрібні дві нові струни.' },
    ],
    swaps: [
      { from: 'I have a cat.', cue: 'Що → two cats', to: ['I have two cats.'], tag: '-s' },
      { from: 'It is a game.', cue: 'Додай прикметник: new', to: ['It is a new game.'], tag: 'word-order' },
      { from: 'She is a good player.', cue: 'Хто → They', to: ['They are good players.'], tag: '-s' },
      { from: 'We have a child.', cue: 'Множина: two', to: ['We have two children.'], tag: '-s' },
      { from: 'I like a song.', cue: 'Що → old songs', to: ['I like old songs.'], tag: 'article' },
    ],
    chunks: [
      ['What a great game!', 'Яка класна гра!'],
      ['Good job!', 'Молодець!'],
      ['Long time no see.', 'Давно не бачилися.'],
    ],
  },
  {
    week: 4,
    weeks: '4–5',
    title: 'Present simple: -s у he / she, do / does',
    unit: 'English File Elementary, юніт 3',
    tag: '-s',
    rule: [
      'Present simple — для звичок і фактів: I play Dota every day.',
      'Після he / she / it (і одного «когось»: my brother) до дії додаємо -s: he plays, she watches, it works.',
      'Питання й заперечення — з допоміжним do / does: Do you play? Does she play? I don\'t play. He doesn\'t play.',
      'Після does / doesn\'t -s зникає: Does he play? (не plays).',
    ],
    formula: 'Хто + дія(-s)   ·   Do / Does + хто + дія?   ·   Хто + don\'t / doesn\'t + дія',
    examples: ['w:He|v:plays|o:Dota|t:every day.', 'a:Do|w:you|v:play|o:the guitar?', "w:She|a:doesn't|v:watch|o:anime."],
    sentences: [
      { en: 'w:He|v:plays|o:Dota|t:every day.', uk: 'Він грає в Доту щодня.' },
      { en: 'a:Do|w:you|v:play|o:the guitar?', uk: 'Ти граєш на гітарі?' },
      { en: "w:She|a:doesn't|v:watch|o:anime.", uk: 'Вона не дивиться аніме.' },
      { en: 'w:My brother|v:works|p:in an office.', uk: 'Мій брат працює в офісі.' },
      { en: 'a:Does|w:he|v:like|o:Minecraft?', uk: 'Йому подобається Minecraft?' },
      { en: "w:I|a:don't|v:understand|o:this word.", uk: 'Я не розумію цього слова.' },
      { en: 'w:We|v:watch|o:a new episode|t:on Saturday.', uk: 'Ми дивимося нову серію в суботу.' },
      { en: 'w:The game|v:starts|t:at eight.', uk: 'Гра починається о восьмій.' },
      { en: 'a:Do|w:they|v:live|p:in Lviv?', uk: 'Вони живуть у Львові?' },
      { en: 'w:She|v:listens to|o:music|t:in the evening.', uk: 'Вона слухає музику ввечері.' },
      { en: "w:He|a:doesn't|v:speak|o:English|p:at work.", uk: 'Він не говорить англійською на роботі.' },
      { en: 'a:Does|w:your sister|v:play|o:games?', uk: 'Твоя сестра грає в ігри?' },
      { en: 'w:My friend|v:has|o:a new laptop.', uk: 'У мого друга новий ноутбук.' },
      { en: "w:They|a:don't|v:play|o:Dota|t:on Monday.", uk: 'Вони не грають у Доту в понеділок.' },
    ],
    swaps: [
      { from: 'I play Dota.', cue: 'Хто → He', to: ['He plays Dota.'] },
      { from: 'They watch anime.', cue: 'Хто → She', to: ['She watches anime.'] },
      { from: 'You like Minecraft.', cue: 'Зроби питання', to: ['Do you like Minecraft?'], tag: 'do-does' },
      { from: 'She likes Minecraft.', cue: 'Зроби питання', to: ['Does she like Minecraft?'], tag: 'do-does' },
      { from: 'I understand this word.', cue: 'Зроби заперечення', to: ["I don't understand this word."], tag: 'do-does' },
      { from: 'He speaks English.', cue: 'Зроби заперечення', to: ["He doesn't speak English."], tag: 'do-does' },
      { from: 'We go to work.', cue: 'Хто → My brother', to: ['My brother goes to work.'] },
    ],
    chunks: [
      ["I don't know.", 'Я не знаю.'],
      ['What do you mean?', 'Що ти маєш на увазі?'],
      ["It doesn't matter.", 'Це не важливо.'],
    ],
  },
  {
    week: 6,
    weeks: '6',
    title: 'Слова частоти (always, usually) і їхнє місце',
    unit: 'English File Elementary, юніт 4',
    tag: 'word-order',
    rule: [
      'always — завжди, usually — зазвичай, often — часто, sometimes — іноді, never — ніколи.',
      'Їхнє місце — перед дією: I always play Dota. She usually watches anime.',
      'Але після be: She is always tired. I am usually busy.',
      'never — уже заперечення: I never play (не «I don\'t never play»).',
    ],
    formula: 'Хто + (частота) + дія   ·   Хто + am / is / are + (частота)',
    examples: ['w:I|f:always|v:play|o:Dota|p:at home|t:in the evening.', 'w:He|v:is|f:always|o:late.', 'w:We|f:never|v:watch|o:TV.'],
    sentences: [
      { en: 'w:I|f:always|v:play|o:Dota|p:at home|t:in the evening.', uk: 'Я завжди граю в Доту вдома ввечері.' },
      { en: 'w:She|f:usually|v:watches|o:anime|t:at night.', uk: 'Вона зазвичай дивиться аніме вночі.' },
      { en: 'w:We|f:never|v:watch|o:TV.', uk: 'Ми ніколи не дивимося телевізор.' },
      { en: 'w:He|v:is|f:always|o:late.', uk: 'Він завжди запізнюється.' },
      { en: 'w:I|f:sometimes|v:play|o:the guitar|t:in the morning.', uk: 'Я іноді граю на гітарі вранці.' },
      { en: 'w:They|f:often|v:play|o:Minecraft|t:at the weekend.', uk: 'Вони часто грають у Minecraft на вихідних.' },
      { en: 'w:My cat|f:usually|v:sleeps|p:on my bed.', uk: 'Мій кіт зазвичай спить на моєму ліжку.' },
      { en: 'w:I|v:am|f:usually|o:busy|t:on Monday.', uk: 'У понеділок я зазвичай зайнятий.' },
      { en: 'a:Do|w:you|f:often|v:listen to|o:music?', uk: 'Ти часто слухаєш музику?' },
      { en: 'w:He|f:never|v:eats|o:breakfast.', uk: 'Він ніколи не снідає.' },
      { en: 'w:She|v:is|f:sometimes|p:at work|t:on Saturday.', uk: 'Вона іноді буває на роботі в суботу.' },
      { en: 'w:We|f:always|v:learn|o:new words|t:in the morning.', uk: 'Ми завжди вчимо нові слова вранці.' },
    ],
    swaps: [
      { from: 'I play Dota.', cue: 'Додай: always', to: ['I always play Dota.'] },
      { from: 'She is tired.', cue: 'Додай: usually', to: ['She is usually tired.'] },
      { from: 'We watch TV.', cue: 'Додай: never', to: ['We never watch TV.'] },
      { from: 'He plays the guitar.', cue: 'Додай: sometimes', to: ['He sometimes plays the guitar.'] },
      { from: 'They are at home.', cue: 'Додай: often', to: ['They are often at home.'] },
    ],
    chunks: [
      ['Not really.', 'Не зовсім.'],
      ['From time to time.', 'Час від часу.'],
      ['Every day.', 'Щодня.'],
    ],
  },
  {
    week: 7,
    weeks: '7',
    title: 'can / can’t',
    unit: 'English File Elementary, юніт 5',
    tag: 'other',
    rule: [
      'can — можу / вмію. Після can дія без змін: she can play (не cans, не can plays, не can to play).',
      'Заперечення: can\'t (cannot): I can\'t swim.',
      'Питання: can переходить на початок: Can you help me?',
    ],
    formula: 'Хто + can / can\'t + дія   ·   Can + хто + дія?',
    examples: ['w:I|a:can|v:play|o:the guitar.', "w:She|a:can't|v:speak|o:Japanese.", 'a:Can|w:you|v:help|o:me?'],
    sentences: [
      { en: 'w:I|a:can|v:play|o:the guitar.', uk: 'Я вмію грати на гітарі.' },
      { en: "w:She|a:can't|v:speak|o:Japanese.", uk: 'Вона не вміє говорити японською.' },
      { en: 'a:Can|w:you|v:help|o:me?', uk: 'Можеш мені допомогти?' },
      { en: 'w:He|a:can|v:build|o:a castle|p:in Minecraft.', uk: 'Він уміє будувати замок у Minecraft.' },
      { en: "w:We|a:can't|v:play|t:today.", uk: 'Ми не можемо грати сьогодні.' },
      { en: 'a:Can|w:I|v:use|o:your phone?', uk: 'Можна скористатися твоїм телефоном?' },
      { en: 'w:My sister|a:can|v:sing|o:this song.', uk: 'Моя сестра вміє співати цю пісню.' },
      { en: "w:I|a:can't|v:find|o:my headphones.", uk: 'Я не можу знайти свої навушники.' },
      { en: 'a:Can|w:they|v:come|t:on Friday?', uk: 'Вони можуть прийти в п’ятницю?' },
      { en: 'w:You|a:can|v:watch|o:this video|t:later.', uk: 'Можеш подивитися це відео пізніше.' },
      { en: "w:He|a:can't|v:understand|o:fast English.", uk: 'Він не може зрозуміти швидку англійську.' },
      { en: 'a:Can|w:you|v:say|o:it|t:again?', uk: 'Можеш сказати це ще раз?' },
    ],
    swaps: [
      { from: 'I play the guitar.', cue: 'Додай: can', to: ['I can play the guitar.'] },
      { from: 'She can swim.', cue: 'Зроби заперечення', to: ["She can't swim."] },
      { from: 'You can help me.', cue: 'Зроби питання', to: ['Can you help me?'], tag: 'word-order' },
      { from: 'I can speak English.', cue: 'Хто → He', to: ['He can speak English.'], tag: '-s' },
      { from: 'They can come today.', cue: 'Зроби питання', to: ['Can they come today?'], tag: 'word-order' },
    ],
    chunks: [
      ['Can you help me?', 'Можеш мені допомогти?'],
      ['Can you say it again, please?', 'Можеш повторити, будь ласка?'],
      ["I can't hear you.", 'Я тебе не чую.'],
    ],
  },
  {
    week: 8,
    weeks: '8',
    title: 'Present continuous',
    unit: 'English File Elementary, юніт 6',
    tag: 'tense',
    rule: [
      'Що відбувається просто зараз: am / is / are + дія з -ing. I am playing. She is watching.',
      'Питання: am / is / are на початок: Are you playing? Заперечення: I am not playing.',
      'Порівняй: I play Dota every day (звичка) — I am playing Dota now (зараз).',
    ],
    formula: 'Хто + am / is / are + дія-ing',
    examples: ['w:I|a:am|v:playing|o:Dota|t:now.', 'w:She|a:is|v:watching|o:a new anime.', 'a:Are|w:you|v:listening to|o:me?'],
    sentences: [
      { en: 'w:I|a:am|v:playing|o:Dota|t:now.', uk: 'Я зараз граю в Доту.' },
      { en: 'w:She|a:is|v:watching|o:a new anime.', uk: 'Вона дивиться нове аніме.' },
      { en: 'a:Are|w:you|v:listening to|o:me?', uk: 'Ти мене слухаєш?' },
      { en: 'w:They|a:are|v:building|o:a house|p:in Minecraft.', uk: 'Вони будують будинок у Minecraft.' },
      { en: 'w:He|a:is|a:not|v:sleeping.', uk: 'Він не спить.' },
      { en: 'o:What|a:are|w:you|v:doing?', uk: 'Що ти робиш?' },
      { en: 'w:We|a:are|v:learning|o:English|t:this year.', uk: 'Цього року ми вчимо англійську.' },
      { en: 'w:My brother|a:is|v:playing|o:the guitar|p:in his room.', uk: 'Мій брат грає на гітарі у своїй кімнаті.' },
      { en: 'a:Is|w:it|v:raining|t:now?', uk: 'Зараз іде дощ?' },
      { en: 'w:I|a:am|a:not|v:working|t:today.', uk: 'Я сьогодні не працюю.' },
      { en: 'w:You|a:are|v:reading|o:my message.', uk: 'Ти читаєш моє повідомлення.' },
      { en: 'w:She|a:is|v:waiting|p:at the door.', uk: 'Вона чекає біля дверей.' },
    ],
    swaps: [
      { from: 'I play Dota.', cue: 'Зараз: додай now', to: ['I am playing Dota now.'] },
      { from: 'She watches anime.', cue: 'Зараз: додай now', to: ['She is watching anime now.'] },
      { from: 'You are listening.', cue: 'Зроби питання', to: ['Are you listening?'], tag: 'word-order' },
      { from: 'They are working.', cue: 'Зроби заперечення', to: ['They are not working.'] },
      { from: 'He is sleeping.', cue: 'Хто → We', to: ['We are sleeping.'] },
    ],
    chunks: [
      ['What are you doing?', 'Що ти робиш?'],
      ["I'm just looking.", 'Я просто дивлюся.'],
      ["I'm coming!", 'Вже йду!'],
    ],
  },
  {
    week: 9,
    weeks: '9–10',
    title: 'Past simple',
    unit: 'English File Elementary, юніти 7–8',
    tag: 'tense',
    rule: [
      'Що було й закінчилося: yesterday, last week, two days ago.',
      'Звичайні дієслова + ed: play → played, watch → watched. Неправильні треба запам\'ятати: go → went, have → had, see → saw, buy → bought, make → made.',
      'be: I / he / she / it was, you / we / they were.',
      'Питання й заперечення — з did, а дія повертається в просту форму: Did you play? I didn\'t play (не didn\'t played).',
    ],
    formula: 'Хто + дія-ed / 2-га форма   ·   Did + хто + дія?   ·   Хто + didn\'t + дія',
    examples: ['w:I|v:played|o:Dota|t:yesterday.', 'a:Did|w:you|v:see|o:the new episode?', "w:He|a:didn't|v:play|t:last week."],
    sentences: [
      { en: 'w:I|v:played|o:Dota|t:yesterday.', uk: 'Я грав у Доту вчора.' },
      { en: 'w:She|v:watched|o:a movie|t:last night.', uk: 'Вона дивилася фільм учора ввечері.' },
      { en: 'a:Did|w:you|v:see|o:the new episode?', uk: 'Ти бачив нову серію?' },
      { en: 'w:We|v:went|p:to the cinema|t:on Saturday.', uk: 'Ми ходили в кіно в суботу.' },
      { en: "w:He|a:didn't|v:play|t:last week.", uk: 'Він не грав минулого тижня.' },
      { en: 'w:I|v:was|p:at home|t:yesterday.', uk: 'Я був удома вчора.' },
      { en: 'w:They|v:were|o:tired|t:after the game.', uk: 'Вони були втомлені після гри.' },
      { en: 'w:My friend|v:bought|o:a new guitar|t:two days ago.', uk: 'Мій друг купив нову гітару два дні тому.' },
      { en: 'a:Did|w:she|v:like|o:the song?', uk: 'Їй сподобалася пісня?' },
      { en: "w:I|a:didn't|v:understand|o:the question.", uk: 'Я не зрозумів питання.' },
      { en: 'w:We|v:made|o:a big farm|p:in Minecraft.', uk: 'Ми зробили велику ферму в Minecraft.' },
      { en: 'v:Was|w:it|o:a good game?', uk: 'Це була хороша гра?' },
      { en: 'w:He|v:had|o:a bad day|t:yesterday.', uk: 'У нього вчора був поганий день.' },
    ],
    swaps: [
      { from: 'I play Dota.', cue: 'Коли → yesterday', to: ['I played Dota yesterday.'] },
      { from: 'She watches a movie.', cue: 'Коли → last night', to: ['She watched a movie last night.'] },
      { from: 'We go to the cinema.', cue: 'Коли → on Saturday (минула субота)', to: ['We went to the cinema on Saturday.'] },
      { from: 'You saw the episode.', cue: 'Зроби питання', to: ['Did you see the episode?'], tag: 'do-does' },
      { from: 'He played last week.', cue: 'Зроби заперечення', to: ["He didn't play last week."], tag: 'do-does' },
      { from: 'I am at home.', cue: 'Коли → yesterday', to: ['I was at home yesterday.'] },
    ],
    chunks: [
      ['What happened?', 'Що сталося?'],
      ["I didn't get it.", 'Я не зрозумів.'],
      ['How was your day?', 'Як минув твій день?'],
    ],
  },
  {
    week: 11,
    weeks: '11',
    title: 'there is / there are; a / the',
    unit: 'English File Elementary, юніт 9',
    tag: 'article',
    rule: [
      'Щоб сказати, що щось десь є: There is + одне (There is a cat in my room), There are + багато (There are two players online).',
      'Питання: Is there…? Are there…?',
      'a — «якийсь один», згадуємо вперше. the — конкретний, уже відомий: There is a dog. The dog is friendly.',
    ],
    formula: 'There is / There are + що + де',
    examples: ['w:There|v:is|o:a cat|p:in my room.', 'w:There|v:are|o:two players|p:online.', 'v:Is|w:there|o:a shop|p:near here?'],
    sentences: [
      { en: 'w:There|v:is|o:a cat|p:in my room.', uk: 'У моїй кімнаті є кіт.' },
      { en: 'w:There|v:are|o:two players|p:online.', uk: 'Онлайн двоє гравців.' },
      { en: 'v:Is|w:there|o:a shop|p:near here?', uk: 'Тут поруч є магазин?' },
      { en: 'w:There|v:are|o:many zombies|p:in this town.', uk: 'У цьому місті багато зомбі.' },
      { en: 'w:The guitar|v:is|p:on the table.', uk: 'Гітара на столі.' },
      { en: 'w:There|v:is|o:no water|p:in the house.', uk: 'У будинку немає води.' },
      { en: 'w:I|v:have|o:a dog.', uk: 'У мене є собака.' },
      { en: 'w:The dog|v:is|o:very friendly.', uk: 'Цей собака дуже дружній.' },
      { en: 'v:Are|w:there|o:any questions?', uk: 'Є питання?' },
      { en: 'w:There|v:is|o:a new update|t:today.', uk: 'Сьогодні вийшло нове оновлення.' },
      { en: 'w:The sun|v:is|o:very hot|t:today.', uk: 'Сонце сьогодні дуже гаряче.' },
      { en: 'w:There|v:are|o:three songs|p:on the album.', uk: 'На альбомі три пісні.' },
    ],
    swaps: [
      { from: 'There is a cat.', cue: 'Що → two cats', to: ['There are two cats.'], tag: '-s' },
      { from: 'There are players online.', cue: 'Зроби питання', to: ['Are there players online?'], tag: 'word-order' },
      { from: 'There is a shop near here.', cue: 'Зроби питання', to: ['Is there a shop near here?'], tag: 'word-order' },
      { from: 'I have a car. … car is red.', cue: 'Друге речення — про ту саму машину', to: ['The car is red.'] },
      { from: 'There is a book on the table.', cue: 'Що → apples', to: ['There are apples on the table.'], tag: '-s' },
    ],
    chunks: [
      ['Is there a problem?', 'Є якась проблема?'],
      ['There is no time.', 'Немає часу.'],
      ['Is there Wi-Fi here?', 'Тут є Wi-Fi?'],
    ],
  },
  {
    week: 12,
    weeks: '12',
    title: 'be going to',
    unit: 'English File Elementary, юніт 10',
    tag: 'tense',
    rule: [
      'Плани й наміри: am / is / are + going to + дія. I am going to play tonight. She is going to learn Japanese.',
      'Питання: Are you going to watch it? Заперечення: I am not going to stay at home.',
      'Порівняй: I play (звичка), I am playing (зараз), I played (було), I am going to play (план).',
    ],
    formula: 'Хто + am / is / are + going to + дія',
    examples: ['w:I|a:am going to|v:play|o:Dota|t:tonight.', 'w:She|a:is going to|v:learn|o:Japanese.', 'a:Are|w:you|a:going to|v:watch|o:the new season?'],
    sentences: [
      { en: 'w:I|a:am going to|v:play|o:Dota|t:tonight.', uk: 'Сьогодні ввечері я збираюся грати в Доту.' },
      { en: 'w:She|a:is going to|v:learn|o:Japanese.', uk: 'Вона збирається вчити японську.' },
      { en: 'a:Are|w:you|a:going to|v:watch|o:the new season?', uk: 'Ти будеш дивитися новий сезон?' },
      { en: 'w:We|a:are going to|v:build|o:a castle|t:this weekend.', uk: 'Цими вихідними ми збираємося будувати замок.' },
      { en: 'w:He|a:is|a:not|a:going to|v:play|t:today.', uk: 'Він сьогодні не збирається грати.' },
      { en: 'w:They|a:are going to|v:buy|o:a new game.', uk: 'Вони збираються купити нову гру.' },
      { en: 'w:I|a:am going to|v:learn|o:this song.', uk: 'Я збираюся вивчити цю пісню.' },
      { en: 'a:Is|w:it|a:going to|v:rain|t:tomorrow?', uk: 'Завтра буде дощ?' },
      { en: 'w:My brother|a:is going to|v:visit|o:us|t:next week.', uk: 'Мій брат збирається приїхати до нас наступного тижня.' },
      { en: 'w:We|a:are|a:not|a:going to|v:stay|p:at home.', uk: 'Ми не збираємося сидіти вдома.' },
      { en: 'w:I|a:am going to|v:call|o:you|t:later.', uk: 'Я тобі подзвоню пізніше.' },
      { en: 'w:You|a:are going to|v:love|o:this anime.', uk: 'Тобі сподобається це аніме.' },
    ],
    swaps: [
      { from: 'I play Dota.', cue: 'План: going to', to: ['I am going to play Dota.'] },
      { from: 'She learns Japanese.', cue: 'План: going to', to: ['She is going to learn Japanese.'] },
      { from: 'You are going to watch it.', cue: 'Зроби питання', to: ['Are you going to watch it?'], tag: 'word-order' },
      { from: 'We are going to stay at home.', cue: 'Зроби заперечення', to: ['We are not going to stay at home.'] },
      { from: 'He is going to call.', cue: 'Хто → They', to: ['They are going to call.'] },
    ],
    chunks: [
      ['What are you going to do?', 'Що ти збираєшся робити?'],
      ["I'm going to try.", 'Спробую.'],
      ['See you later!', 'Побачимося!'],
    ],
  },
];

export function topicByWeek(week: number): Topic | undefined {
  return TOPICS.find((t) => t.week === week);
}
