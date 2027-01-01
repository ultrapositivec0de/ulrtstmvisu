# Етап 3 — Єдиний відступ між полем введення і віджетом (усунення подвійного pb + mb)

## Мета
Прибрати надмірний порожній проміжок між нижнім рядком тексту та `TamedWidget` (на ПК зараз до ~144px без урахування віджета, на мобільному без клавіатури — до ~264px), синхронізувати реальну висоту віджета з CSS та JS-розрахунками й забезпечити, щоб скролбар полотна редактора проходив до самого низу панелі.

## Поточний стан (знахідки аудиту)
1. У `src/components/editor/editorPaneTypes.ts` (рядки 89–109) накладаються одночасно `padding-bottom` і зовнішній `margin-bottom`:
   - ПК (`widgetPos === 'bottom'`): `lg:pb-28` (`112px`) + `lg:mb-8` (`32px`) = **`144px`** пустоти;
   - мобільний без клавіатури: `pb-44` (`176px`) + `mb-[5.5rem]` (`88px`) = **`264px`** пустоти;
   - зовнішній `mb-*` відриває край `<textarea>` / `.wysiwyg-editor` від низу контейнера, через що скролбар обривається у повітрі.
2. У `src/lib/viewportLayout.ts` (рядок 37) `calculateEditorBottomReserved` для ПК рахує `dynamicWidgetHeight + 76` (`~118px`), що не збігається ні з `144px` у CSS, ні з реальною висотою віджета (`widgetEl.offsetHeight`).
3. У `src/components/editor/PreviewPane.tsx` (рядок 147) використовується захардкоджене `5rem` (`80px`), не пов'язане з реальною висотою віджета.

## Задіяні файли
- `src/components/editor/TamedWidget.tsx`
- `src/components/editor/editorPaneTypes.ts`
- `src/components/editor/EditorPane.tsx`
- `src/components/editor/WysiwygCanvas.tsx`
- `src/components/editor/PreviewPane.tsx`
- `src/components/editor/MiniGalleryStrip.tsx`
- `src/lib/viewportLayout.ts`
- `src/styles/tokens.css` (глобальні CSS-змінні за правилами `AGENTS.md`)

## Детальний план реалізації
1. **Вимірювання фактичної висоти віджета (`ResizeObserver`)**:
   - У `TamedWidget.tsx` (або у маленькому хуку `useWidgetMeasuredHeight`) спостерігати за `widgetRef.current` через `ResizeObserver` і записувати реальну висоту в CSS-змінну `--widget-actual-height` (наприклад, `48px` або фактичний `offsetHeight`) на `document.documentElement` (і в `deviceStore` за потреби, або через чисту CSS-змінну + читання в `viewportLayout.ts`).
   - Коли віджет прихований (`widgetPos === 'hidden'` або `!isWidgetVisible`), встановлювати `--widget-actual-height: 0px`.
2. **Єдина формула нижнього зазору `--editor-bottom-clearance`**:
   - У `tokens.css` визначити базовий токен комфортного зазору над віджетом `--editor-widget-gap: 1rem;` (`16px`).
   - У `deviceStore` / CSS обчислювати єдину змінну `--editor-bottom-clearance`:
     - якщо віджет закріплений знизу на **ПК** (звичайний режим): `calc(var(--widget-actual-height, 3rem) + 1rem + var(--editor-widget-gap, 1rem))` (де `1rem` — `bottom-4` віджета; для десктопу при типовому розмірі іконок це ~`76–88px` замість `144px`!);
     - якщо віджет закріплений знизу на **ПК у fullscreen**: `calc(2rem + var(--widget-actual-height, 3rem) + 0.75rem + var(--editor-widget-gap, 1rem))`;
     - якщо віджет закріплений знизу на **мобільному** (без клавіатури): `calc(var(--app-floating-widget-bottom, 0px) + var(--widget-actual-height, 3rem) + var(--editor-widget-gap, 1rem))` — автоматично включає і `MobileBottomBar`, і `safe-area-inset-bottom`, і `browserBottomInset` (включно з Waterfox / ручною калібровкою з Етапу 2!);
     - при відкритій клавіатурі: `calc(var(--widget-actual-height, 3rem) + var(--editor-widget-gap, 1rem))` (оскільки сам контейнер редактора вже зменшено до `vvHeight`, а віджет стоїть прямо над клавіатурою!);
     - якщо віджет `floating`: `calc(var(--active-footer-height, 0px) + var(--browser-bottom-inset, 0px) + 1.5rem)`;
     - якщо віджет `hidden`: `calc(var(--active-footer-height, 0px) + var(--browser-bottom-inset, 0px) + 1rem)`.
3. **Усунення подвійного `pb-* + mb-*`**:
   - Прибрати зовнішні `mb-[5.5rem]` / `mb-8` / `mb-6` у `getEditorBottomSpacingClass` (`editorPaneTypes.ts`), залишивши `mb-0`.
   - Застосовувати `padding-bottom: var(--editor-bottom-clearance)` безпосередньо до поля введення (`CodeEditor`) і полотна (`WysiwygCanvas`).
   - У `PreviewPane.tsx` замінити захардкоджене `5rem` на ту саму семантичну формулу `--editor-bottom-clearance` (або `--app-floating-widget-bottom` + `--editor-widget-gap`), щоб прев'ю мало симетричний комфортний нижній край.
4. **Синхронізація `calculateEditorBottomReserved` у `viewportLayout.ts`**:
   - Оновити `calculateEditorBottomReserved`, щоб приймати опціональний `actualWidgetHeight` та `widgetGapPx` (або читати значення з переданих опцій) і повертати число, яке **точно збігається** з `--editor-bottom-clearance`.
   - Перевірити `getMiniGalleryBottomStyle`, щоб стрічка `MiniGalleryStrip` так само спиралася на `--widget-actual-height` і `--browser-bottom-inset` (не перекривала віджет на Waterfox і не висіла зависоко на ПК).

## Критерії готовності
- На ПК між останнім рядком тексту (при прокрутці до кінця) і верхнім краєм `TamedWidget` залишається акуратний зазор ~`16–24px`, а не ~`144px`.
- Скролбар поля введення йде до самого низу панелі без «обриву в повітрі».
- На мобільному без клавіатури та з клавіатурою текст не заходить під `TamedWidget` і не залишає надмірної порожнечі.
- Зміна розміру іконок тулбара (`toolbarIconSize`: `12px–32px`) автоматично оновлює нижній відступ через `ResizeObserver`.
