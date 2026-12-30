# Етап 7: Прибирання хуків-пакувальників та фінальна перевірка

## Мета
Завершити очищення архітектури після міграції всіх доменів (Етапи 1–6): прибрати проміжні хуки-збирачі пропсів, зробити `App.tsx` і `AppWorkspaceHost.tsx` тонкими й читабельними, остаточно видалити дубль `src/stores/` (після міграції всіх імпортів) і зафіксувати метрики «до / після».

## Вихідна точка (що залишилось прибрати)
- `src/hooks/useAppWorkspaceSuite.ts` (432 LOC) — головний агрегатор пропсів.
- `src/hooks/workspace/buildWorkspaceViewProps.ts` (291 LOC) — збирач `headerProps`, `readerProps`, `editorProps`, `modalsHostProps`.
- `src/hooks/workspace/workspaceSuiteTypes.ts` (122 LOC).
- `src/hooks/useWorkspaceServices.ts` (397 LOC) — залишити лише ініціалізацію сервісів (без повернення пропс-бандлів).
- `src/hooks/useModalsProps.ts` (218 LOC), `src/hooks/useEditorPaneProps.ts` (326 LOC), `src/hooks/useSidebarProps.ts` (137 LOC).
- `src/components/screens/AppWorkspaceHost.tsx` (105 LOC) — зараз приймає 4 великі бандли пропсів.
- Застарілі перехідні реекспорти в `src/stores/*` (включно з `src/stores/useReaderStore.ts`).

## Покрокові завдання

### 7.1. Спростити `AppWorkspaceHost.tsx` та `App.tsx`
- `AppWorkspaceHost.tsx` має рендерити чисту розмітку без прокидання пакетів пропсів:
  - `<Header />`
  - `<ReaderScreen isVisible={activeView === 'reader'} />`
  - `<EditorScreen isVisible={activeView === 'editor'} />`
  - `<AppModalsHost />`
  - `<GlobalOverlaysHost />`
  - `<OnboardingTourOverlay />`
- Перенести глобальні ефекти ініціалізації (мова, тема, PWA, viewport, failover-тост `nodeHealthStore`) у компактний `useAppBootstrap()` (або залишити 30–60 зрозумілих рядків у `App.tsx`).
- Цільовий розмір `App.tsx`: **≤ 120–150 рядків** (замість 393 рядків з 18 нумерованими блоками прокидання стану).

### 7.2. Прибрати мертві хуки-збирачі та типи
- Через `grep` перевірити, що ніхто в `src/` більше не імпортує:
  - `useAppWorkspaceSuite`
  - `buildWorkspaceViewProps` / `buildWorkspaceHeaderProps` / `buildWorkspaceScreenBundles`
  - `useModalsProps` / `modalsPropsTypes`
  - `useEditorPaneProps`
  - `useSidebarProps`
- Видалити невикористовувані файли з `src/` (чисте дерево `src/` — вимога `AGENTS.md`).
- Залишити лише ті `src/hooks/workspace/*` модулі, які реально виконують ініціалізацію сервісів.

### 7.3. Остаточно завершити уніфікацію сторів
- Перевести останні імпорти з `src/stores/...` на `src/store/...`.
- Видалити дубль `src/stores/useReaderStore.ts` і тимчасові реекспорти `src/stores/` (або оновити `src/store.ts` як мінімальний alias, якщо він потрібен зовнішнім тестам у `fix_test_patcn/`).
- Перевірити через `grep -rnE 'stores/useReaderStore' src`, що результат порожній.

### 7.4. Автоматизований аудит пропсів («до / після»)
- Запустити діагностичний скрипт (зберегти у `./fix_test_patcn/`, **не в корені**!) і зафіксувати реальні цифри:
  - Було (baseline):
    - Всього `*Props`: **154**
    - ≥ 20 пропсів: **37**
    - ≥ 15 пропсів: **55**
    - ТОП-5: `AppModalsProps` (170), `EditorPaneProps` (123), `SidebarProps` (80), `SettingsModalProps` (69), `HeaderProps` (64)
    - Передача `t:` у файлах: **~141 файл**
  - Цільовий стан:
    - **0** інтерфейсів із ≥ 20 пропсами (дозволені обґрунтовані винятки лише для чистих презентаційних таблиць/форм, якщо є)
    - Топові контейнери (`AppModalsHost`, `Header`, `Sidebar`, `EditorScreen`, `ReaderScreen`, `SettingsModal`, `PublishModal`, `EditorPane`): **≤ 5–10 пропсів**
    - Локалізація `t`: через `useTranslation()`, без прокидання по дереву.

### 7.5. Регресійна перевірка та локалізація
- Виконати `npm run lint` та `npm run build` — нуль помилок TypeScript/ESLint/Vite.
- Пройти ключовий чекліст сценаріїв:
  - Редактор: Markdown ↔ Visual ↔ Reading, форматування, таблиці, вставка зображень із Sidebar/MiniGallery, автозбереження, Undo/Redo.
  - Публікація: PublishModal, чернетки, черга, шаблони, теги.
  - Читалка: стрічка, курація, пошук, профіль, коментарі, інбокс, голос/реблог.
  - Модалки та оверлеї: Settings (всі таби), Keys / HiddenVault, AudioPresets, ImageOptimizer, ImageFormatGuard, Lightbox, `TableSelectorPopup`, `SystemDialogModal`, `NotificationToast`.
  - Адаптивність та теми: мобільний екран 320–390px (без горизонтального overflow у Header та без зсуву `#main-header`), темна/AMOLED та світла теми, всі 4 локалі (`uk`, `en`, `es`, `ko`).

## Критерії готовності
- Всі чекбокси в `00_MASTER_PLAN.md` позначені `[x]`.
- `src/` не містить мертвих пакувальників пропсів, дублів сторів чи резервних копій файлів.
- `npm run lint` і `npm run build` проходять чисто.
- Усі старі діагностичні файли у `./fix_test_patcn/` збережені (нічого не видалялось).
