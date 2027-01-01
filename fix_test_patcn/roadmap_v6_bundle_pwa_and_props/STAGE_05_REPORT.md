# Звіт про виконання Етапу 5: Розв’язання пропсів у модал-хостах та декомпозиція

## Дата та статус
- **Статус:** Завершено та верифіковано (`npm run test`, `compile_applet`, `lint_applet`).
- **Версія:** `4.8.21`.

## Виконані зміни
1. **Ліниво монтовані Bridge-компоненти (`src/components/modals/bridges/`)**:
   - `types.ts` (15 рядків): тип `VaultSecretsProps` — єдині поля, які свідомо залишаються поза глобальними UI-сторами (`vaultPin`, `setVaultPin`, `initVault`, `pexelsApiKey`, `setPexelsApiKey`, `pixabayApiKey`, `setPixabayApiKey`, `unsplashAccessKey`, `setUnsplashAccessKey`).
   - `CoreModalBridges.tsx` (307 рядків): `UnlockPinModalBridge`, `KeysModalBridge`, `PublishModalBridge`, `SettingsModalBridge`, `PwaFloatingBannerBridge`.
   - `ContentModalBridges.tsx` (199 рядків): `TemplatesModalBridge`, `SplitPostModalBridge`, `DraftsModalBridge`, `MentionsModalBridge`, `QueueModalBridge`, `TableImportModalBridge`, `VideoEmbedModalBridge`.
   - `UtilityModalBridges.tsx` (145 рядків): `TagPresetsModalBridge`, `TagGroupsModalBridge`, `QuickStyleMenuBridge`, `AboutModalBridge`, `HiddenWalletModalBridge`.
   - `index.ts` (24 рядки): barrel-експорт мостів.
   - Кожен Bridge монтується **лише** при відкритті відповідної модалки (`activeModal === '...'` або `isSMenuOpen`), самостійно підписується на потрібні селектори Zustand і гілки `useWorkspaceContext()`.

2. **Радикальне спрощення модал-хостів**:
   - `src/components/modals/AppModalsHost.tsx`: **210 → 67 рядків** (мемоізовані лише 8 полів `vaultSecrets` + `tableSelector` + `typingSound`).
   - `src/components/modals/AppModals.tsx`: **455 → 82 рядки** (з 25 підписок на стори залишилися лише `activeModal` і `setActiveModal`, обгорнутий у `React.memo`).
   - `src/components/modals/SecondaryModalsSection.tsx`: **353 → 130 рядків** (з 60+ пропсів та 18 підписок залишився єдиний проп `lastActiveModalRef` і 3 селектори `activeModal`/`isSMenuOpen`/`setIsSMenuOpen`, обгорнутий у `React.memo`).
   - Під час набору тексту, зміни теми, чернеток, зображень, черги чи тегів `AppModals` і `SecondaryModalsSection` не перерендерюються, а закриті модалки взагалі не мають активних підписок.

3. **Декомпозиція `src/services/securityService.ts` зі збереженням крипто-ізоляції**:
   - `src/services/security/vaultCrypto.ts` (187 рядків): чисті крипто-утиліти Web Crypto (PBKDF2 600 000 ітерацій, AES-GCM 256, Base64), типи `WrappedMasterKey`, `VaultAccount`, `EncryptedPayload` та ключі сховища Posting-сейфа. Жодних спільних імпортів чи матеріалу ключів з `activeVaultService.ts`.
   - `src/services/security/vaultApiKeys.ts` (80 рядків): робота із зашифрованими API-ключами в IndexedDB через адаптер `VaultCipherAdapter`.
   - `src/services/securityService.ts`: **518 → 344 рядки**, повністю збережено публічний API та додано приватний хелпер `getDecryptedWif()` для усунення дублювання у 6 методах підпису/трансляції.

## Порівняння розміру файлів (рядків)
| Файл | Було | Стало |
| --- | ---: | ---: |
| `src/services/securityService.ts` | 518 | 344 |
| `src/components/modals/AppModals.tsx` | 455 | 82 |
| `src/components/modals/AppModalsHost.tsx` | 210 | 67 |
| `src/components/modals/SecondaryModalsSection.tsx` | 353 | 130 |

## Результати верифікації
- `npm run test`: **12/12 файлів, 73/73 тести пройдено** (включно з `activeVaultService.test.ts`, `securityAndRender.test.ts`, `appSmoke.test.tsx`).
- `compile_applet` (`tsc && vite build`): **успішно**.
- `lint_applet`: **0 помилок** (911 попереджень — **на 63 попередження менше**, ніж до рефакторингу).
- `dist/precache-manifest.json`: без регресій (`core`: 29 записів, `fonts`: 12, `offlineEditor`: 8, `VideoEmbedModal` у `core`, без `vendor-tauri`/`Reader`/`HiddenWalletModal`).

> Примітка щодо ручної перевірки в React DevTools Profiler: підсумковий профайлінг та наскрізна матриця перевірок заплановані в Етапі 6.
