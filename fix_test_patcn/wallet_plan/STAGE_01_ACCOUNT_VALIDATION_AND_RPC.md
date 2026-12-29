# Етап 1: Валідація дійсних нікнеймів Steem і перевірка в блокчейні

**Статус**: [x] Виконано  
**Файли до зміни**:
- `src/services/steem/activeWalletService.ts`
- `src/components/wallet/ops/WalletTransfersAndSpTab.tsx`
- `src/components/wallet/accounts/AccountCreatorPanel.tsx`
- `src/components/wallet/HiddenWalletKeychainPanel.tsx`

---

## 1. Мета та опис проблеми
1. **Проблема з регулярним виразом**:
   - Функція `isValidSteemAccountFormat` у `src/services/steem/activeWalletService.ts` зараз містить спрощений патерн:
     ```ts
     /^[a-z][a-z0-9-]{1,14}[a-z0-9]$/
     ```
     Він повністю забороняє символ крапки (`.`), через що відхиляє абсолютно валідні системні та субакаунти Steem (наприклад: `steem.dao`, `community.name`, `steem-plus.app` тощо).
2. **Проблема з перевіркою існування на ноді (`checkAccountExists`)**:
   - Метод використовує `condenser_api.lookup_accounts [clean, 1]`, який здійснює алфавітний префіксний пошук. Якщо повертається суміжний акаунт або ім'я не збігається з першим у вибірці, або якщо попередньо не пройшов регулярний вираз, інтерфейс показує помилку «не знайдено» (`walletErrAccountNotFound`), хоча акаунт реально існує на блокчейні.

---

## 2. Канонічні правила Steem/Graphene для імен акаунтів
1. Загальна довжина імені: від 3 до 16 символів.
2. Дозволені символи: тільки малі літери `a-z`, цифри `0-9`, дефіси `-` та крапки `.`.
3. Сегментація:
   - Ім'я може містити один або кілька сегментів, розділених однією крапкою `.`.
   - Кожен окремий сегмент:
     - Має починатися з літери `[a-z]`;
     - Має закінчуватися літерою або цифрою `[a-z0-9]`;
     - Має містити щонайменше 3 символи;
     - Не може містити подвійних дефісів `--`.
   - Заборонені подвійні крапки `..`, дефіс поряд з крапкою `.-` чи `-.`, а також крапка або дефіс на початку/в кінці всього рядка.

---

## 3. План реалізації
1. **Оновлення `isValidSteemAccountFormat`**:
   - Реалізувати сегментну перевірку за стандартом Steem.
2. **Оновлення `checkAccountExists`**:
   - Замінити `lookup_accounts` на `condenser_api.get_accounts [[clean]]`.
   - Перевіряти наявність точного збігу: `Array.isArray(res) && res.length > 0 && cleanAccountName(res[0]?.name) === clean`.
3. **Перевірка в усіх формах операцій гаманця**:
   - Переказ коштів (`WalletTransfersAndSpTab.tsx`: Transfer STEEM/SBD);
   - Power Up на чужий нікнейм;
   - Делегування Steem Power (`WalletTransfersAndSpTab.tsx`);
   - Додавання акаунтів у `HiddenWalletKeychainPanel.tsx`.

---

## 4. Чекліст виконання етапу
- [x] Оновлено функцію `isValidSteemAccountFormat` у `activeWalletService.ts`.
- [x] Переведено `checkAccountExists` на `condenser_api.get_accounts`.
- [x] Перевірено роботу живого валідатора (дебаунс 350мс) у формах гаманця.
- [x] Створено автономний діагностичний тест перевірки акаунтів з крапками в `./fix_test_patcn/`.
