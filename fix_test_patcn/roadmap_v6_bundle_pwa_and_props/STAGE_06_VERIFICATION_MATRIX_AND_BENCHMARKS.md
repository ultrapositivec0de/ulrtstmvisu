# Етап 6: Верифікація, офлайн-матриця тестів та заміри продуктивності

## Мета
Підтвердити вимірюваними цифрами покращення розміру чанків, швидкості відкриття модалок, надійності офлайн-PWA та відсутність регресій на всіх платформах (Web / PWA / Neutralino / Tauri).

## Задачі
1. **Автоматичні перевірки проєкту**
   - `npm run lint` — 0 помилок.
   - `npm run test` — усі unit/інтеграційні тести зелені.
   - `npm run build` — чиста мініфікована збірка.
   - Перевірити синхронізацію ключів локалізації (`uk`, `en`, `es`, `ko`).
2. **Порівняння бандлу «до / після»**
   - Запустити `./fix_test_patcn/measure_bundle.mjs` і зафіксувати фінальну таблицю:
     - Сумарний `modulepreload` payload у `dist/index.html` (raw / gzip / brotli).
     - Окремі розміри `index`, `vendor-steem`, `vendor-react`, `vendor-motion`, `app-services`, `app-chrome`, `modals-editor-core`, `modals-utility`, `Reader`, `HiddenWalletModal`, `index.css`.
     - Переконатися, що `dsteem` та `APP_CHANGELOG` відсутні у стартовому `modulepreload`.
3. **Аудит Web Vitals / Lighthouse**
   - Прогнати Lighthouse (Mobile, Slow 4G, CPU 4x slowdown) на `npm run preview`.
   - Зафіксувати `LCP`, `TBT`, `CLS`, `INP` та переконатися, що PWA-чекліст зелений.
4. **Офлайн-матриця перевірки PWA (обов’язковий ручний/автоматизований сценарій)**
   - [ ] Встановити PWA в чистому профілі браузера (Chromium / Android Chrome / desktop PWA).
   - [ ] **НЕ** відкриваючи попередньо жодної модалки, перевірити `Cache Storage` у DevTools — усі обов’язкові чанки редактора + `editorWorker` + активна локаль + `vendor-fflate` + `modals-editor-core` + `SettingsModal` уже в кеші.
   - [ ] Увімкнути Offline / Airplane Mode та перезавантажити застосунок.
   - [ ] Створити й відредагувати допис (Markdown ↔ WYSIWYG, форматування, таблиці).
   - [ ] Відкрити `DraftsModal`, зберегти чернетку, перезавантажити сторінку офлайн і відкрити її знову.
   - [ ] Відкрити `TemplatesModal`, `TagGroupsModal`, `TagPresetsModal`, `MentionsModal`, `SplitPostModal`, `TableImportModal`, `VideoEmbedModal`, `QuickStyleMenu`.
   - [ ] Перевірити експорт та імпорт (Markdown / JSON / ZIP через `fflate`) без інтернету.
   - [ ] Запланувати допис у `QueueModal` без інтернету (перевірити відсутність зависання чи крашу без мережі).
   - [ ] Повернути інтернет і перевірити коректне оновлення SW (`waiting` → повідомлення → безпечне оновлення без втрати чернетки).
5. **Кросплатформна перевірка десктопних збірок**
   - Перевірити, що `scripts/build-neu.js` коректно прибирає `sw.js`, `manifest.json`, `precache-manifest.json` і пакує архів.
   - Переконатися, що Tauri-гілки динамічних імпортів не зачеплені (і `check:tauri` проходить).
6. **Тест `saveData` та збійного чанка**
   - Перевірити поведінку з `vite:preloadError` (симуляція видаленого/404 чанка онлайн vs відсутність мережі офлайн).
   - Перевірити, що з `saveData = true` фоновий прелоад не витрачає трафік.

## Критерії готовності
- [x] Усі автоматичні перевірки (`npm run check`) успішні.
- [ ] Офлайн-матриця PWA повністю пройдена без жодного «завислого» спінера чи помилки завантаження чанка. _(автоматизований аудит прекешу, маніфесту, версій, `saveData` і `vite:preloadError` пройдено; ручний прогін у реальному Chromium / Airplane Mode та Lighthouse винесено в `STAGE_06_REPORT.md`)_
- [x] Зафіксовано фінальний звіт «до / після» (розміри бандлу й метрики завантаження).
- [x] Після перевірки оновлено чекбокси в `./fix_test_patcn/roadmap_v6_bundle_pwa_and_props/00_MASTER_ROADMAP_CHECKLIST.md`.
