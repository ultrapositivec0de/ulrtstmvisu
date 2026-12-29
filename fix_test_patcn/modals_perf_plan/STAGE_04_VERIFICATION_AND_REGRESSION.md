# Етап 4: Перевірка, регресійний тест і збірка

**Файли до створення/перевірки**:
- `fix_test_patcn/test_modals_perf_and_responsiveness.ts`
- Перевірка платформи: `lint_applet` та `compile_applet`
- Оновлення чекліста у `./fix_test_patcn/modals_perf_plan/00_MASTER_MODALS_PERF_PLAN.md`

---

## 1. Обсяг автоматизованої перевірки
1. **Структура `AppModals.tsx` та `AppModalsHost.tsx`**:
   - Відсутня глобальна обгортка `<React.Suspense fallback={null}>` над `<AnimatePresence>`.
   - Ключові часті модалки (`SettingsModal`, `KeysModal`, `QuickStyleMenu`) мають миттєвий шлях відкриття (статичний імпорт або preload).
   - `AppModals` обгорнутий у `React.memo`.
2. **Поведінка `SettingsModal.tsx` та `cacheManagerService.ts`**:
   - `getCacheBreakdown()` **не** викликається автоматично в `useEffect` при відкритті `SettingsModal`.
   - Присутній захист від race condition / розмонтованого стану під час ручного сканування кешу.
3. **Поведінка `BaseModal.tsx`**:
   - Збережено підтримку глобальних CSS-токенів (`--modal-bg`, `--modal-border`, `--modal-shadow`).
   - Перевірено, що `backdrop` має безпечну поведінку кліків при закритті.
   - `MotionConfig reducedMotion` у `AppWorkspaceHost.tsx` збережено без регресій.
4. **Цілісність локалізації та платформи**:
   - Якщо додавалися нові ключі (наприклад, для індикатора завантаження або ручного сканування кешу) — 100% паритет у `uk`, `en`, `es`, `ko`.
   - `lint_applet` — нуль помилок.
   - `compile_applet` — успішна компіляція.

---

## 2. Критерії готовності
- Скрипт `test_modals_perf_and_responsiveness.ts` завершується з `0 failed`.
- `lint_applet` і `compile_applet` проходять без помилок.
- Позначено всі пункти в `00_MASTER_MODALS_PERF_PLAN.md`.
