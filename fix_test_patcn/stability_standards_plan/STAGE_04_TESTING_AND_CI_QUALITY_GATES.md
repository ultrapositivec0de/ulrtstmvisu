# Етап 4: Автоматизоване тестування та перевірки в CI

## Мета
Закласти базову інфраструктуру якості: додати тест-раннер (`Vitest`), покрити автоматизованими тестами критичні модулі безпеки, редактора, рендерингу, сторів та паритету локалей, інтегрувати `lint` і `test` у CI-пайплайни та скласти покроковий план увімкнення вимкнених правил ESLint.

## Вихідна точка (підтверджені факти)
- У `package.json` відсутній скрипт `test` і будь-який unit/E2E фреймворк (є лише разові діагностичні скрипти в `fix_test_patcn/`).
- `.github/workflows/deploy-pages.yml` та `web-release.yml` виконують лише `npm run build` без `npm run lint` і тестів.
- У `eslint.config.js` вимкнено `@typescript-eslint/no-explicit-any`, `no-unused-vars`, `react-hooks/exhaustive-deps`, `react-hooks/set-state-in-effect`.
- У коді: `743` використання `any`, `4` `@ts-ignore`.

## Покрокові завдання

### 4.1. Налаштування Vitest
- Встановити `vitest` (та за потреби `@testing-library/react` / `@testing-library/jest-dom` для легких компонентних перевірок; `jsdom` уже присутній у `devDependencies`).
- Додати конфігурацію `vitest.config.ts` (або блок `test` у `vite.config.ts`) з `environment: 'jsdom'`.
- Додати скрипти в `package.json`:
  - `"test": "vitest run"`
  - `"test:watch": "vitest"`
  - `"check": "npm run lint && npm run test && npm run build"`

### 4.2. Пріоритетні модульні тести (у `src/__tests__/` або поруч із модулями)
1. **Криптосховище (`activeVaultService.ts`)**:
   - коректне шифрування/розшифрування з правильним PIN та відмова при неправильному,
   - унікальна сіль/IV для двох різних акаунтів (відсутність однакових ciphertext),
   - валідація параметрів KDF.
2. **Рендеринг та санітизація (`renderReaderContent.ts`, `markdownParser.ts`, `urlSafety.ts`)**:
   - видалення `<script>`, inline-хендлерів (`onerror`, `onclick`), `javascript:` URL,
   - додавання `rel="noopener noreferrer"` і `referrerpolicy="no-referrer"`,
   - блокування зображень у режимі економії трафіку.
3. **Синхронізація редактора (`editorSync.ts`)**:
   - перетворення голих URL зображень у Markdown,
   - `htmlToMarkdown` на базових структурах (заголовки, списки, таблиці, цитати, код),
   - відсутність втрати тексту при round-trip.
4. **Сторе (`publishStore`, `modalStore`, `historyStore`, `editorStore`)**:
   - Undo/Redo стек, debounce/flush, межа `maxHistory`,
   - відкриття/закриття модалок і `closeAllModals`,
   - коректна робота `getRowColFromOffset` / `getOffsetFromRowCol`.
5. **Паритет локалізацій (`src/locales/*.test.ts`)**:
   - автоматична перевірка, що `uk`, `en`, `es`, `ko` мають однаковий набір ключів (0 пропусків, 0 порожніх рядків).

### 4.3. Оновлення CI workflows
- Додати крок перевірки якості у `.github/workflows/deploy-pages.yml` та `web-release.yml` (або окремий `.github/workflows/ci.yml` для PR/push):
  - `npm ci`
  - `npm run lint`
  - `npm run test`
  - `npm run build`
- Перевірити, щоб `npm run test` працював швидко (< 10–15 с) і не потребував зовнішньої мережі.

### 4.4. Поетапне повернення суворих правил ESLint
- Почати з `warn` (не ламаючи CI одразу) для:
  - `@typescript-eslint/no-unused-vars` (з `argsIgnorePattern: '^_'`)
  - `react-hooks/exhaustive-deps`
  - `@typescript-eslint/no-explicit-any`
- Виправити предупреждення `react-refresh/only-export-components` у `src/context/ReaderActionsContext.tsx` (розділивши інстанс контексту / хук за зразком `WorkspaceContext`).
- У нових файлах уникати `any`, замінюючи його на типізовані інтерфейси або `unknown` + type guards.

## Критерії готовності
- Команда `npm run test` працює офлайн і стабільно зелена (всі критичні сервіси та паритет 4 локалей покриті).
- CI виконує `lint`, `test` і `build`.
- Попередження в `eslint .` зменшено до `0` для `react-refresh/only-export-components`.
- `npm run check` проходить повністю чисто.
