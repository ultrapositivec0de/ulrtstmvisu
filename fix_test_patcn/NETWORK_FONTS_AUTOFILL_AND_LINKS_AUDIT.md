# Аудит мережевих запитів, шрифтів, Google/Autofill-тригерів і ризику зовнішньої навігації

**Проєкт:** Ultra Steem Editor (`ultraeditor` v4.8.18)  
**Тип завдання:** Тільки аналіз кодової бази та документування результатів (без змін вихідного коду).

---

## Короткий підсумок (Executive Summary)

| Напрямок аудиту | Статус | Ключовий висновок |
|---|---|---|
| **1. Фонова/автоматична мережева активність** | ⚠️ Є за умовчанням (для залогінених) + 1 файл з CDN | У гостя (`currentUser === ''`) при старті немає фонових API-запитів, окрім реєстрації Service Worker. Для збереженого Steem-користувача одразу стартує запит `get_following` (і `bridge.get_account_posts` при увімкненому `autoShowInbox`). Також у `public/lite.html` зашиті **2 безумовні CDN-скрипти з `cdn.jsdelivr.net`**, а `pexelsService`/`useImageSearch` при помилці CORS пересилають API-ключі через сторонній проксі `api.allorigins.win`. |
| **2. Локальність шрифтів** | ⚠️ Локальні файли є, але 19 з 24 шрифтів «мертві» | Запитів на `fonts.googleapis.com` / `fonts.gstatic.com` у застосунку **немає**. Усі підключені шрифти лежать локально (`public/fonts/a11y/` та 5 `@fontsource/*` у `src/styles/fonts.css`). Проте ще 19 пакетів `@fontsource/*` із `package.json` і меню вибору шрифтів **не імпортовані** в `fonts.css` і мовчки падають на системні шрифти ОС. |
| **3. Google-адреси, `@google/genai` і Autofill/Spellcheck** | ⚠️ Ризик WebView Autofill / Spellcheck | Пакет `@google/genai` є в `package.json` і `vite.config.ts`, але **ніде не імпортується** в `src/`. Однак у більшості `<input type="password">` (Vault PIN, WIF-ключ, API-ключі Pexels/Pixabay/Unsplash), `<textarea>` та `contentEditable` **відсутні `autoComplete="off"` та `spellCheck={false}`**, що в Chromium / Edge WebView2 / Android WebView може запускати Google Autofill / Google Password Manager / Enhanced Spellcheck. |
| **4. Зовнішня веб-навігація через лінки в тексті/навчанні** | 🔴 **Критичний ризик підтверджено** | У текстах самих підказок/онбордингу зовнішніх лінків немає, але **будь-який `.md`/`.html`-документ** у **DocReader**, **PreviewPane** або **Feed** може містити `<a href="https://...">`. `PostRenderer.tsx` і `PreviewPane.tsx` **не перехоплюють** звичайні HTTP(S)-посилання, а Tauri має `"csp": null` і не має `on_navigation`-обмежувача. Клік по посиланню може **завантажити зовнішній сайт прямо всередині вікна застосунку**. |

---

## 1. Усі вбудовані та зовнішні мережеві запити застосунку

### 1.1. Що виконується АВТОМАТИЧНО при запуску

1. **Реєстрація Service Worker (тільки веб/PWA):**
   - `src/hooks/usePwaAndNotifications.ts:244-257` — на старті реєструє `./sw.js` із поточного `origin`.
   - Під час інсталяції SW (`public/sw.js:2-32`) виконує pre-cache локальних файлів поточного домену, **включаючи `./lite.html`** (`public/sw.js:12`).
2. **Опитування Steem RPC для збереженого користувача:**
   - `src/hooks/usePwaAndNotifications.ts:60-83` — якщо `currentUser` не порожній, **одразу при монтуванні** та кожні 5 хв викликається `callWithFallback('condenser_api.get_following', ...)` до Steem-нод.
   - `src/hooks/usePwaAndNotifications.ts:86-190` — якщо `currentUser` не порожній і в `localStorage['steem_reader_config_v1']` активний `autoShowInbox`, одразу та кожні 60с (150с у `performanceMode`) опитується `bridge.get_account_posts` / `condenser_api.get_state`.
   - **Для гостя (коли акаунт не заданий):** на старті авто-проба нод (`probeNodes`) **вимкнена** (`src/hooks/useWorkspaceServices.ts:330`).
3. **🔴 Окрема сторінка `public/lite.html` — безумовні зовнішні CDN-скрипти:**
   - `public/lite.html:8`: `<script src="https://cdn.jsdelivr.net/npm/marked@17.0.5/lib/marked.umd.js"></script>`
   - `public/lite.html:10`: `<script src="https://cdn.jsdelivr.net/npm/steem/dist/steem.min.js"></script>`
   - Хоча основний `index.html` їх не підключає, файл `public/lite.html` входить до збірки `dist/` (і `neutralino-build/resources/`) та пре-кешується у `public/sw.js:12`. Будь-яке відкриття `/lite.html` миттєво тягне JavaScript із зовнішнього CDN `cdn.jsdelivr.net`.

### 1.2. Запити за дією користувача або при відкритті відповідних модулів

| Категорія | Точні URL / хости | Де в коді | Тригер |
|---|---|---|---|
| **Steem RPC ноди** | `https://api.steemit.com`, `https://api.justyy.com`, `https://api.steemyy.com` | `src/store/nodeHealthStore.ts:4-6`, `src/lib/steem.ts:39,291`, `src/components/modals/publish/PublishNodeStatusSection.tsx:34` | Відкриття вікна публікації (`probeNodes`), публікація, Reader / Profile / Curation / Wallet, або авто-синхронізація ігнор-листа для залогіненого юзера. |
| **Стокові фото API** | `https://api.pexels.com/v1`, `https://pixabay.com/api/`, `https://api.unsplash.com/search/photos` | `src/services/pexelsService.ts:23,64`, `src/hooks/useImageSearch.ts:114,127` | Тільки при пошуку в Галереї з введеним API-ключем користувача. |
| **🔴 Публічний CORS-проксі** | `https://api.allorigins.win/raw?url=...` | `src/services/pexelsService.ts:44-48`, `src/hooks/useImageSearch.ts:94-95`, `src/hooks/gallery/useImageUploadPipeline.ts:188-189` | Спрацьовує як fallback при мережевій/CORS помилці пошуку чи завантаження картинок. **Увага:** у `pexelsService.ts:47` через сторонній `allorigins.win` відправляється заголовок `Authorization: apiKey`, а в `useImageSearch.ts:94-95` — query-параметри `key=` (Pixabay) та `client_id=` (Unsplash). |
| **Steem Image Hosting / Proxy** | `https://steemitimages.com/...`, `https://cdn.steemitimages.com/...` | `src/services/media/steemImageUploadService.ts:147,202`, `src/hooks/useReaderBlockchainActions.ts:188`, `src/services/imageCacheDb.ts:503`, `src/components/ImageItem.tsx:43`, `src/components/reader/profile/ReaderProfileHeaderCard.tsx:90`, `src/components/reader/profile/ReaderProfileFollowList.tsx:96` | Завантаження зображень, перегляд галереї/аватарок або кешування фото з постів. Плюс: у `src/utils/postFormatting.ts:207` додається `referrerpolicy="no-referrer"`, у `imageCacheDb.ts:509` — `credentials: 'omit'`. |
| **Відео-прев'ю** | `https://i.ytimg.com/vi/<id>/hqdefault.jpg`, `https://media.3speak.tv/<permlink>/thumbnail.png` | `src/utils/videoEmbedParser.ts:85,113`, `src/components/editor/VideoEmbedModal.tsx:180` | При розпізнаванні посилань YouTube/3Speak у модалці відео-ембеду або відображенні вставленої картинки-прев'ю (коли `loadImages !== false`). `<iframe>` плеєрів не вставляються. |
| **Перевірка оновлень** | `https://api.github.com/repos/ultrapositivec0de/ulrtstmvisu/releases/latest` (репозиторій змінюється користувачем) | `src/services/updateCheckService.ts:4,172`, `src/components/modals/settings/SettingsAboutTab.tsx:56` | **Тільки ручний клік** по кнопці «Перевірити оновлення» в налаштуваннях (авто-перевірки на старті немає). Примітка: у `AboutModal.tsx:186` посилання на інший slug (`ultrapositivecode/steem-editor-pro-react`, з `o` замість `0`). |
| **Build / Dev скрипти (поза рантаймом)** | `crates.io`, `registry.npmjs.org`, Neutralino `neu update` | `scripts/check-tauri-versions.mjs:213,236`, `scripts/build-neu.js:130` | Викликаються виключно розробником при ручних CLI-перевірках / збірці. |
| **Неактивні рядки (не запитуються)** | `https://steemeditor.app/schemas/sound-preset.v1.json` | `src/services/audio/presets.ts:207` | Лише JSON-метадані `$schema` при експорті аудіо-пресету; запитів на цей домен немає. |

---

## 2. Аудит шрифтів (локальність vs зовнішні запити)

### 2.1. Перевірка на підвантаження шрифтів з інтернету
- У `index.html` підключається лише локальний файл `<link rel="stylesheet" href="./fonts/a11y/fonts.css" />` (`index.html:14`).
- У `public/fonts/a11y/` локально зберігаються файли:
  - `inclusion-ukr-regular.woff2`
  - `e-Ukraine-Regular.otf`, `e-Ukraine-Medium.otf`, `e-Ukraine-Bold.otf`
- У `src/styles/fonts.css:1-184` через `@fontsource/*` локально підключаються `.woff2`-файли для 5 сімейств (`Inter`, `JetBrains Mono`, `Atkinson Hyperlegible Next`, `Lexend`, `OpenDyslexic`), які Vite пакує в локальні асети бандла.
- **Висновок:** жодних активних запитів на `fonts.googleapis.com`, `fonts.gstatic.com` або інших зовнішніх font-CDN застосунок **не виконує**.

### 2.2. Знайдені розбіжності та рудименти
1. **Пасивний обробник у Service Worker (`public/sw.js:63-79`):**
   - Містить правило `if (url.host.includes('fonts.googleapis.com') || url.host.includes('fonts.gstatic.com') || url.pathname.endsWith('.woff2'))`. Воно не ініціює запитів самостійно, а лише перехоплює вихідні, але лишилося як рудимент.
2. **19 із 24 оголошених шрифтів `@fontsource/*` не підключені в CSS:**
   - У `package.json:26-49` встановлено **24** пакети `@fontsource/*`, і в `src/hooks/useThemeAndStyles.ts:51-105` усі вони виводяться користувачу в інтерфейсі вибору шрифту.
   - Але в `src/styles/fonts.css` прописано `@font-face` лише для **5** з них. Інші **19** (`Roboto`, `Open Sans`, `Montserrat`, `Poppins`, `Lato`, `Rubik`, `Ubuntu`, `Kanit`, `Work Sans`, `Merriweather`, `Lora`, `Playfair Display`, `Fira Code`, `Source Code Pro`, `Outfit`, `Space Grotesk`, `Comfortaa`, `Oswald`, `Raleway`) **ніде не імпортуються**.
   - Через це зовнішнього запиту в інтернет немає, проте при виборі будь-якого з цих 19 шрифтів браузер мовчки підставляє локальний системний fallback (`Segoe UI`, `Georgia`, `monospace`), або системний `Roboto`, якщо він є в ОС.
3. **Документація шрифту всередині `public/` (`public/fonts/a11y/INCLUSION-UKR-README.md`):**
   - Містить зовнішні Markdown-посилання та картинки з GitHub (`github.com/Social-Synergy/inclusion-UKR/...`), CreativeCommons, Apple/Microsoft Support. При роботі застосунку файл не підвантажується, але лежить у публічній директорії асетів.

---

## 3. Google-адреси, `@google/genai` та механізми Google Autofill / Spellcheck

### 3.1. Залежності та згадки Google
- У `package.json:50,121` і `vite.config.ts:40-43` присутній `@google/genai` (`^2.28.0`) та чанк `vendor-genai`.
- Перевірка всіх файлів `src/` підтвердила: **жодного `import` чи виклику `@google/genai` у вихідному коді немає**, API-клієнт Google Gemini не ініціалізується.
- Інші згадки Google в репозиторії:
  - `public/sw.js:65` — пасивна умова кешування `fonts.googleapis.com` / `fonts.gstatic.com`.
  - `public/.well-known/assetlinks.json:3` — шаблон Android Digital Asset Links (`delegate_permission/common.handle_all_urls`) з плейсхолдером `REPLACE_WITH_RELEASE_KEYSTORE_SHA256_FINGERPRINT`.

### 3.2. Чому браузер або WebView може звертатися до Google Autofill / Password Manager / Spellcheck
У Chromium, Chrome, Edge WebView2 та Android WebView запити до хмарних сервісів автозаповнення/перевірки правопису ініціює **сам рушій браузера/WebView**, якщо поля вводу не виключають це явно:

1. **Поля паролів, PIN-кодів, WIF-ключів та API-ключів без `autoComplete="off"` / `new-password`:**
   - Атрибут `autoComplete` у всьому проєкті задано лише в 4 файлах (`SystemDialogModal.tsx:127`, `UnlockPinModal.tsx:96`, `HiddenWalletGate.tsx:370,440,463,476`, `HiddenWalletSystemGateView.tsx:153,224,237`).
   - Водночас **критичні поля авторизації й ключів не захищені від автозаповнення**:
     - `src/components/modals/keys/KeysVaultSection.tsx:71,100,157,164` — PIN-код сховища (`type="password"`), логін та **приватний posting-ключ (WIF)** без `autoComplete`.
     - `src/components/modals/keys/KeysKeychainSection.tsx:131` — інпут імені акаунта без `autoComplete="off"`.
     - `src/components/modals/keys/KeysMediaApiSection.tsx:87,120,153` та `src/components/modals/settings/SettingsKeysAndPwaTabs.tsx:33,57,70` — поля `type="password"` для API-ключів Pexels, Pixabay, Unsplash без `autoComplete="off"` чи `autoComplete="new-password"`.
   - За відсутності `autoComplete="off"`/`one-time-code` браузер або Android Autofill Framework сприймає `<input type="password">` як форму логіну й може звертатися до **Google Password Manager / Google Autofill** (пропонувати збереження чи підстановку пароля).
2. **Основний редактор і форми без `spellCheck={false}` / `autoCorrect="off"`:**
   - `src/components/CodeEditor.tsx:122` (`<textarea id="main-editor">`) не має `spellCheck={false}` / `autoComplete="off"` / `autoCorrect="off"`.
   - `src/components/editor/WysiwygCanvas.tsx:101` (`<div contentEditable>`) не має `spellCheck={false}` (браузерний/Chromium спелчекер за замовчуванням увімкнений для `contentEditable` і `<textarea>`).
   - Якщо у користувача в Chrome/Android WebView увімкнено «Покращену перевірку правопису (Enhanced spell check)» або системну клавіатуру/автозаповнення з мережевими підказками, текст із цих полів на рівні браузера може перевірятися сервісами Google.

---

## 4. Чи може застосунок відкрити зовнішню веб-сторінку через лінк у навчальних матеріалах / контенті

**Відповідь: Так — це підтверджено в кількох місцях, включно з ризиком навігації прямо всередині вікна самого застосунку.**

### 4.1. Джерела контенту та «навчальні матеріали»
- У статичних рядках локалізацій (`src/locales/*.ts`), модалках турів (`OnboardingTourOverlay.tsx`, `InteractiveGuideOverlay.tsx`, `onboardingGuideCatalog.ts`) та `TemplatesModal.tsx` зашитих зовнішніх URL немає.
- Проте застосунок має функцію читання документів **DocReader** (`src/components/docReader/DocReaderSourceDrawer.tsx:192-216`), яка дозволяє відкрити **будь-який локальний `.md`, `.markdown`, `.txt`, `.html` файл з диска**, поточний документ з редактора або чернетку. Так само сторонні посилання можуть потрапити через буфер обміну, імпорт файлу чи перегляд постів у Feed Reader.

### 4.2. Шляхи, якими зовнішній лінк спрацьовує при кліку

1. **`PostRenderer` — спільний рендерер для DocReader (читалки документів/підручників), Feed-рідера та прев'ю (`src/components/reader/PostRenderer.tsx:123-146`):**
   - Функція `handleContentClick` перехоплює клік по `<img>` (Lightbox) та **лише 2 види внутрішніх Steem-лінків**: `/trending/`, `/created/`, `/hot/` і `/@` / `@`.
   - Парсер `marked` (`src/utils/markdownParser.ts:111-125`) перетворює Markdown `[текст](https://example.com)` або автолінки в звичайний `<a href="https://example.com">` **без `target="_blank"`**.
   - `DOMPurify` (`src/utils/markdownParser.ts:5-16`) блокує небезпечні схеми (`javascript:`, `data:`), але дозволяє будь-які `http://` та `https://` у `href`, а також атрибут `target`.
   - **Результат:** клік по будь-якому `https://` або `http://` посиланню всередині DocReader або Reader **НЕ блокується і не перенаправляється в системний браузер** — WebView/вкладка виконує **прямий перехід на зовнішню веб-сторінку замість застосунку**.
2. **`PreviewPane` — панель попереднього перегляду в редакторі (`src/components/editor/PreviewPane.tsx:131-141`):**
   - Обробник `onClick` перевіряє тільки `img` (для Lightbox), але **повністю ігнорує `<a>`**. Клік по посиланню у Live Preview так само замінить сторінку застосунку зовнішнім сайтом.
3. **`WysiwygCanvas` — візуальний редактор (`src/components/editor/WysiwygCanvas.tsx:285-294`):**
   - Перехоплює клік по `<a>` лише тоді, коли клік припав на картинку (`IMG`) усередині посилання (`if (trg.tagName === 'IMG' || trg.closest('img'))`). Звичайне текстове посилання всередині `contentEditable` у стандартному браузері зазвичай не відкривається простим кліком, але може спрацювати через `Ctrl/Cmd + Click` або особливості певних мобільних/WebKitGTK WebView.
4. **Відсутність обмежень у десктопній оболонці Tauri (`src-tauri/tauri.conf.json:38-40`, `src-tauri/src/lib.rs:490-511`):**
   - `"csp": null` — Content-Security-Policy повністю відсутня (не обмежує ні навігацію, ні скрипти у завантажених/інших документах).
   - У `src-tauri/src/lib.rs` відсутні `on_navigation` та `on_new_window` хуки на WebView. Через це будь-який неперехоплений перехід по `https://` відкриває сторонній сайт **прямо в головному вікні Tauri** (де у користувача немає адресної строки, щоб перевірити домен чи повернутися назад), а `target="_blank"` може відкривати неконтрольоване друге WebView-вікно або бути заблокованим без плагіна `shell.open`.
5. **Інтерфейсні посилання `<a target="_blank">` без делегування в нативний зовнішній браузер:**
   - Наприклад: `QuickStyleMenu.tsx:260` (`href="/"`), `AboutModal.tsx:186` (`github.com`), `SettingsAboutTab.tsx:121`, `SettingsKeysAndPwaTabs.tsx:131`, `PwaInstructionsModal.tsx:55`, `ReaderProfileHeaderCard.tsx:342`, `ReaderProfileView.tsx:325`, `ReaderCurationPostCard.tsx:139`. У десктопних WebView (`Tauri` / `Neutralino`) `target="_blank"` без явного виклику системного відкривача (`shell::open` / `Neutralino.os.open`) поводиться непередбачувано залежно від WebKitGTK/WebView2.

---

## 5. Пріоритетні рекомендації (план виправлень на майбутнє)

1. **[Високий пріоритет] Заборонити неконтрольовану навігацію всередині WebView для зовнішніх лінків:**
   - У `PostRenderer.tsx`, `PreviewPane.tsx` і `WysiwygCanvas.tsx` додати єдиний перехоплювач кліків на будь-які `<a>` з `http://` або `https://`: завжди робити `e.preventDefault()`, перевіряти протокол (`http:`/`https:`), за потреби показувати підтвердження перед відкриттям зовнішнього URL і відкривати його **тільки в системному браузері** (або новій ізольованій вкладці з `noopener,noreferrer` у вебі), ніколи не навігуючи поточне WebView.
   - У `src-tauri/src/lib.rs` додати `on_navigation` (дозволяти лише `tauri://localhost` / `http://tauri.localhost` / `http://localhost:3000` у dev, усі інші URL блокувати або делегувати в системний браузер) і налаштувати строгий `csp` у `src-tauri/tauri.conf.json`.
2. **[Високий пріоритет] Видалити зовнішній CDN з `public/lite.html` або прибрати/локалізувати його:**
   - Прибрати `<script src="https://cdn.jsdelivr.net/...">` з `public/lite.html:8,10` і замінити локальними бандл-файлами (або виключити `lite.html` з дистрибутиву та `public/sw.js`, якщо він застарілий).
3. **[Високий пріоритет] Прибрати витік API-ключів через `api.allorigins.win`:**
   - Не відправляти запити, що містять `Authorization` чи `?key=` / `client_id=` (Pexels, Pixabay, Unsplash), через публічний сторонній проксі `api.allorigins.win`. У Tauri/Neutralino використовувати нативний HTTP-клієнт, а у вебі — показувати зрозумілу помилку CORS без проксіювання ключів.
4. **[Середній пріоритет] Закрити виклики Browser/Google Autofill & Spellcheck:**
   - Додати `autoComplete="off"` (або `autoComplete="one-time-code"` / `new-password` залежно від сценарію) та `data-lpignore="true"` на всі поля Vault PIN, WIF-ключів і медіа API-ключів (`KeysVaultSection.tsx`, `KeysKeychainSection.tsx`, `KeysMediaApiSection.tsx`, `SettingsKeysAndPwaTabs.tsx`).
   - Додати налаштування або атрибути `spellCheck={false}` / `autoCorrect="off"` / `autoComplete="off"` на `CodeEditor` і `WysiwygCanvas` (особливо в режимі приватності або за замовчуванням у десктопних WebView).
5. **[Середній пріоритет] Навести лад зі шрифтами та невикористаними залежностями:**
   - Або підключити відсутні 19 `@fontsource/*` (якщо вони потрібні офлайн), або прибрати їх із `package.json` та `FONT_OPTIONS` у `useThemeAndStyles.ts`, залишивши тільки ті 7 сімейств, чиї `.woff2`/`.otf` реально лежать локально.
   - Видалити `@google/genai` з `package.json` (і з `vite.config.ts`), якщо ШІ-функціонал не використовується.
   - Прибрати згадку `fonts.googleapis.com` / `fonts.gstatic.com` із `public/sw.js:65` та прибрати `INCLUSION-UKR-README.md` з `public/fonts/a11y/`.
