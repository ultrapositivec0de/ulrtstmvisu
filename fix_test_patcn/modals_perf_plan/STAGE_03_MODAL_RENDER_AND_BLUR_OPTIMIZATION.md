# Етап 3: Оптимізація рендеру `AppModals`, `BaseModal` та reflow

**Файли до зміни**:
- `src/components/modals/BaseModal.tsx`
- `src/components/modals/AppModals.tsx`
- `src/components/modals/AppModalsHost.tsx`

---

## 1. Опис проблеми
1. **Синхронний reflow під час відкриття будь-якого `BaseModal`** (`BaseModal.tsx:82-108`):
   - На кожне відкриття модалки виконується `activeEl.blur()` та `window.scrollTo(0, 0)`, а також вішаються пасивні слухачі `scroll` / `focusin`.
   - На десктопах (де вікно вже в позиції `0, 0` і віртуальної клавіатури немає) примусовий `blur()` + `scrollTo(0, 0)` разом із читанням `window.scrollY` спричиняє зайвий layout reflow прямо в першому кадрі відкриття.
2. **Зайве перемальовування `AppModals` (934 рядки)**:
   - `AppModals` не обгорнутий у `React.memo`, а отримує десятки пропсів із батьківського дерева — коли `activeModal === null`, зміни unrelated станів редактора/банера все одно проходять крізь усе тіло компонента.
3. **Залежність від `performanceMode` у CSS/анімаціях**:
   - `reducedMotion="always"` **не** є причиною лагів (навпаки, він вимикає зайві анімації).
   - Але коли користувач вимикає `performanceMode`, у `AppModals.tsx:872` та `AppModalsHost.tsx:139` залишаються `backdrop-blur-md` і `shadow-2xl`, а в `BaseModal` — `transition={{ duration: 0.18 }}` зі зміною `scale`/`y`. На слабких GPU / WebKitGTK це створює відчутну затримку кадрів.
4. **Безпечні `pointer-events` під час виходу модалки**:
   - При закритті модалки з `AnimatePresence` (коли `performanceMode === false`) шар backdrop може перехоплювати клік протягом `150ms` exit-анімації, якщо йому не вимкнути `pointer-events` під час виходу.

---

## 2. План реалізації
1. **Оптимізувати `useEffect` у `BaseModal.tsx`**:
   - Викликати `window.scrollTo(0, 0)` лише тоді, коли `window.scrollY !== 0 || window.scrollX !== 0`.
   - Викликати `activeEl.blur()` лише на мобільних/сенсорних екранах або коли фокус дійсно перебуває в редагованому полі (`isContentEditable` / `#main-editor`), і за можливості в `requestAnimationFrame`, щоб сама картка модалки з'явилася в першому ж кадрі.
   - Додати `pointerEvents: 'none'` на backdrop у стані `exit` (або в `motion.div` при `exit`), щоб швидкі повторні кліки одразу проходили до робочої області.
2. **Мемоізація та розвантаження `AppModals`**:
   - Обгорнути `AppModals` у `React.memo`.
   - Якщо `activeModal === null` і банер PWA не показується — гарантувати мінімальну роботу під час рендеру.
3. **Охайний аудит `backdrop-blur` та `duration`**:
   - Залишити `MotionConfig reducedMotion={(effectivePerf || lowGpuMode) ? 'always' : 'user'}` без змін (він корисний!).
   - Перевірити, щоб `backdrop-blur-md` у плаваючих тостах та PWA-банері використовував `backdrop-blur-dynamic` (який коректно вимикається через CSS-змінну `--backdrop-filter-val`).
   - Для `BaseModal` у звичайному режимі скоротити exit-анімацію до `0.1–0.12s`, щоб відчуття відгуку було гострішим.

---

## 3. Критерії готовності
- Немає зайвих layout reflow у першому кадрі відкриття `BaseModal`.
- Кліки одразу після закриття модалки не «ковтаються» невидимим backdrop.
- `AppModals` не перемальовується даремно під час введення тексту в редакторі.
- Режим `reducedMotion` залишається коректно підключеним для продуктивності й доступності.
