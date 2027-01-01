# Звіт про виконання Етапу 6: Верифікація, офлайн-матриця тестів та заміри продуктивності

## Дата та статус
- **Статус:** Автоматизована верифікація та аудит бандлу завершено.
- **Версія:** `4.8.21`.
- **Повний знімок метрик:** `./stage6_final_snapshot.json`.

## Порівняння бандлу «до / після» (production `npm run build` з `oxc` + `lightningcss`)

| Метрика | База (до v6, без мініфікації) | Після Етапу 1 (мініфікація) | Після Етапу 2 (code splitting) | Фінал (Етап 6) | Зміна vs база |
| --- | ---: | ---: | ---: | ---: | ---: |
| Critical initial path (raw) | 3643.50 KB | 1823.26 KB | 1467.77 KB | **1476.05 KB** | **−59.5%** (−2167.45 KB) |
| Critical initial path (gzip) | 758.29 KB | 501.12 KB | 392.84 KB | **396.83 KB** | **−47.7%** (−361.46 KB) |
| Critical initial path (brotli) | — | 417.65 KB | 330.49 KB | **333.29 KB** | — |
| Увесь `dist/assets/` (raw) | 6095.76 KB | 3475.40 KB | 3478.61 KB | **3492.60 KB** | **−42.7%** (−2603.16 KB) |
| Увесь `dist/assets/` (gzip) | 1709.65 KB | 1345.58 KB | 1349.62 KB | **1356.21 KB** | **−20.7%** (−353.44 KB) |
| Увесь `dist/assets/` (brotli) | — | 1216.94 KB | 1224.34 KB | **1228.72 KB** | — |

### Ключові чанки (фінал, мініфікований `npm run build`)
| Чанк | Завантаження | Raw | Gzip | Brotli |
| --- | --- | ---: | ---: | ---: |
| `index-BbhqJ9bZ.js` | Critical | 425.72 KB | 110.98 KB | 89.60 KB |
| `app-shared-pkmmiqyG.js` | Critical | 253.85 KB | 76.24 KB | 64.41 KB |
| `vendor-react-D0yA8aeP.js` | Critical | 212.74 KB | 65.58 KB | 56.53 KB |
| `index-KwTrjnzG.css` | Critical | 213.71 KB | 31.61 KB | 23.56 KB |
| `vendor-motion-Dp7b_YLL.js` | Critical | 129.87 KB | 42.45 KB | 37.96 KB |
| `vendor-markdown-CbtQMkt5.js` | Critical | 83.83 KB | 27.91 KB | 25.14 KB |
| `app-chrome-C7iAIQFu.js` | Critical | 72.29 KB | 14.50 KB | 12.65 KB |
| `vendor-icons-C2YwCEtt.js` | Critical | 41.36 KB | 12.80 KB | 10.46 KB |
| `vendor-steem-DGATLneS.js` | **Lazy** | 333.83 KB | 99.85 KB | 79.37 KB |
| `vendor-exif-CKHrqCJl.js` | **Lazy** | 131.29 KB | 41.84 KB | 36.20 KB |
| `HiddenWalletModal-CYHQ3q9w.js` | **Lazy** | 94.30 KB | 19.46 KB | 16.79 KB |
| `Reader-F3s9FtdX.js` | **Lazy** | 69.33 KB | 17.80 KB | 15.77 KB |
| `SettingsModal-D4VU4tAr.js` | **Lazy** | 56.52 KB | 11.37 KB | 10.08 KB |
| `PublishModal-I3YdRF9R.js` | **Lazy** | 42.96 KB | 10.01 KB | 8.95 KB |
| `changelog-DfHtJzSm.js` | **Lazy** | 35.54 KB | 13.65 KB | 11.27 KB |
| `modals-editor-core-8btGqtOn.js` | **Lazy** | 32.54 KB | 7.34 KB | 6.54 KB |
| `vendor-fflate-B9QwBuv3.js` | **Lazy** | 30.86 KB | 11.78 KB | 10.58 KB |
| `KeysModal-CiYt0c5o.js` | **Lazy** | 22.80 KB | 4.76 KB | 4.21 KB |
| `modals-utility-H8Ff3OrJ.js` | **Lazy** | 19.30 KB | 4.91 KB | 4.38 KB |
| `vendor-tauri-DH-pjLZf.js` | **Lazy** | 17.83 KB | 4.86 KB | 4.30 KB |
| `VideoEmbedModal-BdY_LYts.js` | **Lazy** | 7.54 KB | 2.66 KB | 2.40 KB |
| `editorWorker-BKCGCY7H.js` | **Lazy** | 1.50 KB | 0.74 KB | 0.64 KB |

- `vendor-steem` (`dsteem`) у стартовому `modulepreload`: **`false`**.
- `changelog` (`APP_CHANGELOG`) у стартовому `modulepreload`: **`false`**.
- Примітка щодо Етапу 4: попередній промір `core` (3247 KB raw) було зроблено з немініфікованого preview-білду; реальний production `npm run build` дає суттєво компактніший прекеш нижче.

## Фінальний аудит `dist/precache-manifest.json` (production `npm run build`)
| Група | Файлів | Raw | Gzip | Brotli |
| --- | ---: | ---: | ---: | ---: |
| `core` (оболонка + редактор + офлайн-модалки) | 28 унікальних | 1690.79 KB | 485.07 KB | 416.22 KB |
| `fonts` (`Inter` + `JetBrains Mono`) | 12 | 198.65 KB | 198.85 KB | 198.55 KB |
| `offlineEditor` (включено в `core`) | 8 | 166.66 KB | 43.37 KB | 38.73 KB |
| `locales.uk` | 1 | 113.30 KB | 33.78 KB | 28.49 KB |
| `locales.en` | 1 | 71.36 KB | 25.86 KB | 22.39 KB |
| `locales.es` | 1 | 76.00 KB | 27.70 KB | 24.34 KB |
| `locales.ko` | 1 | 79.36 KB | 28.98 KB | 24.77 KB |

- Усі **53/53** посилання в `dist/precache-manifest.json` фізично існують у `dist/` (`missing: 0`).
- Усі **5/5** іконок у `dist/manifest.json` існують (`missing: 0`), `short_name: "Ultra Steem"` (11 символів), `display: "standalone"`.
- Синхронізація версій: `package.json` (`4.8.21`) === `dist/precache-manifest.json` (`4.8.21`) === `dist/sw.js` (`4.8.21`).
- Обов’язкова присутність/відсутність: `VideoEmbedModal` у `core` (`true`), `vendor-tauri` у `core` (`false`), `Reader` у `core` (`false`), `HiddenWalletModal` у `core` (`false`), `opendyslexic` у `fonts` (`false`).

## Автоматизовані та кросплатформні перевірки
- `npm run check` (`eslint . && vitest run && tsc && vite build`): **пройдено** (код `0`; 0 помилок ESLint, 911 попереджень; 12/12 тестових файлів, 73/73 тести; production build `2.58s`).
- `npm run check:tauri`: **пройдено** (усі версії Tauri npm/crates узгоджені).
- `node --check scripts/build-neu.js && node --check public/sw.js`: **пройдено**.
- `scripts/build-neu.js` `pwaFilesToRemove`: містить `'sw.js'`, `'manifest.json'`, `'manifest.webmanifest'`, `'registerSW.js'`, `'precache-manifest.json'`.
- Перевірка код-захистів `saveData` та `vite:preloadError`: підтверджено наявність `shouldSkipBackgroundPreload()` у всіх фонових прелоадах (`modalLoaders.ts`, `usePwaAndNotifications.ts`) і глобального обробника `vite:preloadError` із 15с-запобіжником у `src/main.tsx`.

## Що залишилося для ручної перевірки в реальному браузері
Оскільки збірковий контейнер не має інтерактивного Chromium GUI / Lighthouse, нижчеперелічені ручні сценарії **не фальсифікувались** і рекомендовані до прогону на реальному пристрої / у DevTools:
- Інтерактивний прогін Lighthouse (Mobile, Slow 4G, CPU 4x) для фіксації `LCP`, `TBT`, `CLS`, `INP`.
- Ручний сценарій встановлення PWA у чистому профілі Chromium / Android Chrome → Offline / Airplane Mode → створення чернетки, ZIP-експорт/імпорт, планування в чергу, повернення мережі та перевірка банера оновлення SW (`waiting` → `SKIP_WAITING`).
