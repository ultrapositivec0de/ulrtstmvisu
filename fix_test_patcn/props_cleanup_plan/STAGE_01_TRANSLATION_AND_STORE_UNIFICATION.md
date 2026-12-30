# Етап 1: Локалізація (`useTranslation`) та уніфікація сторів

## Мета
1. Прибрати масове прокидання `t` та `lang` як пропсів (зараз `t:` трапляється у **~141 файлі**).
2. Усунути роздвоєння директорій сторів (`src/store/` vs `src/stores/`) та прибрати конфлікт двох різних `useReaderStore`.

## Вихідна точка (факти з коду)
- `src/stores/useEditorStore.ts` вже містить поля `currentLang: string`, `setCurrentLang`, `langMode: LanguagePreferenceMode`, `setLangMode`.
- У `src/` наразі немає жодного `createContext` / `useContext`, а локалізація тримається у `useState` всередині `src/App.tsx` (рядки 76–115) і спускається вниз через `useAppWorkspaceSuite` → усі екрани та модалки.
- Існують дві папки сторів:
  - `src/store/` (11 файлів): `accessibilityStore.ts`, `deviceStore.ts`, `imageFormatGuardStore.ts`, `imageOptimizerStore.ts`, `lightboxStore.ts`, `mediaPreferencesStore.ts`, `nodeHealthStore.ts`, `onboardingStore.ts`, `readerProfileStore.ts`, `readerStore.ts`, `themeStore.ts`.
  - `src/stores/` (8 файлів): `index.ts`, `useAppUIStore.ts`, `useEditorStore.ts`, `useEditorUiStore.ts`, `useHistoryStore.ts`, `useModalStore.ts`, `usePerformanceStore.ts`, `useReaderStore.ts`.
  - `src/store.ts` — реекспортує суміш обох папок.
- **Дубль `useReaderStore`**:
  - `src/store/readerStore.ts` — реальний активний стор (використовується у `ReaderFeedView`, `ReaderCurationPostCard`, `ReaderProfileView`, `ReaderTopHeader`, `ReaderFeedPostCard`, `CommentItem`, `ReaderMobileBottomBar`, `cacheManagerService`, `batchSettingsBackupService`, `useReaderOrchestration`).
  - `src/stores/useReaderStore.ts` — ніде напряму не імпортується, окрім реекспорту у `src/store.ts` (рядок 7) та `src/stores/index.ts` (рядок 4).

## Покрокові завдання

### 1.1. Створити єдиний хук `useTranslation()`
- Додати `src/hooks/useTranslation.ts` (або `src/locales/useTranslation.ts` з реекспортом у `src/locales/index.ts`).
- Реалізація:
  - Читати `lang` та `langMode` напряму з `useEditorStore` (`(s) => s.currentLang`, `(s) => s.langMode`) — без дублювання `useState` у `App.tsx`.
  - Додати action `changeLanguage(nextSelection: Language)` (використовує `saveLanguagePreference`, оновлює `currentLang`, `langMode`, `syncDocumentLanguage` та `localStorage`).
  - Повертати мемоізований `{ t, lang, langMode, setLang }`, де `t = useCallback((key: TranslationKey) => getTranslation(lang, key), [lang])`.
  - Окремо експортувати helper `getCurrentTranslation(key: TranslationKey)` для не-React сервісів (`useEditorStore.getState().currentLang`).
- Перенести слухач `window.addEventListener('languagechange', ...)` в єдиний хук ініціалізації (наприклад, `useLanguageSync()` викликається один раз в `App.tsx`).

### 1.2. Зберегти зворотну сумісність на час міграції
- На першому кроці **не ламати** існуючі сигнатури `*Props` масово в одному коміті: залишити `t?: ...` / `lang?: ...` або прибирати їх пакетами разом із етапами 3–6.
- У нових/відрефакторених компонентах брати `const { t } = useTranslation();` замість `props.t`.
- Заборонити нові inline-перевірки мови чи fallback-рядки (`t('key') || '...'`) — згідно з правилами `AGENTS.md`.

### 1.3. Уніфікувати `src/store/` та `src/stores/`
- Зафіксувати `src/store/` як єдину канонічну директорію (відповідає `AGENTS.md`: `src/store/<domain>Store.ts`).
- Перенести/реекспортувати:
  - `src/stores/useAppUIStore.ts` → `src/store/appUIStore.ts` (або залишити тимчасовий re-export файл у `src/stores/` до завершення Етапу 7).
  - `src/stores/useEditorStore.ts` → `src/store/editorStore.ts`
  - `src/stores/useEditorUiStore.ts` → `src/store/editorUiStore.ts`
  - `src/stores/useHistoryStore.ts` → `src/store/historyStore.ts`
  - `src/stores/useModalStore.ts` → `src/store/modalStore.ts`
  - `src/stores/usePerformanceStore.ts` → `src/store/performanceStore.ts`
- Перевірити дубль `src/stores/useReaderStore.ts`:
  - Порівняти інтерфейс `src/stores/useReaderStore.ts` (поля `selectedPost`, `activeTag`, `feedMode`, `searchQuery`, `searchTag`, `isDetailView`, `viewMode`, `showInbox`, `showQuickPanel`, `isReaderHeaderOpen`, `revealedImages`) з `src/store/readerStore.ts`.
  - Впевнитися через `grep`, що жоден активний файл не тягне `useReaderStore` із `src/store.ts` чи `src/stores/index.ts`.
  - Позначити `src/stores/useReaderStore.ts` як застарілий і прибрати дублювання (не видаляти потрібні поля — якщо якогось бракує, перенести в `src/store/readerStore.ts`).
- Оновити `src/store.ts` та створити `src/store/index.ts` як єдину точку реекспорту.

### 1.4. Оновити `src/locales/index.ts` та `App.tsx`
- Замінити локальний блок `[lang, setLangState]` у `App.tsx` на `useLanguageSync()` + `useTranslation()`.
- Прибрати передачу `t` у `AppWorkspaceHost` (рядки 97, 101: `headerProps.t as any`).

## Файли, що зачіпаються
- Нові: `src/hooks/useTranslation.ts`, `src/store/index.ts`
- Оновлювані: `src/App.tsx`, `src/store.ts`, `src/stores/index.ts`, `src/store/readerStore.ts`, `src/locales/index.ts`, `src/components/screens/AppWorkspaceHost.tsx`

## Ризики та крайні випадки
- **Циклічні імпорти**: `useTranslation` імпортує `useEditorStore`, а `useEditorStore` імпортує лише `resolveInitialLanguage` з `../locales/languageDetection` (не `../locales/index.ts`) — цикл не виникне, якщо не імпортувати `useTranslation` у `languageDetection.ts`.
- **Тип `Language` vs `string`**: `currentLang` у `useEditorStore` має тип `string`; у `useTranslation` привести до `Language` з безпечною валідацією по `AVAILABLE_LANGUAGES`.
- **Тести та автоперевірки в `fix_test_patcn/`**: залишити тонкі re-export обгортки в `src/stores/*` до завершення Етапу 7, щоб не зламати старі імпорти.

## Критерії готовності та перевірка
- `useTranslation()` використовується у нових/змінених компонентах без `as any`.
- Жоден компонент не покладається на застарілий `src/stores/useReaderStore.ts`.
- Всі 4 локалі (`uk`, `en`, `es`, `ko`) коректно перемикаються та синхронізуються з `<html lang>` і `localStorage`.
- `npm run lint` та `npm run build` проходять без помилок.
