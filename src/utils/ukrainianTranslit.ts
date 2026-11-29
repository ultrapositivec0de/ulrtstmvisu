/**
 * Офіційна українська транслітерація кирилиці латиницею відповідно до
 * Постанови Кабінету Міністрів України № 55 від 27 січня 2010 р.
 * «Про впорядкування транслітерації українського алфавіту латиницею»
 * (стандарт Державної міграційної служби України, чинний станом на 2026 рік).
 *
 * Використовується виключно українська абетка (33 літери).
 */

const UKR_WORD_INITIAL_MAP: Record<string, string> = {
  'є': 'ye',
  'ї': 'yi',
  'й': 'y',
  'ю': 'yu',
  'я': 'ya',
  'Є': 'Ye',
  'Ї': 'Yi',
  'Й': 'Y',
  'Ю': 'Yu',
  'Я': 'Ya',
};

const UKR_NON_INITIAL_MAP: Record<string, string> = {
  'є': 'ie',
  'ї': 'i',
  'й': 'i',
  'ю': 'iu',
  'я': 'ia',
  'Є': 'Ie',
  'Ї': 'I',
  'Й': 'I',
  'Ю': 'Iu',
  'Я': 'Ia',
};

const UKR_BASE_MAP: Record<string, string> = {
  'а': 'a',
  'б': 'b',
  'в': 'v',
  'г': 'h',
  'ґ': 'g',
  'д': 'd',
  'е': 'e',
  'ж': 'zh',
  'з': 'z',
  'и': 'y',
  'і': 'i',
  'к': 'k',
  'л': 'l',
  'м': 'm',
  'н': 'n',
  'о': 'o',
  'п': 'p',
  'р': 'r',
  'с': 's',
  'т': 't',
  'у': 'u',
  'ф': 'f',
  'х': 'kh',
  'ц': 'ts',
  'ч': 'ch',
  'ш': 'sh',
  'щ': 'shch',
  'ь': '',
  'А': 'A',
  'Б': 'B',
  'В': 'V',
  'Г': 'H',
  'Ґ': 'G',
  'Д': 'D',
  'Е': 'E',
  'Ж': 'Zh',
  'З': 'Z',
  'И': 'Y',
  'І': 'I',
  'К': 'K',
  'Л': 'L',
  'М': 'M',
  'Н': 'N',
  'О': 'O',
  'П': 'P',
  'Р': 'R',
  'С': 'S',
  'Т': 'T',
  'У': 'U',
  'Ф': 'F',
  'Х': 'Kh',
  'Ц': 'Ts',
  'Ч': 'Ch',
  'Ш': 'Sh',
  'Щ': 'Shch',
  'Ь': '',
};

const WORD_CHAR_RE = /^[а-щьюяіїєґА-ЩЬЮЯІЇЄҐa-zA-Z0-9]$/;
const APOSTROPHE_RE = /^['’ʼʹ]$/;

/**
 * Транслітерує текст з української кирилиці на латиницю за офіційними правилами ДМСУ / КМУ № 55:
 * - буквосполучення «зг» -> «zgh» («Зг» -> «Zgh»);
 * - «є», «ї», «й», «ю», «я» на початку слова -> «ye», «yi», «y», «yu», «ya»;
 * - «є», «ї», «й», «ю», «я» в інших позиціях (зокрема після внутрішнього апострофа) -> «ie», «i», «i», «iu», «ia»;
 * - «ь» та апостроф не відтворюються.
 */
export function transliterateUkrainian(input: string): string {
  if (!input) return '';

  const text = input.normalize('NFC');
  let result = '';
  let inWord = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];

    // Внутрішній апостроф не розриває слово, щоб «я/ю/є/ї» після нього передавались як ia/iu/ie/i
    if (APOSTROPHE_RE.test(ch)) {
      continue;
    }

    // Спеціальне правило для буквосполучення «зг» -> «zgh»
    if (ch === 'з' || ch === 'З') {
      const next = text[i + 1];
      if (next === 'г' || next === 'Г') {
        result += ch === 'З' ? 'Zgh' : 'zgh';
        inWord = true;
        i++;
        continue;
      }
    }

    const mapped = inWord
      ? (UKR_NON_INITIAL_MAP[ch] ?? UKR_BASE_MAP[ch])
      : (UKR_WORD_INITIAL_MAP[ch] ?? UKR_BASE_MAP[ch]);

    if (mapped !== undefined) {
      result += mapped;
      inWord = true;
      continue;
    }

    result += ch;
    inWord = WORD_CHAR_RE.test(ch);
  }

  return result;
}
