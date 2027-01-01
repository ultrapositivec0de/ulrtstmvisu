# Етап 6: Модульність, семантичні токени та фінальний аудит

## Мета
Довести архітектурну охайність кодової бази до відповідності внутрішнім стандартам (`AGENTS.md`) та сучасним індустріальним практикам: прибрати мертвий код, замінити фіксовані кольори Tailwind на семантичні змінні, зменшити кількість `!important`, декомпозувати найбільші модулі та провести контрольний повторний аудит «до / після».

## Вихідна точка (підтверджені факти)
- Невикористаний компонент: `src/components/LineComponent.tsx` (14 кириличних фрагментів, 0 імпортів у `src/`).
- **94** raw-класи палітри Tailwind (`bg-slate-*`, `text-slate-*`, `border-slate-*` тощо) сконцентровані в 5 файлах:
  - `src/components/common/ImageLightboxModal.tsx` (29)
  - `src/components/docReader/DocReaderSettingsMenu.tsx` (19)
  - `src/components/docReader/DocReaderSourceDrawer.tsx` (17)
  - `src/components/docReader/DocReaderToolbar.tsx` (16)
  - `src/components/docReader/DocReaderTOC.tsx` (13)
- **150** оголошень `!important` у CSS та **113** `style={{}}` у JSX.
- **36** файлів перевищують рекомендований поріг `400 LOC`, зокрема топ-8:
  - `src/services/cacheManagerService.ts` (978)
  - `src/hooks/reader/useReaderFeedData.ts` (868)
  - `src/services/imageCacheDb.ts` (835)
  - `src/services/steem/activeWalletService.ts` (673)
  - `src/services/security/activeVaultService.ts` (661)
  - `src/components/wallet/ops/WalletTransfersAndSpTab.tsx` (655)
  - `src/hooks/useEditorModeManager.ts` (651)
  - `src/components/header/HeaderRightActions.tsx` (591)

## Покрокові завдання

### 6.1. Очищення від ніде не використовуваного абе не актувального коду коду
- Повторно перевірити через `grep`, що `src/components/LineComponent.tsx` не має жодних імпортів і видалити його.
- Перевірити через `audit_standards.mjs`, що показник `hardcodedCyrillicInTsx` знизився до `0`.
- Перевірити відсутність залишкових файлів `.bak` / дублікатів у `src/` (не видаляючи нічого всередині `./fix_test_patcn/`).

### 6.2. Міграція raw-кольорів Tailwind на семантичні CSS-токени
- Перевести 5 файлів (`ImageLightboxModal.tsx`, `DocReaderSettingsMenu.tsx`, `DocReaderSourceDrawer.tsx`, `DocReaderTOC.tsx`, `DocReaderToolbar.tsx`) на семантичні класи та CSS-змінні (`--bg-main`, `--bg-card`, `--bg-sidebar`, `--text-main`, `--text-muted`, `--border-color`, `--modal-bg`, `--modal-border`, `--accent`).
- Перевірити коректний вигляд у світлій, темній, AMOLED та neon темах (без білих блоків на темному фоні).
- Досягти `rawPaletteClasses: 0` у `audit_standards.mjs`.

### 6.3. Ревізія `!important` у CSS та зайвих inline-стилів
- Пройти CSS-файли в `src/` / `src/styles/` і прибрати `!important`, замінивши на чисту каскадну структуру / CSS-шари (`@layer`) або змінні тем.
- Переконатися, що візуальний вигляд та специфічність у темах і мобільній верстці не порушені.

### 6.4. Пріоритетна декомпозиція найбільших модулів (до ~350–400 LOC)
- Виділити незалежні підмодулі (без зміни зовнішніх контрактів і циклічних імпортів) у найбільших файлах, починаючи з UI та кеш-сервісів:
  - `HeaderRightActions.tsx` (591) → підкомпоненти меню мови, теми та дій документа.
  - `WalletTransfersAndSpTab.tsx` (655) → окремі форми переказу та Power Up/Down.
  - `cacheManagerService.ts` (978) та `imageCacheDb.ts` (835) → окремі хелпери квот/очищення та операцій читання/запису.
  - `useReaderFeedData.ts` (868) → підхуки кешування/пагінації та завантаження тегів.
- Критичні крипто-модулі (`activeVaultService.ts`, `activeWalletService.ts`) дробити лише за умови зелених unit-тестів із Етапу 4!

### 6.5. Контрольний аудит «до / після» та закриття плану
- Запустити `node fix_test_patcn/audit_standards.mjs` і зафіксувати фінальні метрики порівняно з базовим звітом:
  - Безпека: `0` сирих HTML-ін'єкцій, `0` відкритих маршрутів, активна CSP у Tauri, `0` вразливостей у пакетах.
  - Доступність: працюючий pinch-to-zoom, `role="dialog"` + focus trap у `BaseModal`, `:focus-visible`, зменшений `divSpanOnClick`.
  - Якість: зелені `npm run lint`, `npm run test`, `npm run build` та CI.
  - Чистота: `0` `LineComponent` / `window.confirm`, `0` raw-палітр Tailwind, менше `!important` і менша кількість файлів > 400 LOC.
- Перевірити збереження всіх файлів у `./fix_test_patcn/`.
- Позначити `[x]` на всіх 6 етапах у `00_MASTER_PLAN.md`.

## Критерії готовності
- Усі чекбокси в `00_MASTER_PLAN.md` позначено `[x]`.
- `npm run check` (`lint` + `test` + `build`) проходить без помилок.
- Повторний аудит `audit_standards.mjs` підтверджує виміряне покращення за всіма ключовими метриками.
- Жоден діагностичний файл у `./fix_test_patcn/` не видалено.
