# Етап 01 — Попередження хуків, Fast Refresh, типізація `@ts-ignore` та no-op заглушка

## Мета
Усунути попередження, які потенційно створюють застарілі замикання (stale closures), зайві повторні запуски ефектів, порушують React Fast Refresh або маскують помилки типізації у критичних шляхах черги публікацій та збереження файлів.

## Охоплені файли та конкретні завдання

### 1. Виправлення 9 попереджень `react-hooks/exhaustive-deps`
Кожне попередження аналізується індивідуально (без механічного відключення правила `eslint-disable`), щоб не спричинити нескінченні цикли `useEffect`:
1. `src/components/gallery/ImageOptimizerModal.tsx:84` — перевірити масив залежностей (`prefFormat`, `prefMaxDim`, `prefQuality`, `prefSmartAntiBloat`, `prefWatermark`). Скидати локальні налаштування лише при переході `isOpen` з `false` у `true` (через ref або стабільні значення), щоб уникнути зайвих перезаписів під час редагування форми.
2. `src/components/reader/PostRenderer.tsx:80` — включити `t` у залежності або винести форматування локалізованих повідомлень за межі ефекту, перевіривши стабільність посилання на `t` у `useTranslation`.
3. `src/components/reader/inbox/InboxContextModal.tsx:51` — стабілізувати `fetchDiscussion` та `fetchParentContext` через `useCallback`, додати коректні залежності (`target`) та захист від гонки запитів (cancellation/flag), якщо користувач швидко перемикає повідомлення.
4. `src/hooks/editor/formatting/useCursorInsertionActions.ts:140` — додати `recordBeforeMutation` у залежності `useCallback`, попередньо перевіривши, що він стабільно мемоізований у батьківському хуці.
5. `src/hooks/reader/useReaderInbox.ts:399, 429, 463` — перевірити `fetchInbox` та `setShowInbox`. Переконатися, що додавання їх у залежності не викликає повторних мережевих запитів при кожному рендері (це напряму впливає на трафік та витрату батареї).
6. `src/hooks/reader/useReaderOrchestration.ts:260` — не передавати нестабільні об’єкти `curationHook`, `feedHook`, `inboxHook` цілком у масив залежностей ефекту; деструктурувати лише конкретні стабільні функції/значення, які реально використовуються всередині ефекту.
7. `src/hooks/useVisualViewport.ts:175` — винести доступ до методів `store` (`useDeviceStore.getState()`) або деструктурувати стабільні екшени, щоб ефект підписки на `visualViewport` не перезакріплював слухачі подій при кожному оновленні стану.

### 2. Виправлення 2 попереджень `react-refresh/only-export-components`
1. `src/components/modals/ModalSuspenseBoundary.tsx:98, 100` — винести `ModalRetryContext` і фабрику `createRetryableLazy` в окремий утилітний файл (наприклад, `src/components/modals/modalLazyHelpers.ts`), залишивши в `ModalSuspenseBoundary.tsx` лише React-компоненти та оновивши імпорти у мостах `src/components/modals/bridges/*`.

### 3. Усунення 4 директив `@ts-ignore`
1. `src/hooks/useSteemQueue.ts:143, 153` — замінити `@ts-ignore` на коректну типізацію або вузький type guard / інтерфейс для полів операції/помилки Steem RPC.
2. `src/utils/fileSaver.ts:209, 211` — замінити `@ts-ignore` на типізований доступ до нативних/браузерних API (`File System Access` / `Neutralino` / `Tauri`), через розширений інтерфейс `Window` або безпечні type guards.

### 4. Усунення єдиного no-op у production-коді
1. `src/components/editor/TamedWidget.tsx:108` — замінити fallback `setTableSelectorPos: () => {}` усередині резервного виклику `createToolsMap(...)`. Якщо `setTableSelectorPos` не переданий, виводити координати через `useModalStore` / опціональний параметр у `CreateToolsMapProps` або передавати стабільний обробник позиціонування таблиці з `EditorPane`.

## Обмеження та правила
- Не додавати жодних нових коментарів `eslint-disable` чи `@ts-ignore`.
- Не змінювати логіку підписів транзакцій Steem або криптографічних сховищ.
- Зберігати модульність файлів у межах `<= 400` рядків.

## Критерії приймання
- У виводі `npm run lint` кількість `react-hooks/exhaustive-deps` становить `0`.
- Кількість `react-refresh/only-export-components` становить `0`.
- Кількість `@ts-ignore` у `src/` становить `0`.
- Повторний запуск `fix_test_patcn/audit_refactoring_integrity.ts` не виявляє прямих no-op заглушок у `src/components/` (крім тестових моків у `src/__tests__/`).
- `npm run test` та `npm run build` проходять без помилок; немає циклічних запитів у `useReaderInbox` та `useVisualViewport`.

## Перевірка
1. `npm run lint`
2. `npm run test`
3. `npm run build`
4. `npx tsx fix_test_patcn/audit_refactoring_integrity.ts`
