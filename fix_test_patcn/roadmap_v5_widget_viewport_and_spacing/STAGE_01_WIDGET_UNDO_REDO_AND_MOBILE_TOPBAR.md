# Етап 1 — Undo/Redo у віджеті, стан canUndo/canRedo та розвантаження мобільної верхньої панелі

## Мета
Перенести акцент доступу до історії змін (`Undo` / `Redo`) на мобільних пристроях у `TamedWidget` (де кнопки знаходяться прямо під великим пальцем над клавіатурою), синхронізувати їх візуальний стан зі стеком історії (`canUndo` / `canRedo`) та прибрати зайву тісноту у верхній панелі `EditorTopBar` на вузьких екранах.

## Поточний стан (знахідки аудиту)
1. У `src/components/editor/toolsMap.tsx` уже існують ключі `'Undo'` і `'Redo'`, а `EditorPane.tsx` прокидає `performUndo` і `performRedo` у `TamedWidget`.
2. У `src/store/uiOverlayStore.ts` ключі `'Undo'` і `'Redo'` відсутні у `DEFAULT_FLOAT_TOOLS` — користувачі не бачать їх за замовчуванням, якщо не додадуть вручну через меню налаштувань віджета.
3. У `src/components/editor/TamedWidget.tsx` (рядки ~174–210) кнопки рендеряться без підписки на `useHistoryStore((s) => s.canUndo)` / `useHistoryStore((s) => s.canRedo)`, тому не мають стану `disabled` і не затемнюються при порожньому стеку.
4. У `src/components/editor/EditorTopBar.tsx` (рядки 235–272) пара кнопок `Undo`/`Redo` показується безумовно на всіх ширинах екрана, що перевантажує верхній ряд на смартфонах.

## Задіяні файли
- `src/store/uiOverlayStore.ts`
- `src/components/editor/TamedWidget.tsx`
- `src/components/editor/EditorTopBar.tsx`
- `src/components/editor/toolsMap.tsx` (перевірка сигнатур і `aria-label`)

## Детальний план реалізації
1. **Стан активності у `TamedWidget.tsx`**:
   - Підписатися на `canUndo = useHistoryStore((s) => s.canUndo)` та `canRedo = useHistoryStore((s) => s.canRedo)`.
   - Для ключів `'Undo'` і `'Redo'` обчислювати `isDisabled = (key === 'Undo' && !canUndo) || (key === 'Redo' && !canRedo)`.
   - Передавати `disabled={isDisabled}` і `aria-disabled={isDisabled}` на кнопку; для неактивного стану застосовувати приглушене оформлення (`opacity-40 cursor-not-allowed`) виключно через семантичні змінні теми.
   - У `onClick` не викликати `handleWidgetAction` якщо кнопка неактивна.
2. **Доступність у наборі інструментів `uiOverlayStore.ts`**:
   - Додати `'Undo'` та `'Redo'` у початок `DEFAULT_FLOAT_TOOLS` для нових користувачів.
   - Для вже збереженого `steem_float_config` передбачити обережну одноразову міграцію (або окремий флаг `steem_float_undo_hint_v1`), щоб не ламати порядок інструментів користувачів, які вже свідомо видалили ці кнопки після міграції.
   - Альтернативний варіант для мобільного: якщо на мобільному (`isMobileLayout`) користувач ще не додав `Undo`/`Redo` у `enabledTools`, показувати компактну пару закріпленою зліва у віджеті або в самому списку `enabledTools` (остаточний вибір: єдина логіка через `enabledTools` + авто-міграція один раз, щоб користувач мав повний контроль у меню `⚙`).
3. **Розвантаження `EditorTopBar.tsx` на мобільних**:
   - На вузьких екранах (`< lg`) сховати блок `Undo`/`Redo` у верхній панелі (`hidden lg:flex`), коли віджет доступний (`widgetPos !== 'hidden'`), або показувати його на мобільному лише як запасний варіант, якщо користувач повністю приховав віджет (`widgetPos === 'hidden'`).
   - На десктопі (`lg:flex`) залишити швидку пару `Undo`/`Redo` у `EditorTopBar` для зручності при роботі мишею.
4. **Доступність та збереження фокусу**:
   - Зберегти `onMouseDown={(e) => e.preventDefault()}` і `onPointerDown={(e) => e.preventDefault()}` на кнопках у `TamedWidget`, щоб натискання `Undo`/`Redo` не закривало мобільну клавіатуру й не губило фокус у полі редактора.

## Критерії готовності
- На мобільному `Undo`/`Redo` доступні у `TamedWidget` за замовчуванням і коректно відображають стан `canUndo`/`canRedo`.
- Натискання `Undo`/`Redo` у віджеті не ховає клавіатуру й повертає текст із правильним станом курсора.
- Якщо віджет приховано (`widgetPos === 'hidden'`), `Undo`/`Redo` лишаються доступними у верхній панелі навіть на мобільному.
- Кастомний порядок інструментів користувача в `TamedWidget` не перезаписується повторно при кожному перезавантаженні.
