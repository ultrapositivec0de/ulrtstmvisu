# Етап 2: Стори Zustand, історія змін і єдине володіння ключами сховища

**Залежності:** Етап 1 (бажано, паралельно можливий)  
**Пріоритет:** Критичний

---

## Мета етапу
Усунути десинхронізацію стану в сторах, полагодити й підключити реальну систему Undo/Redo (`useHistoryStore`), прибрати невикористовувані файли та ліквідувати гонки перезапису ключів `localStorage` між кількома модулями.

---

## Детальний перелік завдань

### 2.1. Виправлення та реальна інтеграція `useHistoryStore` (`src/store/historyStore.ts`)
- [x] **Виправити баг модульної змінної `pendingSnapshot`**:
  - При виклику `undo(currentSnapshotInput)` та `redo(currentSnapshotInput)` завжди обнуляти `pendingSnapshot = null` і скасовувати `debounceTimer`, щоб застаріла чернетка не потрапила в стек `future` при наступному `undo()`.
  - Перенести `pendingSnapshot` і `debounceTimer` або всередину об'єкта/рефу життєвого циклу стора, або гарантувати ізоляцію при `clearHistory()`.
- [x] **Підключити `useHistoryStore` до реального контуру редактора**:
  - Записувати знімки (`pushSnapshot`) при введенні тексту, форматуванні (`useMarkdownFormatActions`, `useWysiwygFormatActions`), вставці таблиць/медіа, зміні режиму.
  - Пов'язати `Ctrl/Cmd+Z` і `Ctrl/Cmd+Shift+Z` / `Ctrl/Cmd+Y` та (за потреби) сенсорні кнопки Undo/Redo у `TamedWidget` / панелі інструментів із відновленням `content` та `cursorStart`/`cursorEnd`.
  - Врахувати, що при відновленні стану у `visual`-режимі мають зберігатися/коректно відтворюватися умисні порожні рядки й якірні параграфи таблиць (див. Етап 3).

### 2.2. Синхронізація та межі в `useEditorStore` (`src/store/editorStore.ts`)
- [x] Узгодити `content` і `lines`: або синхронно оновлювати `lines` у `setContent` (якщо `lines` потрібні), або прибрати дубльований стан `lines` та `updateLine`, щоб унеможливити втрату документа при зверненні до `updateLine(0, ...)`.
- [x] У `getOffsetFromRowCol(text, cursor)` додати жорстке затискання індексів: `row` у межах `[0, lines.length - 1]`, `col` у межах `[0, lines[row].length]` (та невід'ємні значення для `getRowColFromOffset`).
- [x] Узгодити дефолт `getInitialLivePreview()` для SSR/тестів і браузера, щоб початковий стан не залежав непередбачувано від наявності `localStorage`.
- [x] Прибрати зайвий невикористовуваний модуль `src/lib/cursorSync.ts` (або перенести корисну математику, очистивши `console.log` і залежність від порожнього `lines`).

### 2.3. Виправлення `useReaderStore` (`src/store/readerStore.ts`) та побічних ефектів імпорту
- [x] **`applyOptimisticVoteToPosts` і `applyOptimisticVoteToComments`**:
  - Замість ігнорування повторного голосу дозволити оновлювати `percent` існуючого елемента у `active_votes` (зміна ваги голосу), а при `weight === 0` — видаляти голос поточного користувача (unvote).
- [x] **Обмеження квоти `localStorage` для `pinnedPosts`**:
  - Зберігати в `localStorage` компактний мета-індекс закріплених постів (`author`, `permlink`, `title`, `created`, короткий snippet) або перенести повні тіла постів в IndexedDB, щоб не перевищувати ліміт ~5 МБ `localStorage`.
- [x] **Ізоляція побічних ефектів рівня модуля**:
  - Винести виклик `hydrateFromDb()` із верхнього рівня `src/store/readerProfileStore.ts:361–363` в ініціалізаційний хук (`useAppBootstrap` / `useEffect`).
  - Винести зміну класів `document.documentElement.classList` із верхнього рівня `src/store/performanceStore.ts:25` у кореневий ефект теми/продуктивності.
- [x] У `src/hooks/useSteemAuth.ts:116–118` прибрати фіктивне відписування в cleanup від `'steem_keychain_ready'` та `'load'`, або коректно підписатися на них у тому ж `useEffect`.

### 2.4. Єдине володіння ключами `localStorage`
- [x] Закріпити за кожним спільним ключем **одного власника** (стор або спеціалізований сервіс збереження), прибравши дубльовані прямі виклики `localStorage.setItem` з компонентів і побічних хуків для:
  - `steem_editor_cursor` і `steem_editor_scroll` (зараз пишуть по 4 модулі: `EditorPane`, `useEditorScrollAndCaretSync`, `useWysiwygCursorBridge`, `useCodeEditorSync`, `useEditorModeManager`, `useEditorShortcutsAndAutosave`);
  - `steem_beautify` (зараз пишуть 4 файли -> закріпити в `useEditorStore`);
  - `steem_username` (3 файли -> закріпити в `useAuthSessionStore`);
  - `steem_hidden_replies`, `steem_theme_color`, `steem_wysiwyg_spacing`, `steem_editor_font_size`, `steem_editor_font`, `steem_toolbar_icon_size`, `steem_app_agent`, `steem_autosave_temp_visual_html`.

---

## Критерії приймання
1. Очищення `pendingSnapshot` при `undo(snapshot)` / `redo(snapshot)` підтверджене юніт-тестом у `src/__tests__/stores.test.ts`.
2. Регулярне редагування + `Ctrl/Cmd+Z` / `Ctrl/Cmd+Shift+Z` працює в обох режимах (`markdown` і `visual`) зі збереженням позиції курсора.
3. Оптимістичне переголосування (`50% -> 100%`) і зняття голосу (`0%`) коректно оновлюють UI.
4. Статичний пошук фіксує 1 відповідального власника запису для кожного спільного ключа `localStorage`.
