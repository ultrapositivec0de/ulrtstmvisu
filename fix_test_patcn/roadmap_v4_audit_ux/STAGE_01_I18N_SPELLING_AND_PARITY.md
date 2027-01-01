# Етап 1: «Прописи», локалізація, плейсхолдери та очищення хардкоду

**Залежності:** —  
**Пріоритет:** Високий

---

## Мета етапу
Усунути всі виявлені невідповідності в текстових прописах (`src/locales/*`), виправити втрачені ключі перекладу, розсинхронізовані змінні `{var}` між 4 мовами (`uk`, `en`, `es`, `ko`) та прибрати хардкодні UI-рядки з компонентів.

---

## Детальний перелік завдань

### 1.1. Відновлення пропущених ключів і типобезпека
- [x] Додати відсутні ключі `copy` та `copySuccess` до всіх чотирьох словників: `src/locales/uk.ts`, `src/locales/en.ts`, `src/locales/es.ts`, `src/locales/ko.ts`.
- [x] У `src/components/wallet/accounts/AccountCreatorPanel.tsx` (рядки 40, 362, 367) замінити сигнатуру `t: (key: any) => string` на строгий тип `t: (key: TranslationKey) => string`, щоб TypeScript одразу виявляв неіснуючі ключі під час `tsc`.
- [x] Перевірити всі інші місця використання `(key: any)` у параметрах `t` і звузити їх до `TranslationKey`.

### 1.2. Синхронізація плейсхолдерів `{var}` у 4 локалях
- [x] **`uploadProgress`**: додати `{name}` у `en.ts`, `es.ts`, `ko.ts` за аналогією з `uk.ts` (`{current}`, `{total}`, `{name}`).
- [x] **`uploadComplete`**: додати `{total}` у `en.ts`, а також `{count}` і `{total}` у `es.ts` та `ko.ts`.
- [x] **`splitSuccess`**: повернути `{count}` у `es.ts` і `ko.ts` (наразі вони не відображають кількість частин).
- [x] **`confirmDeleteAccount`**: узгодити формат із `@` перед `{acc}` у `uk.ts` (`...акаунт @{acc}?`) відповідно до `en.ts`.

### 1.3. Орфографічний і термінологічний аудит `src/locales/uk.ts`
- [x] Уніфікувати написання **`прев'ю`** (виправити `"превью"` у ключі `previewError`).
- [x] Обрати єдиний стандарт написання **PIN** vs **ПІН** (або латиницею `PIN` у технічних термінах на кшталт `PIN-код`, або послідовно в усіх 36 ключах).
- [x] Замінити русизми/кальки:
  - 4 входження `"Невірний ..."` (рядки 769, 806, 1507, 1764) -> `"Неправильний ..."` або `"Хибний ..."`.
  - `excludeMutedAccounts`: `"Виключати приховані акаунти"` -> `"Не показувати приховані акаунти"` або `"Вилучати приховані акаунти"`.
- [x] Перевірити список із ~393 невикористаних ключів у `uk.ts` (виключивши динамічно формовані ключі на зразок `audioPreset_*`) — архівувати або видалити дійсно застарілі ключі, що залишилися після попередніх рефакторингів.

### 1.4. Винесення хардкодних UI-рядків у словники
- [x] **`src/components/reader/ReaderInboxDrawer.tsx`** (рядки 156, 159, 271–272): `"Login Required"`, `"Please login in the Vault or Enter your username to see replies."`, `'Loading...'`, `` `Load More (Current: ${inbox.length})` `` -> ключі локалізації з `{count}`.
- [x] **`src/components/reader/inbox/ReaderInboxReplyCard.tsx`** (рядки 99, 104, 170, 278, 297, 315, 326): `'New'`, `'Replied'`, `'Edit'`, `'Voted'`, `'Upvote'`, `'Quote & Reply'`, `'Reply'`, `` `Reply to @${reply.author}` `` -> синхронізовані ключі в усіх 4 мовах.
- [x] **`src/components/reader/feed/ReaderFeedInlineReply.tsx:114`**: замінити текст кнопки `Preview` на `t('preview')`.
- [x] **Інші UI-компоненти**:
  - `src/components/editor/TamedWidgetSettingsMenu.tsx:51` — замінити `title="Drag to reorder"` на `t('dragToReorder')`.
  - `src/components/modals/ImageLightboxModal.tsx:266–267` — перенести `"Download image"` у словники.
  - `src/components/modals/image-optimizer/ImageCropPreview.tsx:358` — `aria-label="Resize watermark"` перенести в словники.
  - `src/components/modals/image-optimizer/WatermarkControlsSection.tsx:249` — `aria-label="Clear"` замінити на ключ локалізації (`t('clear')`).
  - `src/components/header/HeaderMobileFormatMenu.tsx:118` — замінити `>Code<` на існуючий ключ перекладу.
  - `src/components/wallet/dex/SteemDexPanel.tsx:295`, `src/components/wallet/delegations/WalletDelegationsPanel.tsx:138`, `src/components/audio/AudioControlWidget.tsx:163` — перенести підписи/плейсхолдери (`Fill-or-Kill`, `SP amount`, `Web Audio Synth` якщо UI-мітка) у словники або явно позначити як технічні назви там, де це доречно.

---

## Критерії приймання
1. `src/locales/locales.test.ts` розширено перевіркою:
   - ідентичності множин `{var}` плейсхолдерів для кожного ключа у всіх 4 мовах;
   - відсутності викликів `t('...')` із неіснуючим ключем (статичний скан або типізована перевірка).
2. `npm test`, `npm run lint`, `npm run build` завершуються без помилок.
