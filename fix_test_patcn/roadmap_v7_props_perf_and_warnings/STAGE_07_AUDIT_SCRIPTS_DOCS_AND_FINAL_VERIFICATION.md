# Етап 07 — Оновлення діагностичних скриптів, синхронізація планів та фінальна верифікація

## Мета
Актуалізувати застарілі діагностичні утиліти у `./fix_test_patcn/`, щоб майбутні повторні аудити працювали без падінь і хибних спрацьовувань, синхронізувати документацію планів та провести повну фінальну перевірку системи й бандлу.

## Охоплені файли та конкретні завдання

### 1. Оновлення 4 застарілих скриптів і 1 inline-симулятора у `./fix_test_patcn/`
Жоден існуючий файл у `./fix_test_patcn/` **не видаляється** (правило збереження історії `AGENTS.md`). Оновити скрипти під поточну архітектуру (`WorkspaceContext`, `CoreModalBridges`/`ContentModalBridges`/`UtilityModalBridges`, `src/store/`):
1. `fix_test_patcn/audit_deep_wiring.ts` — прибрати жорстку залежність від відсутнього `fix_test_patcn/App.tsx.pre_stage_a.bak` (зробити перевірку резервної копії опціональною через `fs.existsSync`) та перенаправити сканування на `EditorScreen.tsx`, `useWorkspaceServices.ts`, `src/components/modals/bridges/*`.
2. `fix_test_patcn/audit_remaining_checks.ts` — оновити шлях замість відсутнього `src/hooks/useAppWorkspaceSuite.ts` на `src/hooks/useWorkspaceServices.ts` і `src/components/screens/EditorScreen.tsx`.
3. `fix_test_patcn/audit_localization.ts` — адаптувати імпорт словників до актуального формату (окремі імпорти з `src/locales/uk`, `en`, `es`, `ko`, як у `deep_static_audit.ts`).
4. `fix_test_patcn/audit_editor_mechanics.ts` — оновити імпорт замість `getPlainTextOffset` на актуальні експорти `src/utils/editor/wysiwygOffsetMapper.ts`.
5. `fix_test_patcn/audit_verify_bugs.ts` — замінити застарілий inline-симулятор логіки `<=` на виклик або узгоджений тест актуального `useWysiwygListToggle.ts` (де вже реалізовано суворе `<`), щоб звіт не видавав хибнопозитивних попереджень.

### 2. Синхронізація плану `DOC_READER_ACTION_PLAN.md`
- Перевірити фактичну реалізацію модулів `src/components/docReader/*` (`useDocReader.ts`, `DocReaderTOC.tsx`, `DocReaderSourceDrawer.tsx`, `DocReaderSettingsMenu.tsx`, `DocReaderContent.tsx`, `DocReaderToolbar.tsx` тощо) і синхронізувати статуси в `fix_test_patcn/DOC_READER_ACTION_PLAN.md` (зараз `15/15` пунктів не відмічено, хоча функціонал уже працює).

### 3. Повна автоматизована верифікація після виконання Етапів 01–06
Послідовно виконати:
1. `npm run check` (`eslint . && vitest run && tsc && vite build`).
2. `npm run check:tauri` (підтвердити узгодженість `npm` і `crates.io` версій усіх Tauri-пакетів, включно з `plugin-os` і `plugin-shell`).
3. `npm audit --omit=dev` (підтвердити `0` вразливостей у production-залежностях).
4. `node fix_test_patcn/measure_bundle.mjs --table` (порівняти показники з базою `1 476.04 KB raw / 395.41 KB gzip / 333.29 KB brotli`).
5. `node fix_test_patcn/audit_props.mjs` (порівняти кількість `*Props` із `>= 20` пропсами проти бази `21` і розміри `EditorPaneProps`, `SidebarProps`, `SettingsModalProps`, `PublishModalProps`, `HeaderRightActionsProps`).
6. `node fix_test_patcn/audit_standards.mjs` (порівняти кількість `console.log`, `@ts-ignore`, файлів `> 400 LOC`, `!important`, `divSpanOnClick`, `rawPaletteClasses`).
7. Запустити оновлені скрипти: `audit_refactoring_integrity.ts`, `audit_deep_wiring.ts`, `audit_remaining_checks.ts`, `audit_localization.ts`, `deep_static_audit.ts`, `audit_verify_bugs.ts`.

### 4. Підсумковий звіт і ручна перевірка продуктивності/енергії
Оскільки середовище збірки не має реального мобільного Chromium GUI та профайлера батареї, у фінальному звіті (`fix_test_patcn/roadmap_v7_props_perf_and_warnings/FINAL_SUMMARY_REPORT.md`) зафіксувати:
- Порівняльну таблицю «До (аудит 2027-01-01) / Після (roadmap v7)» для всіх метрик.
- Рекомендований короткий чек-перелік для ручного тестування на реальному Android/Desktop пристрої:
  - React DevTools Profiler під час швидкого друку у `Visual` і `Markdown` (перевірити відсутність перерендерів `Sidebar`, `MobileBottomBar`, `HeaderRightActions`).
  - Відкриття/закриття `SettingsModal`, `PublishModal`, `KeysModal`, `HiddenWalletModal` у світлій/темній/AMOLED темах без зсуву `#main-header`.
  - Lighthouse (Mobile, Slow 4G, CPU 4x) для `LCP`, `TBT`, `CLS`, `INP`.
  - Нативна перевірка Tauri (файлові діалоги, `plugin-fs`, `plugin-os`, `plugin-shell`, очищення кешу) та сценарій офлайн-PWA.

## Критерії приймання
- Усі діагностичні скрипти у `./fix_test_patcn/` відпрацьовують без аварійних завершень (`exit code 0`).
- `npm run check`, `npm run check:tauri` та `npm audit --omit=dev` проходять чисто.
- У фінальному звіті зафіксовано реальні виміри «до / після» без вигаданих цифр та підтверджено збереження всіх необхідних Tauri-модулів.
