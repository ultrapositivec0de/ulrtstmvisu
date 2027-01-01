// @vitest-environment node
import fs from 'node:fs';
import path from 'node:path';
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

function extractPlaceholders(value: string): string[] {
  const matches = value.match(/\{([a-zA-Z0-9_]+)\}/g) || [];
  return Array.from(new Set(matches)).sort();
}

function walkSourceFiles(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (['node_modules', 'dist', '.git', 'locales'].includes(entry.name)) continue;
      walkSourceFiles(full, out);
    } else if (
      (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx')) &&
      !entry.name.endsWith('.test.ts') &&
      !entry.name.endsWith('.test.tsx') &&
      !entry.name.endsWith('.bak')
    ) {
      out.push(full);
    }
  }
  return out;
}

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

  it('keeps identical {var} placeholder sets across uk, en, es, and ko', () => {
    const mismatches: Array<{ key: string; lang: string; expected: string[]; actual: string[] }> = [];

    for (const key of baseKeys) {
      const expected = extractPlaceholders(uk[key as keyof typeof uk]);
      for (const code of ['en', 'es', 'ko']) {
        const actual = extractPlaceholders(locales[code][key] || '');
        if (JSON.stringify(expected) !== JSON.stringify(actual)) {
          mismatches.push({ key, lang: code, expected, actual });
        }
      }
    }

    expect(mismatches).toEqual([]);
  });

  it('enforces Ukrainian orthography and consistent terminology in uk.ts', () => {
    expect(uk.previewError).toContain("прев'ю");
    expect(uk.confirmDeleteAccount).toContain('@{acc}');

    const ukEntries = Object.entries(uk);
    expect(ukEntries.filter(([, v]) => /превью/i.test(v))).toEqual([]);
    expect(ukEntries.filter(([, v]) => /ПІН/.test(v))).toEqual([]);
    expect(ukEntries.filter(([, v]) => /невірн/i.test(v))).toEqual([]);
    expect(uk.excludeMutedAccounts).not.toContain('Виключати');
  });

  it('has no static t(...) or getTranslation(..., key) calls with missing keys in src/', () => {
    const srcDir = path.resolve(process.cwd(), 'src');
    const files = walkSourceFiles(srcDir);
    const missing: Array<{ file: string; key: string }> = [];

    const tCallRe = /\b(?:t|getCurrentTranslation)\(\s*['"]([a-zA-Z0-9_-]+)['"]/g;
    const getTransRe = /\bgetTranslation\([^,]+,\s*['"]([a-zA-Z0-9_-]+)['"]/g;

    for (const file of files) {
      const text = fs.readFileSync(file, 'utf8');
      for (const re of [tCallRe, getTransRe]) {
        re.lastIndex = 0;
        let match: RegExpExecArray | null;
        while ((match = re.exec(text)) !== null) {
          const key = match[1];
          if (!(key in uk)) {
            missing.push({ file: path.relative(process.cwd(), file), key });
          }
        }
      }
    }

    expect(missing).toEqual([]);
  });
});
