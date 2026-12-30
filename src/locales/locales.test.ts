// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { translations as en } from './en';
import { translations as es } from './es';
import { translations as ko } from './ko';
import { translations as uk } from './uk';

const locales: Record<string, Record<string, string>> = {
  uk,
  en,
  es,
  ko,
};

describe('locale parity', () => {
  const baseKeys = Object.keys(uk).sort();

  it('keeps identical key sets across uk, en, es, and ko', () => {
    for (const [code, dict] of Object.entries(locales)) {
      const keys = Object.keys(dict).sort();
      const missing = baseKeys.filter((k) => !(k in dict));
      const extra = keys.filter((k) => !(k in uk));

      expect(missing, `Missing keys in ${code}`).toEqual([]);
      expect(extra, `Extra keys in ${code}`).toEqual([]);
    }
  });

  it('contains no empty or whitespace-only translation strings', () => {
    for (const [code, dict] of Object.entries(locales)) {
      const emptyKeys = Object.entries(dict)
        .filter(([, value]) => typeof value !== 'string' || value.trim().length === 0)
        .map(([key]) => key);

      expect(emptyKeys, `Empty values in ${code}`).toEqual([]);
    }
  });
});
