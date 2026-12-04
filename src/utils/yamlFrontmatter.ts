import { Beneficiary } from '../types';

export interface YamlFrontmatterMeta {
  title?: string;
  tags?: string[];
  permlink?: string;
  beneficiaries?: Beneficiary[];
  canonical?: string;
  image?: string;
}

export interface ParsedMarkdownDocument {
  meta: YamlFrontmatterMeta;
  body: string;
  hasFrontmatter: boolean;
}

function unquoteYamlScalar(raw: string): string {
  const trimmed = raw.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    const inner = trimmed.slice(1, -1);
    return trimmed.startsWith('"')
      ? inner.replace(/\\"/g, '"').replace(/\\\\/g, '\\')
      : inner.replace(/''/g, "'");
  }
  return trimmed;
}

function quoteYamlScalar(value: string): string {
  const clean = value.replace(/\r?\n/g, ' ').trim();
  if (!clean) return '""';
  const needsQuotes =
    /[:#{}[\],&*!|>'"%@`]/.test(clean) ||
    clean.startsWith('-') ||
    clean.startsWith('?') ||
    /^(true|false|null|~|\d+(\.\d+)?)$/i.test(clean);
  if (!needsQuotes) return clean;
  return `"${clean.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

function parseInlineArray(raw: string): string[] {
  const trimmed = raw.trim();
  if (!trimmed.startsWith('[') || !trimmed.endsWith(']')) {
    return trimmed
      .split(/[\s,]+/)
      .map((item) => unquoteYamlScalar(item).replace(/^#/, '').trim())
      .filter(Boolean);
  }
  const inner = trimmed.slice(1, -1).trim();
  if (!inner) return [];
  return inner
    .split(',')
    .map((item) => unquoteYamlScalar(item).replace(/^#/, '').trim())
    .filter(Boolean);
}

function parseBeneficiaryInlineObject(raw: string): Beneficiary | null {
  const accountMatch = raw.match(/account\s*:\s*([^,}]+)/i);
  const weightMatch = raw.match(/weight\s*:\s*([0-9.]+)/i);
  if (!accountMatch) return null;
  const account = unquoteYamlScalar(accountMatch[1]).replace(/^@/, '').toLowerCase();
  const weight = weightMatch ? Number(weightMatch[1]) : 0;
  if (!account || !Number.isFinite(weight) || weight <= 0) return null;
  return { account, weight };
}

export function extractFirstImageFromMarkdown(markdown: string): string | undefined {
  const mdMatch = (markdown || '').match(/!\[[^\]]*\]\(\s*<?([^\s)>"]+)>?/);
  if (mdMatch?.[1]) return mdMatch[1].trim();
  const htmlMatch = (markdown || '').match(/<img[^>]+src=["']([^"']+)["']/i);
  if (htmlMatch?.[1]) return htmlMatch[1].trim();
  return undefined;
}

/**
 * Parses a leading `--- ... ---` YAML frontmatter block cleanly without external dependencies.
 */
export function parseYamlFrontmatter(raw: string): ParsedMarkdownDocument {
  const normalized = (raw || '').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  const lines = normalized.split('\n');

  if (lines[0]?.trim() !== '---') {
    return { meta: {}, body: normalized, hasFrontmatter: false };
  }

  let endIdx = -1;
  for (let i = 1; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (trimmed === '---' || trimmed === '...') {
      endIdx = i;
      break;
    }
  }

  if (endIdx === -1) {
    return { meta: {}, body: normalized, hasFrontmatter: false };
  }

  const yamlLines = lines.slice(1, endIdx);
  const body = lines.slice(endIdx + 1).join('\n').replace(/^\n+/, '');
  const meta: YamlFrontmatterMeta = {};

  let currentKey: string | null = null;
  let pendingBeneficiary: Partial<Beneficiary> | null = null;

  const flushPendingBeneficiary = () => {
    if (
      pendingBeneficiary &&
      pendingBeneficiary.account &&
      typeof pendingBeneficiary.weight === 'number' &&
      pendingBeneficiary.weight > 0
    ) {
      meta.beneficiaries = meta.beneficiaries || [];
      meta.beneficiaries.push({
        account: pendingBeneficiary.account,
        weight: pendingBeneficiary.weight,
      });
    }
    pendingBeneficiary = null;
  };

  for (let i = 0; i < yamlLines.length; i++) {
    const line = yamlLines[i];
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    // List item under currentKey
    if (trimmed.startsWith('- ') && currentKey) {
      const itemRaw = trimmed.slice(2).trim();
      if (currentKey === 'tags') {
        meta.tags = meta.tags || [];
        const cleanTag = unquoteYamlScalar(itemRaw).replace(/^#/, '').toLowerCase();
        if (cleanTag) meta.tags.push(cleanTag);
      } else if (currentKey === 'beneficiaries') {
        flushPendingBeneficiary();
        if (itemRaw.startsWith('{')) {
          const parsedObj = parseBeneficiaryInlineObject(itemRaw);
          if (parsedObj) {
            meta.beneficiaries = meta.beneficiaries || [];
            meta.beneficiaries.push(parsedObj);
          }
        } else if (itemRaw.includes(':')) {
          const [subKeyRaw, ...subValParts] = itemRaw.split(':');
          const subKey = subKeyRaw.trim().toLowerCase();
          const subVal = unquoteYamlScalar(subValParts.join(':'));
          if (subKey === 'account') {
            pendingBeneficiary = { account: subVal.replace(/^@/, '').toLowerCase() };
          } else if (subKey === 'weight') {
            pendingBeneficiary = { weight: Number(subVal) };
          } else {
            // Supports shorthand `- username: 10`
            const weight = Number(subVal);
            if (Number.isFinite(weight) && weight > 0) {
              meta.beneficiaries = meta.beneficiaries || [];
              meta.beneficiaries.push({
                account: subKey.replace(/^@/, '').toLowerCase(),
                weight,
              });
            }
          }
        }
      }
      continue;
    }

    // Nested property for multi-line beneficiary object (`  weight: 10`)
    if (/^\s{2,}/.test(line) && currentKey === 'beneficiaries' && trimmed.includes(':')) {
      const [subKeyRaw, ...subValParts] = trimmed.split(':');
      const subKey = subKeyRaw.trim().toLowerCase();
      const subVal = unquoteYamlScalar(subValParts.join(':'));
      pendingBeneficiary = pendingBeneficiary || {};
      if (subKey === 'account') {
        pendingBeneficiary.account = subVal.replace(/^@/, '').toLowerCase();
      } else if (subKey === 'weight') {
        pendingBeneficiary.weight = Number(subVal);
      }
      continue;
    }

    const colonIndex = trimmed.indexOf(':');
    if (colonIndex === -1) continue;

    flushPendingBeneficiary();
    const key = trimmed.slice(0, colonIndex).trim().toLowerCase();
    const valRaw = trimmed.slice(colonIndex + 1).trim();
    currentKey = key;

    if (!valRaw) continue;

    if (key === 'title') {
      meta.title = unquoteYamlScalar(valRaw);
    } else if (key === 'permlink' || key === 'slug') {
      meta.permlink = unquoteYamlScalar(valRaw);
    } else if (key === 'canonical' || key === 'canonical_url') {
      meta.canonical = unquoteYamlScalar(valRaw);
    } else if (key === 'image' || key === 'cover') {
      meta.image = unquoteYamlScalar(valRaw);
    } else if (key === 'tags') {
      meta.tags = parseInlineArray(valRaw).map((t) => t.toLowerCase());
    }
  }

  flushPendingBeneficiary();

  if (meta.tags) {
    meta.tags = Array.from(new Set(meta.tags.filter(Boolean)));
  }

  return { meta, body, hasFrontmatter: true };
}

/**
 * Parses Markdown supporting YAML Frontmatter first, with graceful fallback to legacy footer tags.
 */
export function parseMarkdownDocument(raw: string): ParsedMarkdownDocument {
  const yamlParsed = parseYamlFrontmatter(raw);
  if (yamlParsed.hasFrontmatter) {
    return yamlParsed;
  }

  // Backward-compatible legacy footer support: `\n---\n- **Tags**: foo bar`
  const legacyFooterRegex = /\n+---\n+- \*\*Tags\*\*:\s*([^\n]+)(?:\n- \*\*Category\*\*:\s*([^\n]*))?\s*$/i;
  const legacyMatch = yamlParsed.body.match(legacyFooterRegex);
  if (legacyMatch) {
    const rawTags = legacyMatch[1]?.trim() || '';
    const tags = rawTags
      .split(/[\s,]+/)
      .map((t) => t.trim().replace(/^#/, '').toLowerCase())
      .filter(Boolean);
    const cleanedBody = yamlParsed.body.replace(legacyFooterRegex, '').trimEnd();
    return {
      meta: { tags: Array.from(new Set(tags)) },
      body: cleanedBody,
      hasFrontmatter: false,
    };
  }

  return yamlParsed;
}

/**
 * Serializes metadata & Markdown body into Obsidian/Logseq-compatible YAML frontmatter.
 */
export function serializeYamlFrontmatter(
  meta: YamlFrontmatterMeta,
  body: string
): string {
  const yamlLines: string[] = [];
  const cleanTitle = meta.title?.trim();
  const cleanTags = (meta.tags || [])
    .map((t) => t.trim().replace(/^#/, '').toLowerCase())
    .filter(Boolean);
  const cleanPermlink = meta.permlink?.trim();
  const cleanCanonical = meta.canonical?.trim();
  const cleanImage = meta.image?.trim() || extractFirstImageFromMarkdown(body);
  const cleanBeneficiaries = (meta.beneficiaries || []).filter(
    (b) => b.account?.trim() && Number.isFinite(b.weight) && b.weight > 0
  );

  if (cleanTitle) {
    yamlLines.push(`title: ${quoteYamlScalar(cleanTitle)}`);
  }

  if (cleanTags.length > 0) {
    yamlLines.push('tags:');
    cleanTags.forEach((tag) => {
      yamlLines.push(`  - ${quoteYamlScalar(tag)}`);
    });
  }

  if (cleanPermlink) {
    yamlLines.push(`permlink: ${quoteYamlScalar(cleanPermlink)}`);
  }

  if (cleanCanonical) {
    yamlLines.push(`canonical: ${quoteYamlScalar(cleanCanonical)}`);
  }

  if (cleanImage) {
    yamlLines.push(`image: ${quoteYamlScalar(cleanImage)}`);
  }

  if (cleanBeneficiaries.length > 0) {
    yamlLines.push('beneficiaries:');
    cleanBeneficiaries.forEach((b) => {
      yamlLines.push(`  - account: ${quoteYamlScalar(b.account.replace(/^@/, '').toLowerCase())}`);
      yamlLines.push(`    weight: ${b.weight}`);
    });
  }

  const normalizedBody = (body || '').replace(/\r\n/g, '\n').replace(/^\n+/, '');
  if (yamlLines.length === 0) {
    return normalizedBody.endsWith('\n') ? normalizedBody : `${normalizedBody}\n`;
  }

  const output = `---\n${yamlLines.join('\n')}\n---\n\n${normalizedBody}`;
  return output.endsWith('\n') ? output : `${output}\n`;
}
