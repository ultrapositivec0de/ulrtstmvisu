# Етап 1 — Звіт виконання: Мініфікація, аудит бандлу та чистка залежностей

Дата: 2026-12-31

## 1. Причина немініфікованої збірки та рішення
- **Виявлено**: у середовищі було встановлено `NODE_ENV=development`, через що попередній `vite build` (навіть з `--mode production`) збирав dev-версію React (`vendor-react` 430–551 KB raw) та залишав немініфікований код.
- **Порівняння мініфікаторів у Vite 8 / Rolldown**:
  - `oxc` (дефолт): збірка **2.32 s**, `vendor-react` **217.84 kB / 67.88 kB gzip**, `vendor-steem` **341.87 kB / 102.62 kB gzip**, `app-services` **294.38 kB / 95.96 kB gzip**, `index` **373.47 kB / 97.32 kB gzip**.
  - `terser`: збірка **21.98 s** (9.5× повільніше), `vendor-react` **218.60 kB / 69.08 kB gzip**, `vendor-steem` **348.50 kB / 103.50 kB gzip**, `app-services` **300.91 kB / 97.08 kB gzip**, `index` **378.92 kB / 97.83 kB gzip**.
- **Рішення у `vite.config.ts`**:
  - Переведено `defineConfig` у функцію `({ command }) => ...`, яка при `command === 'build'` гарантує `process.env.NODE_ENV = 'production'` кросплатформно (для `npm run build`, `scripts/build-neu.js`, Tauri та CI).
  - Явно зафіксовано `build.minify: 'oxc'` та `build.cssMinify: 'lightningcss'`.
  - Додано опційний плагін аналізу модулів під прапорцем `ANALYZE=true` (пише звіт у `./fix_test_patcn/roadmap_v6_bundle_pwa_and_props/bundle_modules_report.json`, не змінюючи `dist/`).
- **Чистка CSS**: `dist/assets/index-CJ6dYO3O.css` мініфікований у 3 рядки (лише ліцензійний заголовок Tailwind v4).

## 2. Порівняння розмірів бандлу (до vs після мініфікації)

| Метрика | До (unminified) | Після (`oxc` + `lightningcss`) | Brotli (q11) |
|---|---:|---:|---:|
| Усі ассети (68 файлів) | 6095.76 KB raw / 1709.65 KB gz | **3475.40 KB raw / 1345.58 KB gz** | **1216.94 KB br** |
| Увесь JS (45 чанків) | 5309.77 KB raw / 1154.09 KB gz | **2739.57 KB raw / 791.80 KB gz** | **671.07 KB br** |
| CSS (1 файл) | 263.56 KB raw / 32.66 KB gz | **213.41 KB raw / 30.89 KB gz** | **23.53 KB br** |
| Шрифти (22 `.woff2`) | 522.42 KB raw / 522.89 KB gz | 522.42 KB raw / 522.89 KB gz | 522.34 KB br |
| Критичний старт (10 файлів) | 3643.50 KB raw / 758.29 KB gz | **1823.26 KB raw / 501.12 KB gz** | **417.65 KB br** |
| `modulepreload` JS (8 чанків) | — | **1245.13 KB raw / 375.96 KB gz** | **317.32 KB br** |

Повні JSON-знімки:
- До: `baseline_unminified_snapshot.json`
- Після (точка відліку для Етапу 6): `baseline_minified_stage1.json`
- Карта модулів: `bundle_modules_report.json`

## 3. Топ-15 модулів у важких чанках (pre-minification rendered size)

### `index` (364.72 KB raw / 94.27 KB gz / 76.80 KB br, 103 модулі)
1. `src/hooks/useEditorModeManager.ts` (19.11 KB)
2. `src/hooks/useThemeAndStyles.ts` (16.04 KB)
3. `src/hooks/useSteemGallery.ts` (15.83 KB)
4. `src/hooks/gallery/useGalleryLayoutMarkup.ts` (15.42 KB)
5. `src/hooks/useReaderBlockchainActions.ts` (15.22 KB) — *кандидат на перенесення в Reader (Етап 2)*
6. `src/hooks/editor/formatting/useMarkdownFormatActions.ts` (14.42 KB)
7. `src/hooks/editor/formatting/useLineLinkAndIndentActions.ts` (12.97 KB)
8. `src/hooks/gallery/useImageUploadPipeline.ts` (12.96 KB)
9. `src/components/editor/EditorTopBar.tsx` (12.38 KB)
10. `src/components/audio/AudioControlWidget.tsx` (12.27 KB)
11. `src/hooks/editor/useCodeEditorSync.ts` (11.85 KB)
12. `src/components/gallery/ImageFormatGuardModal.tsx` (11.72 KB) — *кандидат на lazy modal (Етап 2)*
13. `src/components/common/ImageLightboxModal.tsx` (11.69 KB) — *кандидат на lazy modal (Етап 2)*
14. `src/components/editor/TamedWidgetSettingsMenu.tsx` (11.67 KB)
15. `src/components/editor/EditorPane.tsx` (11.67 KB)

### `app-services` (287.48 KB raw / 93.00 KB gz / 77.45 KB br, 89 модулів)
1. `src/data/changelog.ts` (31.82 KB) — *критичний кандидат на винос зі старту (Етап 2)*
2. `src/lib/editorSync.ts` (15.05 KB)
3. `src/store/readerStore.ts` (12.97 KB)
4. `src/services/audio/useTypingListeners.ts` (12.70 KB)
5. `src/utils/markdownParser.ts` (12.37 KB)
6. `src/utils/editor/wysiwygOffsetMapper.ts` (12.35 KB)
7. `src/utils/formatUtils.ts` (12.05 KB)
8. `src/lib/steem.ts` (11.91 KB)
9. `src/services/securityService.ts` (11.89 KB)
10. `src/services/steem/profileService.ts` (11.23 KB)
11. `src/utils/editor/uploadPlaceholderHelpers.ts` (11.14 KB)
12. `src/services/cache/nativeLinuxCacheService.ts` (11.13 KB)
13. `src/services/media/imageCompressionService.ts` (10.40 KB)
14. `src/store/deviceStore.ts` (10.35 KB)
15. `src/hooks/useSteemQueue.ts` (10.16 KB)

### `vendor-steem` (333.87 KB raw / 99.05 KB gz / 79.40 KB br, 4 модулі)
1. `node_modules/@blazeapps/dsteem/dist/index.browser.mjs` (595.35 KB rendered)
2. `node_modules/buffer/index.js` (46.88 KB rendered)
3. `node_modules/base64-js/index.js` (3.15 KB rendered)
4. `node_modules/ieee754/index.js` (2.04 KB rendered)

### `HiddenWalletModal` (94.30 KB raw / 19.38 KB gz / 16.77 KB br, 15 модулів)
1. `src/components/wallet/HiddenWalletGate.tsx` (20.20 KB)
2. `src/components/wallet/HiddenWalletModal.tsx` (18.14 KB)
3. `src/components/wallet/accounts/AccountCreatorPanel.tsx` (16.86 KB)
4. `src/services/steem/activeWalletService.ts` (16.80 KB)
5. `src/components/wallet/dex/SteemDexPanel.tsx` (16.78 KB)
6. `src/services/security/activeVaultService.ts` (16.03 KB)
7. `src/components/wallet/dex/SteemDexOrderConfirmModal.tsx` (12.08 KB)
8. `src/components/wallet/HiddenWalletSystemGateView.tsx` (11.68 KB)
9. `src/components/wallet/ops/WalletPowerOpsPanel.tsx` (9.05 KB)
10. `src/components/wallet/HiddenWalletKeychainPanel.tsx` (8.25 KB)
11. `src/components/wallet/ops/WalletDelegationsPanel.tsx` (6.60 KB)
12. `src/components/wallet/ops/WalletTransferForm.tsx` (6.36 KB)
13. `src/services/steem/accountKeygenService.ts` (3.24 KB)
14. `src/components/wallet/ops/WalletTransfersAndSpTab.tsx` (1.99 KB)
15. `src/components/wallet/ops/useSteemAccountCheck.ts` (0.93 KB)

### `Reader` (228.33 KB raw / 51.51 KB gz / 41.43 KB br, 47 модулів)
1. `src/components/reader/profile/ReaderProfileHeaderCard.tsx` (20.04 KB)
2. `src/components/reader/curation/ReaderCurationSettingsPanel.tsx` (16.64 KB)
3. `src/components/reader/settings/ReaderSettingsScopeAndUiSection.tsx` (15.19 KB)
4. `src/components/reader/curation/ReaderCurationFiltersAndMuteBar.tsx` (14.35 KB)
5. `src/hooks/reader/useReaderProfile.ts` (14.04 KB)
6. `src/components/reader/settings/ReaderSettingsAccountListsSection.tsx` (14.02 KB)
7. `src/hooks/reader/useReaderInbox.ts` (13.53 KB)
8. `src/components/reader/CommentItem.tsx` (13.44 KB)
9. `src/components/reader/header/ReaderTopHeaderControlsRow.tsx` (13.11 KB)
10. `src/components/reader/inbox/ReaderInboxReplyCard.tsx` (13.02 KB)
11. `src/hooks/reader/useReaderInteraction.ts` (12.62 KB)
12. `src/components/reader/inbox/InboxThreadNode.tsx` (12.41 KB)
13. `src/components/reader/ReaderQuoteTooltip.tsx` (12.11 KB)
14. `src/components/reader/ReaderTopHeader.tsx` (11.90 KB)
15. `src/components/reader/ReaderInboxDrawer.tsx` (11.73 KB)

### Додаткове спостереження (`app-chrome`)
- `node_modules/tailwind-merge/dist/bundle-mjs.mjs` (55.32 KB rendered) потрапив у `app-chrome` (155.29 KB raw) — варто перенести у `vendor-misc` або перевірити імпорти в Етапі 2.

## 4. Аудит залежностей і шрифтів
- Видалено **19 невикористовуваних** пакетів `@fontsource/*` з `package.json`, залишено 5 активних із `src/styles/fonts.css`: `atkinson-hyperlegible-next`, `inter`, `jetbrains-mono`, `lexend`, `opendyslexic`.
- Видалено `terser` з `devDependencies`.
- `OpenDyslexic` (`115.28 KB + 120.35 KB` `.woff2`) **НЕ** превантажується в `dist/index.html` (`opendyslexicPreloaded: false`), завантажується лише при виборі користувачем.
- Статичний аудит (`static_deps_audit.mjs`, 387 файлів):
  - `@tauri-apps/plugin-os` і `@tauri-apps/plugin-shell` — **активно використовуються** в `src-tauri/Cargo.toml` (не чіпати).
  - `@tailwindcss/typography` та `long` — кандидати на перевірку в Етапі 2.
  - Нереференсовані файли в `src/` — лише 5 barrel-файлів `index.ts`.

## 5. Верифікація
- `npm run lint`: 0 помилок (968 попереджень `@typescript-eslint/no-explicit-any` до існуючого коду).
- `npm run test`: 12/12 файлів, 73/73 тестів пройдено.
- `npm run build`: успішно (`tsc && vite build`).
