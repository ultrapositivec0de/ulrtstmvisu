# Етап 2: Посилення безпеки платформ і мережі

## Мета
Підсилити захисний периметр веб-, Tauri- та мережевого рівнів: налаштувати політику безпеки контенту (CSP) для Tauri, посилити фільтрацію HTML у `DOM_PURIFY_CONFIG` та забезпечити коректне скасування й таймаути мережевих `fetch`-запитів.

## Вихідна точка (підтверджені факти)
- `src-tauri/tauri.conf.json:39` — `"csp": null` (політика безпеки контенту вимкнена).
- `src/utils/markdownParser.ts:5–16` — `DOM_PURIFY_CONFIG` дозволяє атрибути `style` та `id` у зовнішніх постах, а рядок `243` повертає неочищений HTML у випадку відсутності екземпляра `purify`.
- За даними аудиту: `13` викликів `fetch` і лише `4` використання `AbortController`.

## Покрокові завдання

### 2.1. Впровадження CSP у `src-tauri/tauri.conf.json`
- Сформувати мінімально достатню політику CSP у `app.security.csp`:
  - `default-src 'self'`
  - `script-src 'self'` (перевірити сумісність із Web Worker та Vite prod-збіркою; без зайвих `unsafe-eval`)
  - `style-src 'self' 'unsafe-inline'` (поки присутні динамічні стилі та `GlobalEditorStyles`)
  - `img-src 'self' https: http: data: blob:` (для зовнішніх Steem-зображень, прев’ю та локального кешу)
  - `connect-src 'self' https: wss:` (RPC-ноди Steem, Pexels/Pixabay/Unsplash, IPFS/img-сервіси)
  - `font-src 'self' data:`
  - `object-src 'none'; base-uri 'self'`
- Перевірити в dev/prod збірці (та за можливості Tauri), що не блокуються: завантаження шрифтів, Web Worker статистики, RPC-запити до Steem, завантаження зображень та локальні `blob:`-прев’ю.

### 2.2. Посилення `DOM_PURIFY_CONFIG` та fallback-обробки
- Проаналізувати, де реально потрібен атрибут `style` у Markdown-парсері (наприклад, вирівнювання чи колір тексту), і прибрати зайві атрибути або додати `DOMPurify.addHook('uponSanitizeAttribute', ...)` для обмеження `style` безпечним білим списком CSS-властивостей (заборона `position`, `z-index`, `background-image: url(...)`).
- Перевірити атрибут `id`: або прибрати з зовнішніх постів, або додавати безпечний префікс (`post-id-`) проти колізій імен у DOM.
- Додати перевірку для `target="_blank"`, яка гарантує `rel="noopener noreferrer"`.
- У `src/utils/markdownParser.ts:243` та `src/utils/reader/renderReaderContent.ts:23` прибрати потенційний возврат неочищеного HTML у fallback-гілці — у випадку помилки парсингу повертати екранований текст.
- У `src/hooks/useEditorShortcutsAndAutosave.ts:240` замінити fallback `(finalHtml as unknown as string)` на безпечне екранування, якщо `DOMPurify` недоступний.

### 2.3. Валідація зовнішніх URL
- Створити компактний утилітарний хелпер `src/utils/urlSafety.ts` (`isSafeHttpUrl(url)`), що дозволяє лише `https:`, `http:` (та за потреби `data:image/` для локальних прев’ю).
- Перевірити всі місця формування посилань `<a href=...>` та `<img src=...>` у `Reader`, профілі, картках і модальному прев’ю зображень.

### 2.4. Уніфікація таймаутів та `AbortController` для `fetch`
- Переглянути всі 13 викликів `fetch` у `src/`.
- Додати єдину обгортку `fetchWithTimeout(url, options, timeoutMs)` у `src/utils/fetchWithTimeout.ts` із підтримкою зовнішнього `AbortSignal` та автоматичним очищенням таймера.
- Підключити скасування запитів при зміні вкладки/запиту пошуку (Pexels/Pixabay/Unsplash, перевірка зображень, допоміжні запити).

### 2.5. Верифікація безпеки
- Запустити `npm audit --omit=dev` (підтвердити `0` вразливостей).
- Перевірити, що тестовий пост із `<script>`, `onclick=`, `javascript:`, `position:fixed` у `style` та посиланнями `target="_blank"` рендериться безпечно.
- Виконати `npm run lint` та `npm run build`.

## Критерії готовності
- У `src-tauri/tauri.conf.json` задана валідна обмежувальна CSP (не `null`).
- `DOMPurify` має безпечний fallback, жорсткий контроль `style`/`id` та гарантує `rel="noopener noreferrer"`.
- Усі зовнішні `fetch`-запити мають таймаут або скасування через `AbortController`.
- `npm run lint`, `npm run build` і `npm audit --omit=dev` проходять чисто.
