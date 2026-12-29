# Етап 2: Відкладене сканування кешу в `SettingsModal`

**Файли до зміни**:
- `src/components/modals/SettingsModal.tsx`
- `src/components/modals/settings/SettingsCacheSection.tsx`
- `src/services/cacheManagerService.ts` (опціональна оптимізація підрахунку розмірів без важкого `JSON.stringify`)
- `src/locales/uk.ts`, `src/locales/en.ts`, `src/locales/es.ts`, `src/locales/ko.ts` (якщо додається підпис «Натисніть для підрахунку» / «Сканувати кеш»)

---

## 1. Опис проблеми
1. **Автоматичний запуск `getCacheBreakdown()` під час відкриття Налаштувань** (`SettingsModal.tsx:140-142`):
   ```ts
   React.useEffect(() => {
     if (isOpen && settingsTab === 'general') {
       void refreshCacheStats();
     }
   }, [isOpen, settingsTab, refreshCacheStats]);
   ```
   - Це виконується кожного разу при відкритті вікна або поверненні на вкладку `general`, навіть якщо користувач просто хоче змінити тему чи мову.
2. **Важка робота в головному потоці (`cacheManagerService.ts:617-694`)**:
   - Читає **всі** записи IndexedDB (`getAllTagBuckets`, `getAllProfileCacheEntries`, `getImageCacheStats`).
   - Викликає **`JSON.stringify(buckets)`** та **`JSON.stringify(profileEntries)`** синхронно в головному потоці — на великому кеші це спричиняє фріз інтерфейсу прямо в момент кліку.
   - Обходить усі ключі `CacheStorage` з таймаутами до `3500ms` (а загальний `Promise.race` у `SettingsModal` чекає до `10000ms`).
3. **Повторне відображення `'...'`** у `SettingsCacheSection.tsx:37-87`, доки триває сканування, створює візуальне «підвисання».

---

## 2. План реалізації
1. **Скасування автосканування при відкритті `SettingsModal`**:
   - Прибрати автоматичний виклик `refreshCacheStats()` у `useEffect` на `isOpen && settingsTab === 'general'`.
   - Запускати `refreshCacheStats()` лише за явною дією користувача: кнопка «Оновити / Сканувати розмір кешу» або перше розгортання секції кешу (`SettingsCacheSection`).
   - За потреби показувати останній кешований результат із пам'яті (`module-level` або `ref`), щоб при повторному відкритті вкладки не було мерехтіння `'...'`.
2. **Асинхронне / неблокуюче обчислення розмірів у `cacheManagerService.ts`**:
   - Додати швидкий підрахунок розміру для `feedCache` / `profileCache` із `yield` між бакетами (`await Promise.resolve()` або порційний `setTimeout(0)`), щоб не блокувати рендер і кліки навіть під час активного сканування.
   - Прибрати надлишкову серіалізацію всього масиву одним викликом `JSON.stringify(buckets)`.
3. **Захист від race condition**:
   - Додати `scanIdRef` або `isMountedRef` у `SettingsModal.tsx`, щоб завершення старого сканування після закриття вікна не оновлювало розмонтований стан.

---

## 3. Критерії готовності
- Відкриття `SettingsModal` і перемикання на вкладку `general` більше не запускають `getCacheBreakdown()` автоматично.
- UI реагує миттєво навіть при великому обсязі кешованих постів/профілів/зображень.
- Ручне сканування кешу працює коректно, показує точну статистику та не блокує кліки.
