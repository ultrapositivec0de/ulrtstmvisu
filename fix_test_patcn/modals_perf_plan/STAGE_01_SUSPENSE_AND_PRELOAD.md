# Етап 1: Виправлення `Suspense` / `AnimatePresence` та preload частих модалок

**Файли до зміни**:
- `src/components/modals/AppModals.tsx`
- `src/components/modals/AppModalsHost.tsx`
- `src/components/header/HeaderRightActions.tsx` (опціональний preload при `onPointerEnter` / `onFocus`)
- `src/locales/uk.ts`, `src/locales/en.ts`, `src/locales/es.ts`, `src/locales/ko.ts` (якщо додається підпис для легкого індикатора завантаження)

---

## 1. Опис проблеми
1. **Спільна обгортка `<React.Suspense fallback={null}>` над `<AnimatePresence>`** (`AppModals.tsx:431-432`):
   - Усі 17 модальних вікон (`UnlockPinModal`, `KeysModal`, `PublishModal`, `SettingsModal`, `HiddenWalletModal` тощо) оголошені через `React.lazy()`.
   - Коли користувач уперше клікає на кнопку відкриття модалки, чанк ще завантажується; `Suspense` перехоплює рендер **поверх** `AnimatePresence` і повертає `null`.
   - Візуально це виглядає як «мертвий» клік або затримка на кілька секунд без жодного відгуку.
2. **Відсутність попереднього завантаження (preload) для частих вікон**:
   - `SettingsModal`, `KeysModal`, `QuickStyleMenu`, `PublishModal` і `HiddenWalletModal` викликаються найчастіше, але їхні модулі не підвантажуються ані у фоні (`requestIdleCallback`), ані при наведенні.
3. **Аналогічний `fallback={null}` у `AppModalsHost.tsx`** (`LazyAudioPresetsModal`, `LazyImageOptimizerModal` — рядки 197, 238).

---

## 2. План реалізації
1. **Ізолювати `<React.Suspense>` від `<AnimatePresence>`**:
   - Перенести `Suspense` всередину умовних блоків кожної lazy-модалки (або створити невеликий локальний хелпер `ModalSuspenseBoundary`), щоб призупинення одного вікна ніколи не перехоплювало життєвий цикл `AnimatePresence` інших модалок та `pwa-floating-banner`.
2. **Прямий імпорт або фоновий preload для ключових модалок**:
   - Додати експортовані loader-функції (`loadSettingsModal`, `loadKeysModal`, `loadQuickStyleMenu`, `loadPublishModal`, `loadHiddenWalletModal`) у `AppModals.tsx` або окремий `modalLoaders.ts`.
   - Перевести `SettingsModal` та `QuickStyleMenu` на статичний імпорт **або** запускати `preload` через `requestIdleCallback` (з fallback `setTimeout(..., 1500)`) після первинного рендеру застосунку.
   - Додати легкий `onPointerEnter` / `onFocus` preload на основні кнопки відкриття в хедері (`settings`, `keys`).
3. **Мінімальний індикатор очікування замість порожнього `fallback={null}`**:
   - Для решти рідкісних lazy-модалок показувати легкий компактний спінер у центрі viewport (на базі глобальних CSS-токенів `--modal-bg`, `--modal-border`, `--accent`), що автоматично прибирає відчуття «непрацюючого кліку».

---

## 3. Критерії готовності
- `<AnimatePresence>` більше не обгорнутий глобальним `<React.Suspense fallback={null}>`.
- `SettingsModal`, `KeysModal`, `QuickStyleMenu` відкриваються миттєво без паузи на завантаження чанка.
- Рідкісні lazy-модалки мають акуратний індикатор завантаження замість порожнього екрану.
- Поведінка закриття/відкриття та перемикання між модалками стабільна при швидких послідовних кліках.
