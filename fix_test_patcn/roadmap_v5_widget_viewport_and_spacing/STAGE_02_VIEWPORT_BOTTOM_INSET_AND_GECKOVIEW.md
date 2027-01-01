# Етап 2 — Детектор нижнього тулбара браузера (Chrome, Waterfox/GeckoView, PWA) та ручна калібровка

## Мета
Надійно визначати та враховувати реальну висоту нижнього адресного рядка мобільного браузера не лише у Chrome (де `visualViewport` зменшується коректно), а й у Waterfox / Firefox-подібних браузерах на GeckoView та інших нестандартних мобільних браузерах, які приховують або не оновлюють висоту нижнього тулбара через стандартні API.

## Чому виникає проблема у Waterfox / GeckoView
1. У `src/store/deviceStore.ts` (рядок 203) зараз використовується лише одна формула:
   `browserBottomInset = !isKeyboardOpen ? Math.max(0, currentInnerH - (visualH + offsetTop)) : 0`.
2. У **Google Chrome (Android)** при нижньому адресному рядку `window.innerHeight` та `visualViewport.height + offsetTop` розходяться на висоту панелі, тому `browserBottomInset` виходить точним.
3. У **Waterfox / Firefox Android (GeckoView)** можливі одразу кілька несумісних станів:
   - `window.innerHeight` і `visualViewport.height` обидва віддають повну висоту екрана без урахування нижнього тулбара (`browserBottomInset === 0`), хоча сам тулбар перекриває нижні ~56–64px сторінки;
   - `position: fixed; bottom: 0` прив'язується до великого layout viewport (`100lvh`), тоді як видима область відповідає `100dvh` або `100svh`;
   - `env(safe-area-inset-bottom)` на Android повертає `0px` (цей токен не описує власний тулбар браузера);
   - під час прокрутки динамічна панель може частково згортатися без генерації події `visualViewport.resize` на деяких збірках GeckoView.

## Задіяні файли
- `src/services/device/viewportProbeService.ts` (новий компактний сервіс геометричних проб)
- `src/store/deviceStore.ts`
- `src/hooks/useVisualViewport.ts`
- `src/components/screens/AppWorkspaceHost.tsx`
- `src/lib/viewportLayout.ts`
- `src/services/device/deviceService.ts` (розпізнавання PWA/standalone та GeckoView-сімейства)

## Детальний план реалізації (тришарова стратегія)
1. **Шар 1 — Багатоджерельна геометрична проба (`viewportProbeService.ts`)**:
   - Створити легкий DOM-пробник (один прихований вузол поза потоком з `pointer-events: none`), який без layout thrashing міряє:
     - `lvhPx` (елемент із `height: 100lvh`);
     - `dvhPx` (елемент із `height: 100dvh`);
     - `svhPx` (елемент із `height: 100svh`);
     - `fixedBottomY` (елемент `position: fixed; bottom: 0; height: 0` через `getBoundingClientRect().bottom`);
     - `vvBottomY = (vv?.height ?? innerH) + (vv?.offsetTop ?? 0)`.
   - Обчислювати `autoBrowserBottomInset` (коли `!isKeyboardOpen`):
     - `vvDelta = Math.max(0, innerH - vvBottomY)`;
     - `fixedVsDvh = Math.max(0, fixedBottomY - dvhPx)`;
     - `fixedVsVv = Math.max(0, fixedBottomY - vvBottomY)`;
     - `lvhVsDvh = Math.max(0, lvhPx - dvhPx)`;
     - `autoInset = Math.max(vvDelta, fixedVsDvh, fixedVsVv, lvhVsDvh)` із розумним обмеженням (наприклад, ігнорувати `< 2px` шум і `> 160px` аномалії, щоб не плутати з клавіатурою).
   - Якщо браузер не підтримує `dvh`/`lvh` (`CSS.supports('height: 100dvh') === false`), безпечно повертатися до `vvDelta`.
2. **Шар 2 — Виявлення «сліпих» браузерів без нижньої метрики + PWA-захист**:
   - Точно визначати `isStandalonePwa`: `window.matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true || isNativeApp`. У standalone PWA / нативних додатках **адресного рядка браузера немає**, тому жодного fallback-відступу додавати не можна.
   - Визначати `isGeckoMobileBrowser`: мобільний Android/touch-пристрій із двигуном Gecko (`Firefox|Fennec|Waterfox|Iceweasel|Mull|LibreWolf|Gecko/` без `like Gecko` / WebView Chromium).
   - Додати в `deviceStore` режим ручної/автоматичної калібровки нижнього відступу браузера (`browserBottomInsetMode`: `'auto' | 'manual'`, `manualBrowserBottomInsetPx`: число `0–120`, збереження в `localStorage` окремим ключем, щоб не зачіпати інші пристрої користувача при експорті налаштувань).
   - Поведінка за замовчуванням (`'auto'`):
     - Спочатку використовується реальна виміряна величина `autoBrowserBottomInset`.
     - **Важливо**: не накладати жорсткий великий фіксований відступ наосліп для всіх користувачів Waterfox, бо в частини користувачів адресний рядок розміщено зверху! Замість цього:
       - якщо `autoBrowserBottomInset > 0` — використовуємо точне значення;
       - якщо `isGeckoMobileBrowser && !isStandalonePwa && autoBrowserBottomInset === 0`, передбачити в `deviceStore` підтримку швидкого ручного зміщення (і прапорця «Адресний рядок браузера знизу» / компактного підказника в налаштуваннях, наприклад пресети `0px / 48px / 56px / 64px` або повзунок `0–120px`), яке застосовується глобально через `--browser-bottom-inset`.
3. **Шар 3 — Зменшення залежності від `position: fixed; bottom: 0` у контейнері редактора**:
   - У `AppWorkspaceHost.tsx` переконатися, що кореневий контейнер застосунку спирається на видиму висоту (`isKeyboardOpen && vvHeight ? vvHeight : 100dvh` із резервним `100svh` / `vvHeight` коли `fixedBottomY > dvhPx`), а нижня мобільна панель (`MobileBottomBar`) та закріплений `TamedWidget` отримують узгоджену CSS-змінну `--app-floating-widget-bottom`.
   - Додатково перевірити `EditorPane.tsx` у повноекранному режимі (`isEditorFullScreen`): він також має враховувати `--browser-bottom-inset` (включно з `manualBrowserBottomInsetPx`), а не лише `env(safe-area-inset-bottom)`.
4. **Оновлення на подіях життєвого циклу (`useVisualViewport.ts`)**:
   - Підписати перерахунок пробника на `resize`, `orientationchange`, `visibilitychange`, `pageshow`, `focusin`, `focusout` та тротлений `scroll` (`rAF`), але НЕ викликати зайві re-render React, якщо жодна числова метрика не змінилася (порівнювати старі й нові значення перед `set(...)` у `deviceStore`).
5. **Чиста діагностика без сміття в UI**:
   - Жодних технічних логів або індикаторів на екрані редактора; за потреби налаштування ручного зміщення житимуть лише всередині вкладки налаштувань редактора (описано в Етапі 4).

## Критерії готовності
- На Chrome (адресний рядок зверху і знизу) `browserBottomInset` продовжує працювати точно без зайвого зазору.
- На Waterfox / GeckoView із нижнім адресним рядком геометрична проба коректно фіксує різницю `lvh`/`dvh`/`fixed`, а якщо сам рушій браузера віддає `0px`, ручний відступ (`manualBrowserBottomInsetPx`) миттєво піднімає `MobileBottomBar`, `TamedWidget`, `MiniGalleryStrip` і нижній відступ тексту.
- У встановленій PWA (`standalone`) та нативних додатках додатковий браузерний відступ завжди дорівнює `0px` (якщо користувач явно не ввімкнув ручний режим).
- Відсутні зайві ререндери при скролі (guard на рівність метрик перед `set`).
