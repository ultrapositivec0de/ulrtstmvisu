import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { getTranslation, loadLocale, translations, AVAILABLE_LANGUAGES } from '../src/locales';
import { translations as uk } from '../src/locales/uk';
import { translations as en } from '../src/locales/en';
import { translations as es } from '../src/locales/es';
import { translations as ko } from '../src/locales/ko';
import { useHistoryStore } from '../src/store/historyStore';
import {
  useEditorStore,
  getOffsetFromRowCol,
  getRowColFromOffset,
} from '../src/store/editorStore';
import { useReaderStore } from '../src/store/readerStore';
import {
  isOffsetInTechnicalZone,
  getAllFormatRangesInLine,
  getActiveFormatRangeInLine,
} from '../src/utils/formatUtils';
import { findDomPositionForMarkdownOffset } from '../src/utils/editor/wysiwygOffsetMapper';
import { htmlToMarkdown } from '../src/lib/editorSync';
import {
  getMarked,
  normalizeHtmlForVisualEditor,
  sanitizeHtmlSafe,
} from '../src/utils/markdownParser';

const extractPlaceholders = (s: string): string[] =>
  Array.from(new Set(s.match(/\{[a-zA-Z0-9_]+\}/g) || [])).sort();

describe('1. «Прописи», ключі локалізації та плейсхолдери', () => {
  it('AccountCreatorPanel використовує ключі copy та copySuccess, яких немає в словниках (повертаються сирі імена ключів)', async () => {
    await loadLocale('uk');
    const dictUk = uk as Record<string, string>;
    const dictEn = en as Record<string, string>;
    expect(dictUk.copy).toBeUndefined();
    expect(dictUk.copySuccess).toBeUndefined();
    expect(dictEn.copy).toBeUndefined();
    expect(dictEn.copySuccess).toBeUndefined();
    // getTranslation падає на fallback повернення самого ключа
    expect(getTranslation('uk', 'copy' as any)).toBe('copy');
    expect(getTranslation('uk', 'copySuccess' as any)).toBe('copySuccess');
  });

  it('виявляє розбіжності плейсхолдерів {var} між uk, en, es, ko', () => {
    const mismatches: Array<{ key: string; langs: Record<string, string[]> }> = [];
    const dicts = { uk, en, es, ko } as Record<string, Record<string, string>>;

    for (const key of Object.keys(uk)) {
      const phByLang: Record<string, string[]> = {
        uk: extractPlaceholders(dicts.uk[key] || ''),
        en: extractPlaceholders(dicts.en[key] || ''),
        es: extractPlaceholders(dicts.es[key] || ''),
        ko: extractPlaceholders(dicts.ko[key] || ''),
      };
      const serialized = Object.values(phByLang).map((arr) => arr.join(','));
      if (new Set(serialized).size > 1) {
        mismatches.push({ key, langs: phByLang });
      }
    }

    expect(mismatches.map((m) => m.key)).toEqual([
      'uploadProgress',
      'uploadComplete',
      'splitSuccess',
    ]);

    // Перевірка конкретних втрачених змінних
    expect(extractPlaceholders(uk.uploadProgress)).toEqual(['{current}', '{name}', '{total}']);
    expect(extractPlaceholders(en.uploadProgress)).toEqual(['{current}', '{total}']);
    expect(extractPlaceholders(uk.uploadComplete)).toEqual(['{count}', '{total}']);
    expect(extractPlaceholders(en.uploadComplete)).toEqual(['{count}']);
    expect(extractPlaceholders(es.uploadComplete)).toEqual([]);
    expect(extractPlaceholders(ko.uploadComplete)).toEqual([]);
    expect(extractPlaceholders(uk.splitSuccess)).toEqual(['{count}']);
    expect(extractPlaceholders(es.splitSuccess)).toEqual([]);
    expect(extractPlaceholders(ko.splitSuccess)).toEqual([]);
  });

  it('підтверджує орфографічні/термінологічні невідповідності в uk.ts (превью, ПІН/PIN, Невірний)', async () => {
    await Promise.all(['uk', 'en', 'es', 'ko'].map((l) => loadLocale(l)));
    expect(uk.previewError).toContain('превью');
    expect(uk.confirmDeleteAccount).not.toContain('@{acc}');
    expect(en.confirmDeleteAccount).toContain('@{acc}');

    const ukValues = Object.entries(uk);
    const pinCyrCount = ukValues.filter(([, v]) => /ПІН/.test(v)).length;
    const pinLatCount = ukValues.filter(([, v]) => /\bPIN\b/.test(v)).length;
    const nevirnCount = ukValues.filter(([, v]) => /Невірн/i.test(v)).length;

    expect(pinCyrCount).toBeGreaterThan(0);
    expect(pinLatCount).toBeGreaterThan(0);
    expect(nevirnCount).toBe(4);
    expect(AVAILABLE_LANGUAGES.map((l) => l.code)).toEqual(['uk', 'en', 'es', 'ko']);
    expect(Object.keys(translations).sort()).toEqual(['en', 'es', 'ko', 'uk']);
  });
});

describe('2. Zustand стори: стани, гонки та десинхронізація', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    useHistoryStore.getState().clearHistory();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('BUG: historyStore.undo(currentSnapshot) не очищає модульний pendingSnapshot після скасування таймера', () => {
    const store = useHistoryStore.getState();
    store.pushSnapshot({ content: 'v1' }, true);
    // Запускаємо відкладений запис, але undo викликаємо з explicit currentSnapshot
    store.pushSnapshot({ content: 'stale-pending' }, false);

    // Користувач робить undo, передаючи актуальний контент 'v2-actual'
    const undone = useHistoryStore.getState().undo({ content: 'v2-actual' });
    expect(undone?.content).toBe('v1');
    expect(useHistoryStore.getState().future.map((f) => f.content)).toEqual(['v2-actual']);

    // Наступний undo без аргумента при порожньому past не чіпає future, але якщо є ще past:
    useHistoryStore.getState().pushSnapshot({ content: 'v3-a' }, true);
    useHistoryStore.getState().pushSnapshot({ content: 'v3-b' }, true);
    useHistoryStore.getState().pushSnapshot({ content: 'stale-from-earlier' }, false);
    useHistoryStore.getState().undo({ content: 'live-doc' });
    // redo теж не обнуляє pendingSnapshot!
    useHistoryStore.getState().redo({ content: 'restored-prev' });
    // Якщо тепер хтось викличе undo() без currentSnapshotInput, туди потрапить старий 'stale-from-earlier'!
    const leaked = useHistoryStore.getState().undo();
    expect(leaked?.content).toBe('restored-prev');
    expect(useHistoryStore.getState().future[0]?.content).toBe('stale-from-earlier');
  });

  it('BUG: editorStore.setContent() не оновлює lines[], а getOffsetFromRowCol не затискає межі', () => {
    useEditorStore.setState({ lines: [], content: '' });
    useEditorStore.getState().setContent('Перший рядок\nДругий рядок');

    // lines лишився порожнім після setContent
    expect(useEditorStore.getState().lines).toEqual([]);
    expect(useEditorStore.getState().content).toBe('Перший рядок\nДругий рядок');

    // Виклик updateLine(0, 'X') перезаписує весь content одним рядком!
    useEditorStore.getState().updateLine(0, 'X');
    expect(useEditorStore.getState().content).toBe('X');

    // getOffsetFromRowCol з row > lines.length або col > line.length повертає зсув за межами тексту
    const sample = 'abc\ndef';
    const oob = getOffsetFromRowCol(sample, { row: 10, col: 5 });
    expect(oob).toBeGreaterThan(sample.length);

    // Зворотна функція getRowColFromOffset при відʼємному offset поверне col = 0, row = 0
    expect(getRowColFromOffset(sample, 100)).toEqual({ row: 1, col: 3 });
  });

  it('BUG: readerStore.applyOptimisticVoteToPosts блокує зміну ваги голосу або анвоут (weight=0)', () => {
    const post: any = {
      author: 'alice',
      permlink: 'p1',
      title: 'T',
      body: 'B',
      category: 'c',
      json_metadata: '{}',
      created: '2026-01-01T00:00:00',
      active_votes: [{ voter: 'bob', percent: 5000 }],
      children: 0,
    };

    // Спроба змінити голос з 50% на 100% або на 0% (unvote) ігнорується!
    const afterChange = useReaderStore
      .getState()
      .applyOptimisticVoteToPosts([post], 'alice', 'p1', 10000, 'bob');
    expect(afterChange[0].active_votes[0].percent).toBe(5000);

    const afterUnvote = useReaderStore
      .getState()
      .applyOptimisticVoteToPosts([post], 'alice', 'p1', 0, 'bob');
    expect(afterUnvote[0].active_votes).toHaveLength(1);
    expect(afterUnvote[0].active_votes[0].percent).toBe(5000);
  });
});

describe('3. Ядро редактора: formatUtils, wysiwygOffsetMapper, markdownParser, editorSync', () => {
  it('BUG: isOffsetInTechnicalZone дає хибне спрацювання html_tag між "<x" і далеким тегом "<br>" через багато рядків', () => {
    const md = 'Якщо a <5 і це важливо\n\nДругий абзац звичайного тексту <br>';
    const wordOffset = md.indexOf('звичайного');
    const check = isOffsetInTechnicalZone(md, wordOffset);

    // Через те що lastIndexOf('<', offset) знаходить '<5' і nextGt знаходить '>' в <br>,
    // а регулярка /^<[!/]?[a-zA-Z0-9_-]+(\s+[^>]*)?>?$/ пропускає '<5 ... <br>',
    // усе між ними вважається html_tag і не дає форматувати текст!
    expect(check.inTechnicalZone).toBe(true);
    expect(check.zoneType).toBe('html_tag');
  });

  it('BUG: getAllFormatRangesInLine / stripPairedMarkdown помилково трактує нижнє підкреслення в ідентифікаторах snake_case', () => {
    const line = 'Змінна foo_bar_baz у коді';
    const ranges = getAllFormatRangesInLine(line);
    // Чи знайде підкреслення всередині слова як курсив _bar_?
    expect(ranges.some((r) => r.formatKey === 'italic' && r.openTag === '_')).toBe(true);

    // І перевіряємо getActiveFormatRangeInLine на кирилиці та вкладених тегах
    const nestedLine = '**жирний *і курсив* текст**';
    const caretInInner = nestedLine.indexOf('курсив');
    const active = getActiveFormatRangeInLine(nestedLine, caretInInner);
    expect(active?.formatKey).toBe('italic');
  });

  it('wysiwygOffsetMapper: зміщення позиції курсора через stripPairedMarkdown на snake_case', () => {
    const container = document.createElement('div');
    container.innerHTML = '<p>test foo_bar_baz word</p>';
    const md = 'test foo_bar_baz word';
    // Очікуємо offset прямо на 'word'
    const wordIdx = md.indexOf('word');
    const res = findDomPositionForMarkdownOffset(container, md, wordIdx);
    expect(res).not.toBeNull();
    // Через те що stripPairedMarkdown вирізає '_bar_' як пару '_', targetOffset зсувається на 2 символи раніше!
    expect(res!.offset).toBe(wordIdx - 2);
  });

  it('markdownParser + editorSync: перевірка phishy нормалізації, sanitizeHtmlSafe і round-trip списків/таблиць', async () => {
    const markedInstance = await getMarked();

    // 1. Два списки, розділені коментом / таблицею
    const twoTablesMd = '| A | B |\n| - | - |\n| 1 | 2 |\n\n\n| C | D |\n| - | - |\n| 3 | 4 |';
    const tablesHtml = await markedInstance.parse(twoTablesMd);
    expect(tablesHtml.match(/<table>/g)?.length).toBe(2);

    // 2. phishy div перетворюється в span для visual-редактора, але назад htmlToMarkdown має повернути <div class="phishy"> для окремого блоку
    const phishyMd = '<div class="phishy">\n\nУвага, текст\n</div>';
    const phishyHtml = await markedInstance.parse(phishyMd);
    const visualHtml = normalizeHtmlForVisualEditor(phishyHtml);
    expect(visualHtml).toContain('<span class="phishy">Увага, текст</span>');
    expect(visualHtml).not.toContain('<div class="phishy">');

    const backToMd = htmlToMarkdown(visualHtml);
    expect(backToMd).toContain('phishy');
    expect(backToMd).toContain('Увага, текст');

    // 3. XSS-очищення в sanitizeHtmlSafe зберігає дозволені Steem-класи і ріже небезпечні протоколи
    const dirty =
      '<div class="phishy" onclick="alert(1)"><a href="javascript:alert(1)">bad</a><a href="https://steemit.com" target="_blank">ok</a></div>';
    const clean = sanitizeHtmlSafe(dirty);
    expect(clean).not.toContain('onclick');
    expect(clean).not.toContain('javascript:');
    expect(clean).toContain('rel="noopener noreferrer"');
  });

  it('markdownParser: українські переноси, таблиці та вкладені цитати при round-trip', async () => {
    const markedInstance = await getMarked();
    const md = [
      '## Заголовок українською',
      '',
      'Абзац із **жирним**, *курсивом*, `кодом` та [лінком](https://steemit.com).',
      '',
      '> Перший рядок цитати',
      '> Другий рядок цитати',
      '',
      '- [x] Готове завдання',
      '- [ ] Наступне завдання',
    ].join('\n');

    const html = await markedInstance.parse(md);
    const roundTrip = htmlToMarkdown(html);
    expect(roundTrip).toContain('## Заголовок українською');
    expect(roundTrip).toContain('**жирним**');
    expect(roundTrip).toContain('`кодом`');
    expect(roundTrip).toContain('[лінком](https://steemit.com)');
    expect(roundTrip).toContain('- [x] Готове завдання');
    expect(roundTrip).toContain('- [ ] Наступне завдання');
  });
});

describe('4. Фід-коментування та Інбокс: відтворення дефектів архітектури', () => {
  it('BUG (Quote): багаторядкове виділення при формуванні цитати втрачає префікс "> " з 2-го рядка', () => {
    const selectedText = 'Перший абзац виділення\nДругий абзац виділення';
    // Поточна логіка в useReaderInteraction.ts:142 -> `> ${selectedText}\n\n`
    const currentQuote = `> ${selectedText}\n\n`;
    const lines = currentQuote.trim().split('\n');
    expect(lines[0].startsWith('> ')).toBe(true);
    expect(lines[1].startsWith('> ')).toBe(false); // Баг! 2-й рядок без цитування!

    // Очікуваний безпечний формат:
    const fixedQuote =
      selectedText
        .split('\n')
        .map((line) => (line.trim() ? `> ${line}` : '>'))
        .join('\n') + '\n\n';
    expect(fixedQuote).toBe('> Перший абзац виділення\n> Другий абзац виділення\n\n');
  });

  it('BUG (Inbox): групування за parent_permlink дробить один пост, а fetchThread дублює кореневий коментар', () => {
    const replies = [
      {
        author: 'u1',
        permlink: 'r1',
        parent_author: 'me',
        parent_permlink: 'my-post',
        root_author: 'me',
        root_permlink: 'my-post',
        body: 'Comment on post',
      },
      {
        author: 'u2',
        permlink: 'r2',
        parent_author: 'me',
        parent_permlink: 're-u1-1', // відповідь у тій же темі, але на мій коментар
        root_author: 'me',
        root_permlink: 'my-post',
        body: 'Nested reply in same post',
      },
    ];

    // Поточне групування в ReaderInboxDrawer.tsx:58 -> parent_author/parent_permlink
    const currentGroups: Record<string, typeof replies> = {};
    for (const r of replies) {
      const k = `${r.parent_author}/${r.parent_permlink}`;
      (currentGroups[k] ||= []).push(r);
    }
    expect(Object.keys(currentGroups)).toHaveLength(2); // Один пост розбито на 2 різні картки-теми!

    // Групування по root_author/root_permlink об'єднує дерево обговорення під одним постом:
    const rootGroups: Record<string, typeof replies> = {};
    for (const r of replies) {
      const k = `${r.root_author}/${r.root_permlink}`;
      (rootGroups[k] ||= []).push(r);
    }
    expect(Object.keys(rootGroups)).toEqual(['me/my-post']);

    // Симуляція fetchThread з useReaderInbox.ts:199 -> `[post, ...replies]`
    const post = replies[0];
    const childReplies = [{ author: 'u3', permlink: 'r3', parent_author: 'u1', parent_permlink: 'r1', body: 'Child' }];
    const simulatedThread = [post, ...childReplies];
    // При рендері у ReaderInboxReplyCard:152 `thread` містить сам `post` як 1-й елемент!
    expect(simulatedThread[0].permlink).toBe(post.permlink);
  });
});
