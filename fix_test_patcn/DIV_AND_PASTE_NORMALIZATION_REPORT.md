# Звіт аналізу: зайві `<div>`-обгортки, ланцюжки перетворень і аномалії вставки з буфера обміну

> **Статус:** лише аналіз (код у `src/` не змінювався).  
> **Пов’язаний документ із матрицею та етапним планом:** `fix_test_patcn/PLAN_DIV_FREE_VISUAL_AND_PASTE_MATRIX.md`  
> **Діагностичний скрипт:** `fix_test_patcn/diag_paste_spacing.ts`

---

## 1. Головний висновок

У проєкті зараз співіснують **чотири різні шляхи**, які по-різному обробляють ті самі елементи (`<div>`, `<span>`, `<ul>`, `<blockquote>`, `<table>`, `phishy`, вирівнювання):

1. **Перехід `Code → Visual`** (`src/utils/editor/wysiwygDomSerializer.ts` → `getMarked()` → `innerHTML`).
2. **Вставка з буфера у Visual** (`src/components/editor/WysiwygCanvas.tsx:106–195` → `htmlToMarkdown()` або `getMarked()` → `normalizeHtmlForVisualEditor()` → `execCommand('insertHTML')`).
3. **Кнопки панелі інструментів** (`src/components/editor/toolsMap.tsx` → `useWysiwygFormatActions.ts` / `useMarkdownFormatActions.ts`).
4. **Зворотна конвертація `Visual → Code`** (`src/lib/editorSync.ts:htmlToMarkdown`).

Через відсутність **єдиної нормалізації тегів** і через попередні точкові правки:
- у Visual потрапляють `<div>`-розділювачі й `<div>`-обгортки, яким там не місце;
- вставка чистого Markdown із браузера/чату/VS Code розрізає цілісні списки, таблиці й цитати на окремі блоки з великими `margin`;
- червоний колір (`phishy`) працює непослідовно (деінде вставляється інлайновим `<span>`, що ламає Steemit-рендер), а застарілі `text-blue`/`text-green` і неробочий `text-left` створюють розсинхрон між режимами.

---

## 2. Фактичні ланцюжки перетворень (як це працює зараз)

### Ланцюжок A: Вставка з буфера обміну у Visual (`WysiwygCanvas.tsx:106–195`)

```text
Clipboard (text/html + text/plain)
  │
  ├─ [якщо textData — це URL зображення] → <img src="..." alt="image">
  │
  ├─ [якщо НЕМАЄ htmlData і НЕМАЄ Markdown-символів]
  │     → plainTextToParagraphHtml(textData) → <p>...</p>
  │
  ├─ [якщо Є htmlData]  <── ПРІОРИТЕТ ЗАВЖДИ В htmlData!
  │     → htmlToMarkdown(htmlData)           (src/lib/editorSync.ts)
  │     → getMarked().parse(md)              (src/utils/markdownParser.ts)
  │
  └─ [інакше (лише textData з Markdown)]
        → convertBareImageUrlsToMarkdown(textData)
        → getMarked().parse(processed)
  │
  ▼
normalizeHtmlForVisualEditor(finalHtml.trim())  ← лише phishy/text-blue/text-green div→p>span
  │ (НЕ знімає li>p:only-child!)
  │ (НЕ прибирає <div data-block-sep="true">!)
  │ (НЕ прибирає порожні текстові вузли в ul/ol/table!)
  ▼
document.execCommand('insertHTML', false, finalHtml)
  └─ у Chromium/WebView часто вставляє порожні <p><br></p> навколо блоків
```

**Підтверджено запуском `fix_test_patcn/diag_paste_spacing.ts`:**

| Сценарій буфера обміну | Проміжний Markdown (`htmlToMarkdown`) | Фактичний HTML (`getMarked().parse`) | Наслідок у Visual |
| --- | --- | --- | --- |
| `<p>- item 1</p><p>- item 2</p><p>- item 3</p>` | `"- item 1\n\n- item 2\n\n- item 3"` | `<ul><li>item 1</li></ul><div data-block-sep="true"></div><ul><li>item 2</li></ul><div data-block-sep="true"></div><ul><li>item 3</li></ul>` | **3 окремі `<ul>`** з `margin: 0.5rem / 0.85rem` між кожним пунктом |
| `<div class="line">- item 1</div><div class="line">- item 2</div>` (VS Code) | `"- item 1\n\n- item 2"` | 2 окремі `<ul>` + `<div data-block-sep="true"></div>` | Те саме — **величезний розрив між пунктами** |
| `<div>- item 1</div><div>- item 2</div>` (голий `div` без `class`) | `"- item 1\n- item 2"` | `<ul><li>item 1</li><li>item 2</li></ul>` | Нормальний єдиний список |
| `- item 1\n\n  - sub 1\n\n- item 2` (plain MD) | *(напряму в `getMarked`)* | 3 плоскі `<ul>` + `<div data-block-sep="true">` | **Втрачається вкладеність**, пункти розпадаються |
| `1. first\n\n2. second\n\n3. third` | *(напряму в `getMarked`)* | 3 окремі `<ol>` + `<div data-block-sep="true">` | Великі розриви, ризик скидання нумерації |
| `<div class="line">\| A \| B \|</div><div class="line">\| --- \| --- \|</div><div class="line">\| 1 \| 2 \|</div>` | `"\| A \| B \|\n\n\| --- \| --- \|\n\n\| 1 \| 2 \|"` | `<p>\| A \| B \|</p><div data-block-sep="true"></div><p>\| --- \| --- \|</p>...` | **Таблиця не розпізнається взагалі** |
| `<p>> line 1</p><p>> line 2</p>` | `"> line 1\n\n> line 2"` | `<blockquote><p>line 1</p></blockquote><blockquote><p>line 2</p></blockquote>` | **2 окремі цитати**, ~`18px` розрив (`--wysiwyg-spacing`) |
| `<div class="line">```js</div><div class="line">const a = 1;</div><div class="line">```</div>` | `"```js\n\nconst a = 1;\n\n```"` | `<pre><code class="language-js">\nconst a = 1;\n</code></pre>` | Зайві порожні рядки зверху/знизу в блоці коду |
| `<div class="phishy">warn</div><p>next</p>` | `"<div class=\"phishy\">\n\nwarn\n</div>\n\n\nnext"` | `<div class="phishy"><p>warn</p></div><p class="editor-blank-line"><br></p><p>next</p>` | **Зайвий порожній рядок** після `phishy` |
| `<ul><li><p>item 1</p><p>desc</p></li><li><p>item 2</p></li></ul>` | `"- item 1\n\ndesc\n- item 2"` | `<ul><li>item 1</li></ul><p>desc</p><ul><li>item 2</li></ul>` | **Список розривається навпіл** |
| `<p>- a</p><p><br></p><p>- b</p>` | `"- a\n\n\n- b"` | `<ul><li>a</li></ul><p class="editor-blank-line"><br></p><ul><li>b</li></ul>` | Подвійний розрив (`<ul>` + порожній `<p>`) |

---

### Ланцюжок B: `Code → Visual` (`wysiwygDomSerializer.ts:18–142`)

```text
Markdown у store
  │
  ▼
processContentForSteem(textWithMarkers)
  │
  ▼
getMarked().parse(processed)         (src/utils/markdownParser.ts)
  ├─ вставляє <div data-block-sep="true"></div> між списками (`190`) і таблицями (`201`)
  ├─ вставляє <p class="editor-blank-line"><br></p> для \n{3,} (`182`)
  └─ DOMPurify (ДОЗВОЛЯЄ div з класами text-blue, text-green, pull-*, text-right, text-justify, text-center, clearfix, phishy; НЕ дозволяє text-left!)
  │
  ▼
tempDiv очистка (wysiwygDomSerializer.ts:63–133):
  ├─ розгортає li > p:only-child (✓)
  ├─ замінює голі <br> на <p class="editor-blank-line"><br></p>
  ├─ видаляє порожні текстові вузли в ul/ol/table/thead/tbody/tr (✓)
  ├─ додає .table-spacer лише до першого/останнього TABLE
  ├─ НЕ викликає normalizeHtmlForVisualEditor()! (розбіжність із paste!)
  └─ НЕ прибирає <div data-block-sep="true"></div> з DOM!
```

---

### Ланцюжок C: `Visual → Code` (`src/lib/editorSync.ts:30–414`)

```text
DOM у wysiwygRef
  │
  ▼
mergeAdjacentPhishy(body)            (рядки 37–56) — зливає сусідні .phishy через <br>
  │
  ▼
convertNode(node):
  ├─ span.phishy / span.text-blue / span.text-green
  │     → "\n\n<div class=\"...\">\n\n${content}\n</div>\n\n"   (рядки 189–198)  <── зайві \n\n!
  ├─ div.phishy / div.text-blue / div.text-green
  │     → "\n\n<div class=\"...\">\n\n${content}\n</div>\n\n"   (рядки 351–360)  <── зайві \n\n!
  ├─ div.pull-left / pull-right / text-justify / text-right / text-center
  │     → "\n<div class=\"...\">\n${inner.trim()}\n</div>\n"    (рядки 339–350)
  ├─ div.text-left
  │     → ВІДСУТНІЙ У switch! Падає у звичайний div → ВТРАЧАЄ КЛАС!
  ├─ div.clearfix
  │     → "\n<div class=\"clearfix\"></div>\n"
  ├─ div[data-block-sep]
  │     → "" (ігнорується, але в DOM лишався)
  ├─ div без class
  │     → сусідні без порожнього рядка, інакше "\n${inner}\n"
  └─ ul / ol / li
        → чистий Markdown (- / 1. / - [ ])
```

---

## 3. Інвентаризація ВСІХ `<div>`-обгорток у проєкті

| Клас / тег | Де створюється / дозволений | Чи справді потрібен у Code (Steem)? | Чи потрібен як `<div>` у Visual? | Статус проблеми |
| --- | --- | --- | --- | --- |
| `<div data-block-sep="true">` | `markdownParser.ts:190, 201` | **НІ** (чисто технічний хак для `marked`) | **НІ** (висіти в `contentEditable` як прихований вузол не має) | **Шкідливий** — ріже списки й таблиці |
| `<div class="phishy">` | `toolsMap.tsx:119`, `useMarkdownFormatActions.ts:122,194`, `editorSync.ts:191,353` | **ТАК** — єдиний робочий колір (червоний) у Steem, **і ТІЛЬКИ з нового рядка як блок `<div>`**, НЕ інлайном | **БАЖАНО** або чистий `<p class="phishy">` / блочний вузол (без зайвих інлайнових `<span>`!) | **Конфлікт:** у 2 місцях вставляється інлайновий `<span class="phishy">` (`useMarkdownFormatActions.ts:178`, `useWysiwygFormatActions.ts:259`), а `editorSync.ts` накручує зайві `\n\n` |
| `<div class="text-blue">`, `<div class="text-green">` | `markdownParser.ts:9–11,258–269`, `editorSync.ts:192–198,354–360`, `codeEditorDivBreakout.ts:19–20`, `wysiwygDeletionHelpers.ts`, `markdown.css:9–10` | **НІ** (на Steem не працюють) | **НІ** | **Залишковий код** — варто прибрати з генерації/логіки (або лишити безпечне зчитування без створення) |
| `<div class="text-left">` | `toolsMap.tsx:131`, `useWysiwygFormatActions.ts:264` | Зазвичай дефолтне вирівнювання (зайвий `<div>`) | **НІ** (`<p>` або зняття вирівнювання) | **Баг:** відсутній і в `DOM_PURIFY_CONFIG.ADD_CLASSES.div`, і в `editorSync.ts` — мовчки зникає! |
| `<div class="text-right">` | `toolsMap.tsx:133`, `useWysiwygFormatActions.ts:267`, `editorSync.ts:347`, `markdownParser.ts:9` | **ТАК** (спеціальне вирівнювання) | Краще як `<p class="text-right">` (чи атрибут), або мінімальний контейнер лише для багатоблочного фрагмента | Частково неузгоджено з `text-center` (`<center>`) |
| `<div class="text-justify">` | `toolsMap.tsx:134`, `useWysiwygFormatActions.ts:270`, `editorSync.ts:345`, `markdownParser.ts:9` | **ТАК** (спеціальне вирівнювання) | Краще `<p class="text-justify">` для одного абзацу, `<div>` лише для кількох блоків | Потребує єдиного правила |
| `<div class="text-center">` vs `<center>` | `toolsMap.tsx:132` вставляє `<center>`, а `editorSync.ts:349` і `markdownParser.ts:9` знають ще й `<div class="text-center">` | **ТАК**, у Steem стандарт — `<center>` (або `div.text-center`) | `<center>` або `<p class="text-center">` без подвійних правил | **Дублювання** двох механізмів |
| `<div class="pull-left">`, `<div class="pull-right">` | `markdownParser.ts:9,208–213`, `editorSync.ts:339–342`, `wysiwyg.css:77–87` | **ТАК** (Steem-обтікання зображень/колонок) | **ТАК** (окремий випадок спеціального макета — `<div>` виправданий) | Ок, але важливо не розносити на зайві порожні рядки |
| `<div class="clearfix"></div>` | `editorSync.ts:343`, `markdownParser.ts:9`, `wysiwyg.css:89` | **ТАК** (рідкісний Steem-скидувач float) | Лише коли вже є в коді | Ок як спецвипадок |
| `<div class="steem-code-block">` / `<div class="steem-code-scroll">` | `postFormatting.ts:147` | **НІ** (тільки Reader/Preview) | **НІ** (у Visual має бути чистий `<pre><code>`) | Ізолювати від Visual |
| Голий `<div>` без `class` | `contentEditable` браузера, буфер обміну (VS Code тощо) | **НІ** | **НІ** (має нормалізуватися у `<p>` / `<ul>` / `<blockquote>` / `<pre>`) | Головне джерело хаосу при вставці |

---

## 4. Топ-6 підтверджених протиріч у коді

1. **Пріоритет `text/html` над `text/plain` при вставці Markdown-тексту (`WysiwygCanvas.tsx:161–167`).**  
   Скопійований з редактора/чату/сайту Markdown загортається джерелом у `<p>` чи `<div class="line">`, а `htmlToMarkdown()` перетворює кожен рядок на окремий абзац (`\n\n`).
2. **Агресивне розрізання списків і таблиць через `<div data-block-sep="true"></div>` (`markdownParser.ts:186–203`).**  
   Замість одного `<ul>`/`<ol>` створюються десятки окремих списків із великими зовнішніми `margin`.
3. **Суперечливе правило для `phishy` (червоний колір).**  
   За правилами Steem `phishy` працює **лише як блочний `<div class="phishy">` із нового рядка**. Але зараз:
   - `useMarkdownFormatActions.ts:178` створює інлайновий `<span class="phishy">word</span>`;
   - `useWysiwygFormatActions.ts:259` створює інлайновий `<span class="phishy">...</span>`;
   - `normalizeHtmlForVisualEditor()` викликається при вставці (`WysiwygCanvas.tsx:171`), але **не** при `Code → Visual` (`wysiwygDomSerializer.ts`);
   - `editorSync.ts:191, 353` додає `\n\n` і до, і після блоку, створюючи фантомні порожні рядки.
4. **Неіснуючий `text-left` на кнопці панелі (`toolsMap.tsx:131`).**  
   Кнопка вставляє `<div class="text-left">`, але клас не дозволений у `DOMPurify` і відсутній у `editorSync.ts`.
5. **Залишкові `text-blue` та `text-green`**, які Steem не підтримує, але які досі роздувають `markdownParser.ts`, `editorSync.ts`, `codeEditorDivBreakout.ts`, `wysiwygDeletionHelpers.ts` і `markdown.css`.
6. **Несинхронізована очистка DOM між `prepareVisualHtmlFromMarkdown()` і `WysiwygCanvas.onPaste`.**  
   Перша знімає `li > p:only-child` і порожні текстові вузли в списках/таблицях, друга — ні; друга викликає `normalizeHtmlForVisualEditor()`, перша — ні.
