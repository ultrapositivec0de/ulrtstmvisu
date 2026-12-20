# Етап 6 — Синхронізація документації та точкова гігієна коду

**Пріоритет**: Низький  
**Обмеження**: Не чіпати файли, воркфлоу та гілки коду Neutralino. Не видаляти історичні файли у `fix_test_patcn/`.

## Задачі

### 6.1. Синхронізація планів
- [ ] Звірити `fix_test_patcn/DOC_READER_ACTION_PLAN.md` (15/15 чекбоксів `[ ]`) з фактичним кодом у `src/components/docReader/*` і проставити виконані `[x]`.

### 6.2. Точкові порушення правил `AGENTS.md` / середовища
- [ ] Замінити `window.confirm` у `src/components/reader/feed/ReaderFeedPostCard.tsx:214` на штатний діалог застосунку (`confirmDialog` / `SystemDialogModal`).
- [ ] Замінити сирі Tailwind палітрові класи (`bg-slate-*`, `text-slate-*`, `bg-white`) на семантичні CSS-змінні у:
  - `src/components/docReader/DocReaderSettingsMenu.tsx` (11)
  - `src/components/common/ImageLightboxModal.tsx` (10)
  - `src/components/docReader/DocReaderSourceDrawer.tsx` (9)
  - `src/components/docReader/DocReaderTOC.tsx` (7)
  - `src/components/docReader/DocReaderToolbar.tsx` (7)
- [ ] Прибрати зайві `console.log`/`console.debug` із продакшн-потоків у `src/` (30 збігів — залишити лише потрібні `warn`/`error` або прибрати).

### 6.3. Опціональна структурна уніфікація (окремими комітами)
- [ ] Зафіксувати єдину конвенцію між `src/store/` (11) та `src/stores/` (8) — без масового перейменування, якщо не узгоджено окремо.
- [ ] Декомпозувати найбільші сервіси/компоненти, що перевищують 600–800 LOC і активно змінювались у Етапах 1–5 (`AppModals.tsx` 934, `cacheManagerService.ts` 829, `imageCacheDb.ts` 823, `useReaderFeedData.ts` 801).

## Критерії приймання
- [ ] 0 викликів `window.alert`/`window.confirm` у `src/`.
- [ ] 0 сирих Tailwind палітрових класів у перелічених 5 файлах.
- [ ] `npm run lint` та `npm run build` без помилок.
