# Етап 5: Розв’язання пропсів у модал-хостах та декомпозиція

## Мета
Усунути залишкову передачу гігантського об’єкта `modalsProps` (100+ полів) через `AppModalsHost.tsx` → `AppModals.tsx` → `SecondaryModalsSection.tsx`, прибрати зайві ре-рендери закритих модалок і повернути великі модулі в межі орієнтира 350–400 рядків з `AGENTS.md`.

## Поточний стан
- У `src/store/` уже є **23** доменні Zustand-стори, але `AppModalsHost.tsx` досі формує монолітний `useMemo<AppModalsProps>`.
- Приклад вдалого патерну вже є: `PublishModalBridge` у `src/components/modals/AppModals.tsx`.
- Файли понад м’який ліміт 350–400 рядків:
  - `src/services/securityService.ts` (507 рядків).
  - `src/components/modals/AppModals.tsx` (453 рядки).

## Задачі
1. **Заміряти базові ре-рендери**
   - У React DevTools Profiler перевірити, скільки разів перерендерюються `AppModalsHost`, `AppModals` і `SecondaryModalsSection` під час набору тексту в редакторі, зміни теми, додавання тегів і відкриття модалок.
2. **Рендерити Bridge-компонент лише коли модалка реально відкрита**
   - Винести обгортки для кожної важкої модалки (`SettingsModalBridge`, `KeysModalBridge`, `DraftsModalBridge`, `TemplatesModalBridge`, `QueueModalBridge`, `QuickStyleMenuBridge` тощо) у `src/components/modals/bridges/`.
   - Кожен Bridge монтується **лише** при `activeModal === '...'` (або `isSMenuOpen`), сам підписується на потрібні селектори Zustand і потрібну гілку `useWorkspaceContext()`.
   - Завдяки цьому зміна `drafts`, `images`, `queue` чи `editorFont` перестає перерендерювати `AppModals` та інші модалки.
3. **Скоротити `AppModalsProps` до мінімуму**
   - Залишити в пропсах `AppModals` лише те, що принципово не кладеться в глобальний UI-стор: секрети/посилання на методи сейфа (`vaultPin`, `setVaultPin`, `initVault`, API-ключі медіастоків).
   - Спростити `SecondaryModalsSection.tsx` і `AppModalsHost.tsx`, прибравши десятки прокинутих пропсів.
4. **Декомпонувати `src/services/securityService.ts` (507 рядків)**
   - Разом із лінивим завантаженням `dsteem` (Етап 2) виокремити чисті крипто-утиліти (Web Crypto PBKDF2/AES-GCM, Base64, робота з ключами) у `src/services/security/vaultCrypto.ts` та роботу зі сховищем API-ключів, не порушуючи суворе розділення сейфів із `AGENTS.md` (жодного спільного матеріалу ключів з `activeVaultService.ts`!).
5. **Очистити `AppModals.tsx` (< 250 рядків)**
   - Після винесення Bridge-компонентів і видалення проміжних пропсів переконатися, що кожен файл у `src/components/modals/` читається легко й не перевищує 350–400 рядків.

## Критерії готовності
- [x] `AppModalsHost` / `AppModals` не викликають каскадних ре-рендерів під час набору тексту або зміни непов’язаних полів.
- [x] `AppModals.tsx` і `securityService.ts` <= 350–400 рядків.
- [x] Секрети (`vaultPin`, API-ключі) не потрапили у глобальні UI-стори; розділення Posting/Active сейфів повністю збережене.
- [x] Усі наявні тести (`npm run test`) проходять без змін контрактів безпеки.
