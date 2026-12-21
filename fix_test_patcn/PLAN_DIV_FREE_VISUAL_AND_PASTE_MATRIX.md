# План та матриця перетворень: чисті теги у Visual без зайвих `<div>` + уніфікована вставка

> **Статус:** чернетка плану для перегляду та ваших коментарів (код у `src/` **не** змінювався).  
> **Пов’язаний звіт:** `fix_test_patcn/DIV_AND_PASTE_NORMALIZATION_REPORT.md`  
> **Принцип:** у Visual (`contentEditable`) — **чисті семантичні теги без `<div>`-обгорток** (списки = просто `<ul><li>`, `<ol><li>`), а **`<div>` дозволено лише для вузького списку спецформатів Steem** (червоний `phishy` як блок із нового рядка, `pull-left`/`pull-right`, `clearfix`, багатоблочне вирівнювання).  
> **Окреме обмеження:** питання базового `\n\n` ↔ порожній рядок для курсора тут навмисно **не** переписується.

---

## 1. Детальна матриця перетворень (`Code ↔ Visual ↔ Paste ↔ Steem`)

> Колонка **«Ваш коментар»** залишена спеціально для правок і уточнень перед реалізацією.

| # | Елемент | Зараз: Code → Visual | Зараз: Paste у Visual | **Ціль у Visual (без зайвих `<div>`)** | **Ціль у Code (Steem-сумісний)** | `<div>` у Code? | `<div>` у Visual? | Ваш коментар |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Звичайний абзац | `<p>...</p>` | `<p>...</p>` (або голі `<div>`) | `<p>...</p>` | Звичайний текст (без `<p>`/`<div>`) | **НІ** | **НІ** | |
| 2 | Щільний маркований список (`- a\n- b`) | `<ul><li>a</li><li>b</li></ul>` | З `<p>`/`<div class="line">`: **N окремих `<ul>` + `<div data-block-sep>`** | **Один `<ul><li>a</li><li>b</li></ul>`** | `- a\n- b` | **НІ** | **НІ** | |
| 3 | Розріджений список (`- a\n\n- b`) | `<ul><li>a</li></ul><div data-block-sep></div><ul><li>b</li></ul>` | Те саме — **широкі розриви** | **Один `<ul><li>a</li><li>b</li></ul>`** *(при вставці з буфера — зводити до tight-списку; при окремому списку в Code — без `div` у DOM)* | `- a\n- b` *(або рішення користувача — див. §4)* | **НІ** | **НІ** | |
| 4 | Нумерований список (`1. a\n2. b`) | `<ol><li>a</li><li>b</li></ol>` (при `\n\n` — розбиває на кілька `<ol>`) | З `<p>`/`<div class="line">`: **кілька `<ol>`**, великі розриви | **Один `<ol><li>a</li><li>b</li></ol>`** | `1. a\n2. b` | **НІ** | **НІ** | |
| 5 | Вкладений список | `<ul><li>a<ul><li>b</li></ul></li></ul>` (при `\n\n` — **плоскі `<ul>`**) | При HTML pretty-print або `\n\n` — втрачає вкладеність | `<ul><li>a<ul><li>b</li></ul></li></ul>` (без `<p>` всередині `<li>`) | `- a\n  - b` | **НІ** | **НІ** | |
| 6 | Список завдань (`- [ ]` / `- [x]`) | `<ul><li><input type="checkbox" disabled> ...</li></ul>` (при `\n\n` — ріжеться) | З `<p>`: **ріжеться на окремі `<ul>`** | **Один `<ul><li><input type="checkbox" disabled> ...</li></ul>`** | `- [ ] ...\n- [x] ...` | **НІ** | **НІ** | |
| 7 | `<li>` з `<p>` усередині (з GitHub/Docs/чату) | `li > p:only-child` розгортається (`wysiwygDomSerializer.ts:63`) | **НЕ розгортається**; 2 `<p>` **розривають список навпіл** | Одинарний `<p>` → текст прямо в `<li>`; кілька `<p>` → `текст<br>текст` у межах одного `<li>` | `- item` або `- item\n  continuation` | **НІ** | **НІ** | |
| 8 | Цитата (`> a\n> b`) | `<blockquote><p>a<br>b</p></blockquote>` (при `\n\n` — 2 окремі `<blockquote>`) | `<p>> a</p><p>> b</p>` → **2 окремі `<blockquote>` (~18px розрив)** | **Один `<blockquote><p>a<br>b</p></blockquote>`** | `> a\n> b` | **НІ** | **НІ** | |
| 9 | Таблиця Markdown (`\| A \| B \|`) | `<table><thead>...</thead><tbody>...</tbody></table>` (+ `.table-spacer` на межах) | З `<div class="line">`/`<p>`: **ламається на 3 `<p>` + `data-block-sep`** | Чиста `<table><thead>...<tbody>...</table>` (без `div`-обгорток; `.table-spacer` лише як фокус-якір на початку/кінці документа) | `\| A \| B \|\n\| --- \| --- \|\n\| 1 \| 2 \|` | **НІ** | **НІ** | |
| 10 | Блок коду (` ``` `) | `<pre><code>...</code></pre>` | З `<div class="line">`: **зайві `\n` зверху й знизу** | Чистий `<pre><code>...</code></pre>` (без `steem-code-block` у Visual) | ```` ```\n...\n``` ```` | **НІ** | **НІ** | |
| 11 | Заголовки (`#`..`######`) | `<h1>...</h1>`..`<h6>...</h6>` | `<h1>...</h1>` (якщо HTML — ок; якщо `<p># Title</p>` — ок після `strip`) | Чисті `<h1>`..`<h6>` | `# Title` | **НІ** | **НІ** | |
| 12 | Горизонтальна лінія (`---`) | `<hr>` | `<hr>` (при `\n` — може стати Setext без захисту) | Чистий `<hr>` | `\n---\n` (з порожнім рядком перед `---`, щоб не став `h2`) | **НІ** | **НІ** | |
| 13 | **Червоний текст (`phishy`) — ЄДИНИЙ колір Steem** | **Лишається `<div class="phishy">`** (бо `wysiwygDomSerializer` не чистить) | **Перетворюється на `<p><span class="phishy">`**; при `editorSync` додає `\n\n` навколо | **Окремий блок із нового рядка:** `<p class="phishy">...</p>` *(без `<div>` і БЕЗ інлайнового `<span>` всередині звичайного абзацу!)* | **З нового рядка:** `<div class="phishy">\n...\n</div>` *(один `\n` навколо — без роздутих `\n\n`)* | **ТАК (обов’язково!)** | **НІ** (`<p class="phishy">`) | |
| 14 | Інлайн червоний у середині рядка (`text <span class="phishy">word</span>`) | Інлайн `<span class="phishy">` (некоректно в Steemit!) | `useMarkdownFormatActions.ts:178` і `useWysiwygFormatActions.ts:259` **створюють `<span>`!** | **Не створювати інлайн!** Кнопка/конвертація виносить у блочний `<p class="phishy">` або знімає заборонений інлайн-обгортку | `<div class="phishy">\n...\n</div>` **тільки з нового рядка** | **ТАК (лише блок!)** | **НІ** | |
| 15 | `text-blue` / `text-green` | Досі в `DOM_PURIFY_CONFIG` і `normalizeHtmlForVisualEditor` | Генеруються назад у `<div class="text-blue/green">` | Прибирати обгортку → звичайний `<p>` (бо Steem їх не рендерить) | Звичайний текст (без `<div class="text-blue/green">`) | **НІ** | **НІ** | |
| 16 | Вирівнювання по центру | `<center>...</center>` або `<div class="text-center">...</div>` | Кнопка дає `<center>`, парсер знає обидва | Єдиний тег `<center>` (або `<p class="text-center">` для 1 абзацу) — **не дублювати** | `<center>\n...\n</center>` | **НІ** | **НІ** (`<center>`) | |
| 17 | Вирівнювання вліво (`Left`) | **Клас губиться!** (немає в `DOMPurify` і `editorSync.ts`) | Кнопка вставляє `<div class="text-left">`, який потім ламається | Звичайний `<p>` (зняти вирівнювання, бо ліве — стандарт) | Звичайний текст (без `<div class="text-left">`) | **НІ** | **НІ** | |
| 18 | Вирівнювання вправо (`Right`) | `<div class="text-right">...</div>` | `<div class="text-right">...</div>` | `<p class="text-right">` для 1 абзацу *(або спецблок для кількох)* | `<div class="text-right">\n...\n</div>` | **ТАК** (спецформат) | **НІ** для 1 абзацу (`<p class="text-right">`) | |
| 19 | Вирівнювання по ширині (`Justify`) | `<div class="text-justify">...</div>` | `<div class="text-justify">...</div>` | `<p class="text-justify">` для 1 абзацу *(або спецблок для кількох)* | `<div class="text-justify">\n...\n</div>` | **ТАК** (спецформат) | **НІ** для 1 абзацу (`<p class="text-justify">`) | |
| 20 | Обтікання (`pull-left`, `pull-right`) | `<div class="pull-left">...</div>` | `<div class="pull-left">...</div>` | **Залишити `div.pull-left` / `div.pull-right`** (виправданий спецконтейнер) | `<div class="pull-left">\n...\n</div>` | **ТАК** (спецмакет) | **ТАК** (виняток) | |
| 21 | Скидання float (`clearfix`) | `<div class="clearfix"></div>` | `<div class="clearfix"></div>` | **Залишити** лише якщо вже є в коді | `<div class="clearfix"></div>` | **ТАК** (спецмакет) | **ТАК** (виняток) | |
| 22 | Технічний розділювач `data-block-sep="true"` | **Лишається прихованим у DOM** (`display: none`) | **Лишається прихованим у DOM** | **ПОВНІСТЮ ВИДАЛЯТИ** на вході у Visual | **Ніколи не потрапляє в Code** | **НІ** | **НІ** | |
| 23 | Голий `<div>` з `contentEditable` / буфера | Падає як `<div>` | `div.line` → зайвий `\n\n` | Конвертувати в `<p>` (або в plain-text-лінії, якщо всередині чистий Markdown) | Звичайний текст / Markdown | **НІ** | **НІ** | |

---

## 2. Єдиний конвеєр нормалізації (пропонована архітектура)

Замість трьох різних гілок (`Code → Visual`, `Paste`, `Buttons`) — **одна спільна функція очищення HTML для Visual** і **розумний вибір `text/plain` vs `text/html` на вставці**:

```text
                       ┌──────────────────────┐
  Paste (Clipboard) ───┤ looksLikeRawMarkdown?│
                       └───────┬──────────────┘
                    ТАК        │        НІ
          ┌────────────────────┘        └────────────────────┐
          ▼                                                  ▼
   text/plain (без HTML-обгортки                 htmlToMarkdown(htmlData)
   <p> / <div class="line"> від VS Code)         [зі схлопуванням line-div/p
          │                                       для списків/таблиць/цитат/коду]
          └────────────────────┬─────────────────────────────┘
                               ▼
                    getMarked().parse(md)
                               ▼
          ┌────────────────────────────────────────────┐
          │ sanitizeAndUnifyHtmlForVisual(html)        │  ← ЄДИНЕ місце для:
          │  1. Видалити [data-block-sep]              │    Code→Visual І Paste!
          │  2. Злити сусідні <ul> / <ol>, якщо їх     │
          │     розбив лише [data-block-sep]           │
          │  3. Розгорнути li > p:only-child           │
          │  4. Склеїти кілька <p> всередині <li>      │
          │  5. div.phishy / span.phishy → блочний     │
          │     <p class="phishy"> (винесення з        │
          │     середини рядка за узгодженим правилом) │
          │  6. div.text-blue/green/left → зняти клас  │
          │  7. div.text-right/justify (1 абзац)       │
          │     → <p class="text-right/justify">       │
          │  8. Прибрати порожні текстові вузли в      │
          │     ul/ol/table/thead/tbody/tr             │
          │  9. Зберегти лише pull-left/right/clearfix │
          └────────────────────────────────────────────┘
                               ▼
                    Вставка в Visual DOM
        (чисті <ul><li>, <ol><li>, <p>, <blockquote>,
         <table>, <pre><code>, <p class="phishy">)
```

---

## 3. Поетапний план впровадження (для обговорення перед кодом)

### Етап 1 — Розумна вставка з буфера (`WysiwygCanvas.tsx`)
- Додати детектор `looksLikeRawMarkdownClipboard(textData)` (списки `- / * / + / 1. / - [ ]`, таблиці `| --- |`, цитати `> `, fenced code ```` ``` ````, заголовки `# `).
- Якщо `text/plain` містить чистий Markdown, ігнорувати обгортку `text/html` (`<p>` / `<div class="line">` з VS Code / чатів) — парсити `text/plain` напряму.
- Перевірити, щоб `htmlData` з реальною розміткою (`<ul>`, `<table>`, `<b>`, `<a href>`) продовжував іти через `htmlToMarkdown`.
- **Результат:** вставка Markdown-списків, таблиць, цитат і кодових блоків із буфера перестане створювати гігантські відступи й розбиті блоки.

### Етап 2 — Уніфікований санітайзер для Visual (`wysiwygDomSerializer.ts` + `markdownParser.ts`)
- Винести єдину функцію `sanitizeAndUnifyHtmlForVisual(html)` і викликати її **однаково** і в `prepareVisualHtmlFromMarkdown()`, і в `WysiwygCanvas.onPaste`, і в `insertAtCursor()` (`useCursorInsertionActions.ts`).
- Прибирати `<div data-block-sep="true"></div>` з живого DOM Visual (і за замовчуванням не залишати прихованих порожніх `div` у `contentEditable`).
- Розгортати `li > p:only-child` та багатоабзацні `<li>` без розривання списку.
- Очищати зайві порожні рядки всередині `<pre><code>` при перетворенні з line-div'ів.
- **Файли:** `src/utils/editor/wysiwygDomSerializer.ts`, `src/utils/markdownParser.ts`, `src/components/editor/WysiwygCanvas.tsx`, `src/hooks/editor/formatting/useCursorInsertionActions.ts`.

### Етап 3 — Єдине правило для `phishy` (тільки червоний, тільки блок із нового рядка) і чистка кольорів/вирівнювання
- Прибрати створення інлайнового `<span class="phishy">` у `useMarkdownFormatActions.ts:178` та `useWysiwygFormatActions.ts:259` — завжди оформлювати як блочний `<p class="phishy">` у Visual і `<div class="phishy">\n...\n</div>` з нового рядка в Code (без роздування `\n\n` навколо).
- Забезпечити, щоб `htmlToMarkdown()` (`editorSync.ts:189–198, 351–360`) не додавав зайві `\n\n\n` після `phishy`.
- Позбутися генерації/підтримки неробочих `text-blue` і `text-green` (привести старі входження до чистого тексту або залишити read-only strip).
- Виправити кнопку `Left` (`toolsMap.tsx:131`): замість зламаного `<div class="text-left">` — знімати вирівнювання до чистого `<p>`.
- Уніфікувати `text-right` / `text-justify`: одиночний абзац у Visual = `<p class="text-right">` / `<p class="text-justify">`, у Code = `<div class="text-right">` / `<div class="text-justify">`.
- Уніфікувати `center`: канонічний тег `<center>` замість дублювання з `div.text-center`.
- **Файли:** `src/lib/editorSync.ts`, `src/utils/markdownParser.ts`, `src/hooks/editor/formatting/useMarkdownFormatActions.ts`, `src/hooks/editor/formatting/useWysiwygFormatActions.ts`, `src/components/editor/toolsMap.tsx`, `src/utils/editor/codeEditorDivBreakout.ts`.

### Етап 4 — Автотести матриці перетворень
- Створити `fix_test_patcn/test_div_free_paste_matrix.ts`, який автоматично проганяє всі 23 рядки матриці (`Code → Visual → Code`, `Paste HTML → Visual → Code`, `Paste Plain MD → Visual → Code`) і перевіряє:
  - 0 `<div data-block-sep>` у Visual DOM;
  - 0 `<div>` усередині або навколо `<ul>`, `<ol>`, `<li>`, `<blockquote>`, `<table>`, `<pre>`, `<p>`;
  - 0 інлайнових `<span class="phishy">`;
  - збереження єдиного `<ul>`/`<ol>` і вкладеності;
  - збереження таблиць і цитат без фантомних відступів;
  - коректний Steem-блок `<div class="phishy">\n...\n</div>` з нового рядка в Code.

---

## 4. Відкриті питання (допишіть ваші рішення перед стартом реалізації)

1. **Два окремі списки підряд у чистому Markdown (`- a\n\n- b`):**
   - *Варіант A:* при **вставці з буфера** автоматично зводити до одного компактного `<ul>`, а при **`Code → Visual`** теж показувати як один `<ul>` (чи два окремі `<ul>` без `data-block-sep`?)
   - *Варіант B:* завжди склеювати `- a\n\n- b` в один `<ul>` (але тоді два незалежних списки без тексту між ними об’єднаються).
   - **Ваше рішення:** `...`

2. **`phishy` у середині звичайного речення (при вставці старого тексту з `<span class="phishy">` або при кліку на кнопку червоного всередині рядка):**
   - *Варіант A:* виносити виділений фрагмент / абзац на новий рядок у власний `<p class="phishy">` (щоб у Code завжди був робочий `<div class="phishy">`).
   - *Варіант B:* застосовувати червоний до **всього поточного абзацу** (`<p class="phishy">`), без розривання речення на три блоки.
   - **Ваше рішення:** `...`

3. **Доля `text-blue` і `text-green`:**
   - Повністю видалити з парсера/серіалізатора (щоб старий текст просто ставав звичайним `<p>`), чи ще лишити тільки візуальний CSS-стиль?
   - **Ваше рішення:** `...`

4. **Кнопка `Left` (`toolsMap.tsx:131`):**
   - Прибирати вирівнювання до звичайного `<p>` (рекомендовано, бо ліве вирівнювання й так стандарт у Steem), чи додавати `text-left` у `DOMPurify` і `editorSync.ts`?
   - **Ваше рішення:** `...`

5. **Формат `<center>` vs `<div class="text-center">`:**
   - Залишити єдиним каноном `<center>` у Visual і Code (і при читанні `div.text-center` автоматично конвертувати в `<center>`)?
   - **Ваше рішення:** `...`
