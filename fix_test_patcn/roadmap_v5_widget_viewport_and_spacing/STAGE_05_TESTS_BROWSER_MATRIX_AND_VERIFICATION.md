# Етап 5 — Автотести, матриця браузерів (Chrome/Waterfox/ПК/PWA) та фінальна верифікація

## Мета
Гарантувати, що всі зміни Етапів 1–4 працюють без регресій у реальній матриці екранів і браузерів, особливо на мобільних браузерах із нижнім адресним рядком (Chrome і Waterfox/GeckoView) та на десктопах різної висоти.

## Задіяні файли
- `src/__tests__/viewportAndWidgetLayout.test.ts` (новий тестовий файл)
- `src/__tests__/cursorAndTagParity.test.ts` (перевірка відсутності регресій)
- `src/__tests__/stores.test.ts` (перевірка `deviceStore`, `uiOverlayStore`)
- `src/locales/locales.test.ts` (якщо в Етапі 4 додавалися нові ключі локалізації)

## План автоматизованих тестів
1. **Тести геометричного детектора нижнього тулбара (`viewportProbeService`)**:
   - Сценарій Chrome Android (нижній рядок): `innerHeight = 800`, `visualViewport.height = 744`, `offsetTop = 0` → `autoBrowserBottomInset === 56`.
   - Сценарій Waterfox / GeckoView (розбіжність `fixed` vs `dvh`): `innerHeight = 800`, `visualViewport.height = 800`, `fixedBottomY = 800`, `dvhPx = 740` → `autoBrowserBottomInset === 60`.
   - Сценарій Waterfox / GeckoView (рушій ховає все, повертає `0`): `autoBrowserBottomInset === 0`, але при `manualBrowserBottomInsetPx = 56` та режимі `'manual'` (або активному fallback для не-PWA) підсумковий `browserBottomInset === 56`.
   - Сценарій PWA `standalone`: навіть на Gecko-агенті додатковий браузерний відступ дорівнює `0` у режимі `'auto'`.
   - Сценарій відкритої клавіатури: `isKeyboardOpen === true` → `browserBottomInset === 0`, використовується `keyboardOffset`.
2. **Тести відступів і `calculateCaretScrollTop`**:
   - Врахування `actualWidgetHeight` у `calculateEditorBottomReserved` на ПК і мобільному.
   - У режимі `'optimal'` курсор усередині видимого коридору `[24, visibleHeight - 24]` не змінює `scrollTop`.
   - У режимі `'optimal'` курсор під віджетом підтягується рівно до `visibleHeight - 24` (а не в центр `visibleHeight / 2`).
   - У режимі `'center'` повертається `caretY - visibleHeight / 2` (зворотна сумісність).
   - У режимі `'lower-third'` курсор позиціонується біля ~67% висоти видимої області.
3. **Тести `Undo`/`Redo` у `TamedWidget` та `uiOverlayStore`**:
   - `DEFAULT_FLOAT_TOOLS` містить `'Undo'` і `'Redo'`.
   - Міграція збереженого `steem_float_config` додає `'Undo'`/`'Redo'` одноразово і не повертає їх, якщо користувач потім вимкнув їх вручну.
   - Кнопки `'Undo'`/`'Redo'` у віджеті вимикаються (`disabled`) при `canUndo === false` / `canRedo === false`.

## Матриця ручної перевірки у браузерах
1. **Десктоп 1920×1080**: перевірити зазор над `TamedWidget` (~16–24px у кінці тексту), скролбар до самого низу, перемикання «Візуальний ↔ Код» без стрибка тексту в середину екрана.
2. **Ноутбук 1366×768 / вузьке вікно ~900px**: переконатися, що нижній проміжок не з'їдає чверть екрана, а фокус і миготливий курсор лишаються видимими.
3. **Android Google Chrome (адресний рядок знизу)**: перевірити згорнутий та розгорнутий стан адресного рядка, роботу `MobileBottomBar`, `TamedWidget`, `MiniGalleryStrip`, відкриття та закриття клавіатури.
4. **Android Waterfox / Firefox (адресний рядок знизу)**: перевірити, чи визначається нижня панель автоматично; якщо конкретна версія Waterfox ховає висоту панелі — перевірити роботу ручного відступу (`48 / 56 / 64px` або повзунка) і переконатися, що ні віджет, ні нижні кнопки не перекриваються адресним рядком.
5. **Android Waterfox / Chrome (адресний рядок зверху) та встановлена PWA (`standalone`)**: переконатися, що немає зайвої порожньої смуги внизу.
6. **Орієнтація portrait ↔ landscape та fullscreen-режим редактора**: переконатися, що віджет і курсор залишаються у видимій зоні.

## Фінальна верифікація
- Запустити `npm test` — усі тести мають пройти без збоїв.
- Запустити `compile_applet` і `lint_applet` разом — `0` помилок лінтера, успішна production-збірка.
- Лише після проходження всіх перевірок оновити чекбокси виконаних етапів у `00_MASTER_ROADMAP_CHECKLIST.md`.
