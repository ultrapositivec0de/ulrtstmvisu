# Етап 1: Критична безпека та безпечне відновлення

## Мета
Закрити першочергові (P0) ризики, виявлені під час технічного аудиту: прибрати виведення неочищеного зовнішнього HTML у спливаючих сповіщеннях, закрити незахищені маршрути запису файлів у `server.ts`, прибрати деструктивне очищення `localStorage` у `ErrorBoundary` та замінити останній нативний `window.confirm`.

## Вихідна точка (підтверджені факти)
- `src/components/common/NotificationToast.tsx:64` — `dangerouslySetInnerHTML={{ __html: showNotificationPopup.body.substring(0, 100) }}` рендерить зовнішній текст із блокчейну без очищення.
- `server.ts:13–77` — маршрути `GET /api/configs` та `POST /api/save-config` читають і перезаписують `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml` та `.github/workflows/release.yml` без перевірки доступу (при цьому в `src/` немає жодного виклику цих маршрутів).
- `src/components/common/ErrorBoundary.tsx:39–42` — кнопка скидання запускає `localStorage.clear(); window.location.reload();`, що знищує чернетки, налаштування та локальний стан користувача.
- `src/components/reader/feed/ReaderFeedPostHeader.tsx:126` — нативний виклик `window.confirm(\`Mute @${post.author}?\`)` із жорстко прописаним англійським текстом.

## Покрокові завдання

### 1.1. Очищення тексту сповіщень у `NotificationToast.tsx`
- Замінити `dangerouslySetInnerHTML` у `src/components/common/NotificationToast.tsx:64` на безпечний текстовий вивід у React (або попередньо перетворювати фрагмент у чистий текст без HTML-тегів і Markdown-розмітки, обрізаючи до 100–120 символів).
- Переконатися, що довгі слова та символи не ламають верстку картки (`break-words line-clamp-2`).
- Перевірити через `grep`, що у `src/components/common/NotificationToast.tsx` не залишилося `dangerouslySetInnerHTML`.

### 1.2. Закриття незахищених маршрутів у `server.ts`
- Перевірити повторно через `grep`, що жоден модуль у `src/` чи `scripts/` не викликає `/api/configs` або `/api/save-config`.
- Видалити обидва маршрути з `server.ts` (як залишкові), залишивши чисту роздачу Vite middleware (dev) / статичного `dist/` (prod).
- Якщо в майбутньому знадобиться локальне редагування конфігів, виносити його в окремий dev-only CLI-скрипт або додавати явну перевірку локального доступу й Origin.

### 1.3. Безпечне відновлення після збою в `ErrorBoundary.tsx`
- Зробити основною кнопкою **безпечне перезавантаження** (`window.location.reload()` без видалення даних).
- Додати вторинну кнопку скидання **лише UI-кешу/некритичних ключів** (або повне скидання виключно з чітким попередженням та двоетапним підтвердженням без мовчазного `localStorage.clear()`).
- Не зачіпати ізольовані ключі й дані сховища чернеток без явного підтвердження.
- Синхронізувати всі нові ключі локалізації у `src/locales/uk.ts`, `en.ts`, `es.ts`, `ko.ts` (зберігаючи паритет ключів).

### 1.4. Заміна `window.confirm` у `ReaderFeedPostHeader.tsx`
- Замінити виклик `window.confirm` у `src/components/reader/feed/ReaderFeedPostHeader.tsx:126` на внутрішній `useFeedbackStore.getState().confirmDialog(...)`.
- Додати/використати локалізований ключ повідомлення про приглушення автора (з підстановкою `{author}`) у всіх 4 словниках (`uk`, `en`, `es`, `ko`).
- Переконатися через `grep -rnE "window\.(alert|confirm|prompt)" src/`, що результат порожній.

### 1.5. Перевірка результату
- Виконати `npm run lint` та `npm run build` — нуль помилок.
- Пройти ручний сценарій: відображення сповіщення зі спецсимволами/HTML, перевірка діалогу приглушення автора у 4 мовах, перевірка вигляду `ErrorBoundary` (тестовий рендер).

## Критерії готовності
- У `NotificationToast.tsx` відсутній сирий HTML-вивід.
- У `server.ts` відсутні незахищені маршрути читання/запису файлів.
- `ErrorBoundary.tsx` не стирає дані користувача одним кліком.
- У `src/` **0** викликів `window.alert` / `window.confirm` / `window.prompt`.
- `npm run lint` і `npm run build` проходять чисто.
