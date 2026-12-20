# Етап 5 — Презентаційний тур, автопереходи та індивідуальні пояснення гіда

**Пріоритет**: Середній  
**Ціль**: Зробити покроковий ознайомчий тур надійним на Desktop і Mobile (із реальними переходами між екранами/меню) та дати інтерактивному гіду конкретні пояснення для кожного інструменту.

## Задачі

### 5.1. Переходи, прокрутка та поведінка `OnboardingTourOverlay.tsx`
- [ ] У `src/components/onboarding/OnboardingTourOverlay.tsx` додати декларативну функцію підготовки кожного кроку (`prepareStep`):
  - `editor-modes`, `publish-preflight` → `setActiveView('editor')`;
  - `format-toolbar` → на мобільних відкривати `HeaderMobileFormatMenu` перед вимірюванням `getBoundingClientRect()`;
  - `drafts-media` → на мобільних відкривати сайдбар (`Sidebar`) або явно таргетити кнопку на `MobileBottomBar`;
  - `reader-profile` → коректно підсвічувати кнопку переходу в Reader / Профіль (або перемикати на `reader`, якщо крок про сам профіль);
  - `settings-themes` → явно вирішити, чи підсвічувати кнопку налаштувань (без закриття туру при переході).
- [ ] Додати `el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' })` перед вимірюванням позиції підсвітки.
- [ ] Замінити агресивний `onClick={skipTour}` на бекдропі (рядки 216, 221, 230, 235, 249): клік повз підсвітку не повинен мовчки ставити `hasSkippedTour: true` (закривати через кнопку `×` / «Пропустити» / `Escape`).
- [ ] Узгодити `z-index`: `InteractiveGuideOverlay` (`z-[1150]`) проти `OnboardingTourOverlay` (`z-[320]`).
- [ ] Прибрати невизначеність із дубльованими `data-tour` (`publish-preflight`, `drafts-media`, `settings-themes`, `format-toolbar`) — розрізняти desktop/mobile таргети або гарантовано обирати видимий в активному брейкпоінті елемент.
- [ ] Не ховати тур повністю при `activeModal` (рядок 177), якщо крок навмисно стосується відкритого модального вікна (або тимчасово ставити на паузу з можливістю повернутися).

### 5.2. Детальні пояснення в `onboardingGuideCatalog.ts`
- [ ] Додати відсутній опис для `data-tour="reader-profile"` (`src/components/header/Header.tsx:252`).
- [ ] Замінити один загальний fallback `t('guideItemFormatToolDesc')` для всіх `[data-tool]` кнопок на **мапу індивідуальних описів** (`bold`, `italic`, `strike`, `h1..h3`, `ul`, `ol`, `checklist`, `quote`, `code`, `link`, `image`, `table`, `video`, `hr`, `align`, `color`, `spoiler` тощо).
- [ ] Перевести розпізнавання кнопок із крихкого `actionLabel === t(...)` на стабільні атрибути `data-guide="<id>"` (зберегти поточний fallback як резерв).
- [ ] Синхронізувати всі нові ключі перекладу у `src/locales/{uk,en,es,ko}.ts`.

## Критерії приймання
- [ ] Усі 6 кроків туру знаходять видимий елемент і коректно позиціонують картку на Desktop (`1280×800`) і Mobile (`390×844`).
- [ ] Кнопки панелі форматування та `reader-profile` показують змістовні індивідуальні пояснення у 4 локалях.
- [ ] `npm run lint` та `npm run build` без помилок.
