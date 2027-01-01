# Етап 02 — Гігієна коду, `console.log`, невикористовувані змінні та захист залежностей Tauri

## Мета
Прибрати інформаційний шум у консолі та лінтері, усунути зайві підписки й імпорти, що тримають зайві посилання в пам’яті, а також документально зафіксувати обов’язкові пакети для нативної збірки **Tauri v2**, щоб вони гарантовано залишалися в проєкті.

## Охоплені файли та конкретні завдання

### 1. Очищення невикористовуваних змінних та імпортів у `src/`
Усунути всі попередження `@typescript-eslint/no-unused-vars` у робочому коді (видалення або свідоме префіксування `_`, лише якщо аргумент обов’язковий у сигнатурі інтерфейсу):
1. `src/components/common/AccountSelector.tsx:2` — прибрати невикористовуваний імпорт `Lock`.
2. `src/components/docReader/useDocReader.ts:169` — перевірити, чи `setScrollProgress` має викликатися при скролі (якщо прогрес читання потрібен для індикатора — підключити, якщо залишок — прибрати зайвий `useState`, що економить стан).
3. `src/components/editor/PreviewPane.tsx:37` — перевірити аргумент `lang` (якщо не потрібен у тілі — оновити контракт інтерфейсу або використати `_lang`).
4. `src/components/modals/AudioPresetsModal.tsx:95` — перейменувати `err` у `_err` або відобразити інформативне повідомлення користувачу при помилці імпорту JSON-пресету.
5. `src/components/modals/QueueModal.tsx:17` — прибрати невикористовуваний імпорт `cn`.
6. `src/components/modals/TemplatesModal.tsx:54` — перевірити, чи враховується `performanceMode` (вимкнення анімацій у модалці), інакше прибрати невикористовуваний аргумент.
7. `src/hooks/reader/useReaderOrchestration.ts:1` — прибрати невикористовуваний імпорт `React`.
8. `src/hooks/useDrafts.ts:14` — перевірити `saveFileNatively` (якщо експорт чернетки на десктопі працює без нього — прибрати із параметрів).
9. `src/hooks/useImportExport.ts:15, 16` — перевірити `t`, `setSystemDialog`, `setIsImporting` (якщо під час імпорту має показуватись індикатор завантаження або помилка — підключити, інакше прибрати).
10. `src/hooks/usePublishingManager.ts:1, 110` — прибрати невикористовувані `useState` та `saveDraftHook`.
11. `src/hooks/useReaderBlockchainActions.ts:43, 245, 406` — перевірити `mutedUsers` і два `hasKeychain` (переконатися, що перевірка Keychain не була випадково пропущена в логіці підпису чи повідомлень).
12. `src/hooks/useWorkspaceEditorState.ts:1` — прибрати невикористовуваний імпорт `useEffect`.
13. `src/hooks/useWorkspaceServices.ts:86, 97, 98` — перевірити, що `activeView`, `exportBackup`, `importBackup` не є зайвими деструктуризаціями (адже зайва деструктуризація інколи приховує зайві залежності або створює плутанину).
14. `src/services/audio/keyboardMap.ts:9` — прибрати або задіяти `JOYFUL_OCTAVE_STEPS`.

### 2. Скорочення 10 залишкових `console.log` у `src/`
Перевірити та замінити на `console.debug` під умовою `import.meta.env.DEV` (або прибрати) залишкові production-логи:
1. `src/hooks/usePwaAndNotifications.ts:243, 370` — логи реєстрації SW та результату інсталяції PWA.
2. `src/services/audio/SoundSynthEngine.ts:140` — лог пререндеру пресету звуку.
3. `src/services/nativeService.ts:13, 90, 110, 113, 183` — логи ініціалізації та автозбереження Neutralino.
4. `src/lib/steem.ts:243, 272` — логи підтвердження транзакції після тайм-ауту RPC (у критичних сценаріях замінити на структурований `console.warn` або залишити `DEV`-guard, щоб не втратити діагностику у розробці).

### 3. Перевірка залежностей та суворий захист пакетів для нативного Tauri
За результатами `static_deps_audit.mjs` зафіксовано 4 пакети без прямого JS-імпорту у `src/`. **Перед будь-якими змінами обов’язково дотримуватися правила збереження нативної сумісності:**
1. **`@tauri-apps/plugin-os` та `@tauri-apps/plugin-shell` — НЕ ВИДАЛЯТИ.** Обидва плагіни реально зареєстровані у `src-tauri/Cargo.toml:19-20` (`tauri-plugin-os = "2.4.0"`, `tauri-plugin-shell = "2.6.0"`) та ініціалізовані у `src-tauri/src/lib.rs:502-503` (`tauri_plugin_os::init()`, `tauri_plugin_shell::init()`). Вони потрібні для коректної роботи та збірки нативних застосунків Tauri (і синхронності з `scripts/check-tauri-versions.mjs`). Додатково перевірити `src-tauri/capabilities/*`, що права плагінів описані мінімально й коректно.
2. **`@tailwindcss/typography` — НЕ ВИДАЛЯТИ.** Пакет використовується не через JS-імпорт, а через CSS-класи `prose`, `prose-invert`, `prose-cyan`, `prose-neutral` у `src/components/reader/PostRenderer.tsx:97-102`, `src/components/editor/WysiwygCanvas.tsx:334` та `src/components/common/GlobalEditorStyles.tsx:124`.
3. **`long`** — перевірити через `npm ls long`, чи це обов’язкова транзитивна/peer-залежність `@blazeapps/dsteem` або протоколів серіалізації Steem. Якщо вона потрібна для збірки/рантайму `@blazeapps/dsteem` (включно з Neutralino/Tauri WebView), залишити й задокументувати причину у звіті виконання. Видаляти дозволено лише за підтвердженої відсутності будь-якого споживача у дереві залежностей і після прогону `npm run build` + `npm run test`.

### 4. Оцінка 5 невикористовуваних barrel-файлів (`index.ts`)
Перевірити 5 файлів зі звіту `static_deps_audit.mjs`:
- `src/components/audio/index.ts`
- `src/components/docReader/index.ts`
- `src/components/modals/index.ts`
- `src/services/audio/index.ts`
- `src/types/index.ts`
Для кожного визначити: або видалити невикористовуваний barrel-файл (за умови відсутності зовнішніх імпортів і посилань у тестах), або явно задокументувати як публічну точку входу домену (особливо `src/types/index.ts`). Barrel-файли не повинні створювати ризик підтягування зайвих модулів у стартовий чанк.

### 5. Невикористовувані змінні в тестових скриптах `./fix_test_patcn/`
Файли `fix_test_patcn/test_*.ts` та `analyze_codebase_props.ts` **не видаляти** (правило збереження історії в `AGENTS.md`). Попередження `unused-vars` у `eslint` всередині `./fix_test_patcn/` за потреби прибрати лише точковим перейменуванням змінних на `_...` або налаштуванням `eslint.config.js` (якщо це не приховає помилки у `src/`).

## Критерії приймання
- Кількість `@typescript-eslint/no-unused-vars` у `src/` дорівнює `0`.
- У `src/` відсутні неконтрольовані `console.log` у production-режимі.
- Усі нативні плагіни Tauri (`plugin-fs`, `plugin-dialog`, `plugin-os`, `plugin-shell`) та `@tailwindcss/typography` збережені, `npm run check:tauri` проходить без зауважень.
- `npm run lint`, `npm run test`, `npm run build` та `npm audit --omit=dev` проходять чисто.

## Перевірка
1. `npm run check:tauri`
2. `npm ls long`
3. `npm run lint`
4. `npm run test`
5. `npm run build`
6. `node fix_test_patcn/roadmap_v6_bundle_pwa_and_props/static_deps_audit.mjs`
