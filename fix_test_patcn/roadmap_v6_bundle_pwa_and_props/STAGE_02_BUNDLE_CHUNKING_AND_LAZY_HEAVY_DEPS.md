# Етап 2: Розумний code splitting та лінивий імпорт важких модулів

## Мета
Суттєво зменшити стартовий payload (те, що йде через `modulepreload` у `dist/index.html`) і водночас прибрати зайве дрібнення крихітних модалок, яке створює додаткові мережеві запити.

## Чому окремо про `codeSplitting` і код
- Групування чанків у `vite.config.ts` (`codeSplitting.groups`) **не вимагає** перенесення файлів чи переписування логіки — це лише правила пакування.
- Винесення статичних імпортів (`APP_CHANGELOG`, `@blazeapps/dsteem`, повний `motion`) **потребує** точкових правок у відповідних `.ts/.tsx` файлах.

## Задачі
1. **Прибрати `APP_CHANGELOG` (39 KB) зі стартового бандлу**
   - Файл: `src/components/modals/AppModalsHost.tsx` (зараз статично імпортує `APP_CHANGELOG, getChangelogText` із `src/data/changelog.ts`).
   - Перевести завантаження `src/data/changelog.ts` на динамічний `import()` усередині `AboutModal.tsx` та `SettingsAboutTab.tsx` (із легким станом завантаження).
   - Переконатися, що `changelog.ts` не потрапляє ні в `index`, ні в `app-services`.
2. **Лінивий імпорт `@blazeapps/dsteem` (`vendor-steem`, 146.5 KB gzip)**
   - Файл: `src/services/securityService.ts` (зараз статичний `import * as dsteem from '@blazeapps/dsteem'` тягне бібліотеку на старт).
   - Перевірити всі інші статичні імпорти `@blazeapps/dsteem` (`activeVaultService.ts`, `accountKeygenService.ts`, тести).
   - Зробити асинхронний `loadDSteem()` із кешуванням промісу в `securityService.ts` (або окремому helper-файлі `src/services/steem/dsteemLoader.ts`).
   - Підвантажувати `dsteem` лише під час реальної криптооперації (розблокування/створення сейфа, підпис транзакції, публікація, завантаження фото, генерація ключів).
   - Перевірити, чи не залишається статичний імпорт `buffer` / `dsteem` у `src/main.tsx`, який міг би тягнути зайве (зберегти потрібні поліфіли для Steem лише де реально треба).
3. **Оптимізувати `motion/react` (`vendor-motion`, 101 KB gzip)**
   - В `src/components/screens/AppWorkspaceHost.tsx` обгорнути дерево у `<LazyMotion features={loadDomAnimation} strict>` (або асинхронний loader для `domAnimation`).
   - Поступово замінити `motion.*` на `m.*` у стартових компонентах (`Header`, `Sidebar`, `BaseModal`, `GlobalOverlaysHost`, `PwaFloatingBanner`).
   - Залишити `domMax` (потрібен для `Reorder` / drag у `TamedWidgetSettingsMenu.tsx`) виключно в окремому лінивому чанку.
4. **Переглянути правила `codeSplitting.groups` у `vite.config.ts`**
   - **Розбити catch-all `app-services` (547 KB raw / 140 KB gzip):** не пакувати сервіси другорядних фіч (бекапи, кеш-менеджер, нативний Linux-кеш, оптимізатор зображень, сервіси гаманця) у єдиний стартовий чанк. Дати Rolldown тримати їх поряд із лінивими модалками/вкладками, які їх викликають, а у спільне ядро залишити тільки те, що реально потрібне для старту редактора.
   - **Об’єднати крихітні модалки (2.7–9.6 KB raw)** у 1–2 логічні чанки, щоб зменшити кількість HTTP-запитів при відкритті:
     - `modals-editor-core` (офлайн-критичні для роботи з дописом): `DraftsModal`, `TemplatesModal`, `QueueModal`, `TagGroupsModal`, `TagPresetsModal`, `MentionsModal`, `SplitPostModal`, `TableImportModal`, `VideoEmbedModal`.
     - `modals-utility`: `QuickStyleMenu`, `AboutModal`, `PwaInstructionsModal`, `UnlockPinModal`.
   - Залишити важкі/рідкісні вікна окремими чанками: `HiddenWalletModal`, `ImageOptimizerModal`, `AudioPresetsModal`, `SettingsModal`, `PublishModal`, `KeysModal`, `Reader`.
5. **Розділити важкі підрозділи `Reader` (425 KB raw / 75 KB gzip)**
   - Перевірити та винести на лінивий імпорт усередині `Reader`: `ReaderCurationView`, `ReaderSettingsView`, `ReaderInboxDrawer`, модулі профілю.
6. **Опційне розділення локалей (якщо дасть помітний виграш після мініфікації)**
   - Оцінити розмір `locale-uk` / `en` / `es` / `ko` після Етапу 1. Якщо чанки лишаються важкими — відокремити рідкісні словникові групи (описи пакетів, чейнджлог, довідка налаштувань, прихований гаманець, кураторство) зі збереженням строгої синхронізації `uk`, `en`, `es`, `ko`.

## Критерії готовності
- [x] `APP_CHANGELOG` і `dsteem` більше не входять до стартових `modulepreload` чанків у `dist/index.html`.
- [x] Крихітні модалки згруповані без зайвих round-trip запитів.
- [x] `app-services` більше не містить модулів, не потрібних для первинного рендеру редактора.
- [x] `npm run lint`, `npm run test`, `npm run build` проходять без помилок; усі локалі (`uk`, `en`, `es`, `ko`) синхронізовані.
