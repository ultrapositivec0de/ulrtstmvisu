import { type CachedImageSource } from '../imageCacheDb';
import { getCurrentAppVersion } from '../updateCheckService';

export type BackupCategory =
  | 'appearance'
  | 'editorAndAudio'
  | 'readerFiltersAndLists'
  | 'cachedGalleryLinks';

export const ALL_BACKUP_CATEGORIES: BackupCategory[] = [
  'appearance',
  'editorAndAudio',
  'readerFiltersAndLists',
  'cachedGalleryLinks',
];

export const SETTINGS_CATEGORY_KEYS: Record<Exclude<BackupCategory, 'cachedGalleryLinks'>, readonly string[]> = {
  appearance: [
    'steem_theme_id',
    'steem_dark_mode',
    'steem_visual_style',
    'steem_neon_text_colored',
    'steem_theme_color',
    'steem_editor_font',
    'steem_editor_font_size',
    'steem_toolbar_icon_size',
    'steem_wysiwyg_spacing',
    'steem_ui_scale_preset',
    'steem_ui_header_icon_size',
    'steem_ui_header_height',
    'steem_ui_header_height_auto',
    'steem_ui_gallery_icon_size',
    'steem_accessibility_v1',
    'steem_perf_mode',
    'steem_low_gpu_mode',
    'steem_lang',
    'steem_language',
    'steem_lang_mode',
    'steem_layout_preference',
  ],
  editorAndAudio: [
    'steem_editor_audio_synth_config_v1',
    'steem_live_preview_enabled',
    'steem_sync_scroll',
    'steem_beautify',
    'steem_ondemand_sync',
    'steem_widget_pos',
    'widget_opacity',
    'widget_no_border',
    'steem_float_tools_config_v1',
    'steem_media_prefs_v1',
    'steem_image_insert_format',
    'steem_traffic_optimized',
    'steem_exif_enabled',
    'steem_quick_tags_v1',
    'steem_templates_v1',
    'steem_templates',
    'steem_app_agent',
    'steem_onboarding_state_v1',
    'steem_update_repo_slug',
  ],
  readerFiltersAndLists: [
    'steem_reader_config_v1',
    'steem_muted_users',
    'steem_pinned_posts_v1',
    'steem_responded_v1',
    'steem_hidden_replies',
    'steem_active_rpc_node',
  ],
};

export const ALLOWED_LOCALSTORAGE_KEYS = new Set<string>([
  ...SETTINGS_CATEGORY_KEYS.appearance,
  ...SETTINGS_CATEGORY_KEYS.editorAndAudio,
  ...SETTINGS_CATEGORY_KEYS.readerFiltersAndLists,
]);

export interface ExportedCachedImageLink {
  canonicalUrl: string;
  originalName: string;
  serverHashName?: string;
  mimeType?: string;
  source: CachedImageSource;
  keepLink: boolean;
  exif?: string;
  createdAt: number;
  lastUsedAt: number;
}

export interface BatchBackupBundle {
  schema: 'ultra-steem-backup-v1';
  exportedAt: string;
  appVersion: string;
  categories: BackupCategory[];
  settings: Partial<Record<Exclude<BackupCategory, 'cachedGalleryLinks'>, Record<string, string>>>;
  cachedGalleryLinks: ExportedCachedImageLink[];
}

export interface ParsedBackupPreview {
  sourceFormat: 'zip' | 'json' | 'txt' | 'md';
  bundle: BatchBackupBundle;
  totalSettingsKeys: number;
  totalGalleryLinks: number;
}

export function formatCachedLinksAsMarkdown(links: ExportedCachedImageLink[]): string {
  const lines: string[] = [
    '# Ultra Steem Editor — Cached Gallery Links',
    `Exported: ${new Date().toISOString()} (${links.length} items)`,
    '',
  ];
  for (const item of links) {
    const safeName = (item.originalName || 'image').replace(/[\r\n|]+|\[|\]/g, ' ').trim();
    const dateStr = new Date(item.createdAt || Date.now()).toISOString().slice(0, 10);
    lines.push(`- ![${safeName}](${item.canonicalUrl}) — \`${safeName}\` (${item.source}, ${dateStr})`);
  }
  return lines.join('\n');
}

export function formatCachedLinksAsTxt(links: ExportedCachedImageLink[]): string {
  const lines: string[] = [
    `# Ultra Steem Editor — Cached Gallery Links (${links.length})`,
    `# Format: Name | URL | Source | AddedAt`,
  ];
  for (const item of links) {
    const safeName = (item.originalName || 'image').replace(/[\r\n|]+/g, ' ').trim();
    const dateStr = new Date(item.createdAt || Date.now()).toISOString();
    lines.push(`${safeName} | ${item.canonicalUrl} | ${item.source} | ${dateStr}`);
  }
  return lines.join('\n');
}

export function normalizeGalleryLinkEntry(raw: any): ExportedCachedImageLink | null {
  const url = typeof raw === 'string' ? raw.trim() : String(raw?.canonicalUrl || raw?.url || '').trim();
  if (!url || !/^https?:\/\/\S+$/i.test(url)) return null;
  const src: CachedImageSource =
    raw?.source === 'uploaded' || raw?.source === 'stock' ? raw.source : 'post_cache';
  const now = Date.now();
  return {
    canonicalUrl: url,
    originalName: typeof raw?.originalName === 'string' ? raw.originalName : typeof raw?.name === 'string' ? raw.name : '',
    serverHashName: typeof raw?.serverHashName === 'string' ? raw.serverHashName : undefined,
    mimeType: typeof raw?.mimeType === 'string' ? raw.mimeType : 'image/jpeg',
    source: src,
    keepLink: raw?.keepLink !== undefined ? Boolean(raw.keepLink) : true,
    exif: typeof raw?.exif === 'string' ? raw.exif : undefined,
    createdAt: Number.isFinite(Number(raw?.createdAt)) ? Number(raw.createdAt) : now,
    lastUsedAt: Number.isFinite(Number(raw?.lastUsedAt)) ? Number(raw.lastUsedAt) : now,
  };
}

function extractGalleryLinksFromText(text: string): ExportedCachedImageLink[] {
  const seen = new Set<string>();
  const results: ExportedCachedImageLink[] = [];

  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const mdMatch = trimmed.match(/!?\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)/i);
    if (mdMatch) {
      const normalized = normalizeGalleryLinkEntry({ url: mdMatch[2], name: mdMatch[1] });
      if (normalized && !seen.has(normalized.canonicalUrl)) {
        seen.add(normalized.canonicalUrl);
        results.push(normalized);
      }
      continue;
    }

    if (trimmed.includes('|')) {
      const parts = trimmed.split('|').map((s) => s.trim());
      const urlPart = parts.find((p) => /^https?:\/\//i.test(p));
      if (urlPart) {
        const namePart = parts[0] && !/^https?:\/\//i.test(parts[0]) ? parts[0] : '';
        const sourcePart = parts[2] === 'uploaded' || parts[2] === 'stock' ? parts[2] : 'post_cache';
        const normalized = normalizeGalleryLinkEntry({ url: urlPart, name: namePart, source: sourcePart });
        if (normalized && !seen.has(normalized.canonicalUrl)) {
          seen.add(normalized.canonicalUrl);
          results.push(normalized);
        }
        continue;
      }
    }

    const bareMatch = trimmed.match(/(https?:\/\/[^\s<>)"']+)/i);
    if (bareMatch) {
      const normalized = normalizeGalleryLinkEntry({ url: bareMatch[1] });
      if (normalized && !seen.has(normalized.canonicalUrl)) {
        seen.add(normalized.canonicalUrl);
        results.push(normalized);
      }
    }
  }

  return results;
}

function buildPreviewFromBundle(
  bundle: BatchBackupBundle,
  sourceFormat: ParsedBackupPreview['sourceFormat']
): ParsedBackupPreview {
  let totalSettingsKeys = 0;
  for (const cat of ['appearance', 'editorAndAudio', 'readerFiltersAndLists'] as const) {
    const record = bundle.settings[cat];
    if (record && typeof record === 'object') {
      totalSettingsKeys += Object.keys(record).filter((k) => ALLOWED_LOCALSTORAGE_KEYS.has(k)).length;
    }
  }
  return {
    sourceFormat,
    bundle,
    totalSettingsKeys,
    totalGalleryLinks: bundle.cachedGalleryLinks.length,
  };
}

export async function parseBatchBackupPayload(
  filename: string,
  payload: Uint8Array | string
): Promise<ParsedBackupPreview> {
  const lower = filename.toLowerCase();

  if (lower.endsWith('.zip') || payload instanceof Uint8Array) {
    const { strFromU8, strToU8, unzipSync } = await import('fflate');
    const bytes = payload instanceof Uint8Array ? payload : strToU8(payload);
    if (lower.endsWith('.zip') || (bytes[0] === 0x50 && bytes[1] === 0x4b)) {
      const unzipped = unzipSync(bytes);
      const bundleEntry = unzipped['settings-bundle.json'];
      if (bundleEntry) {
        const parsed = await parseBatchBackupPayload('settings-bundle.json', strFromU8(bundleEntry));
        if (unzipped['cached-gallery-links.json'] && parsed.bundle.cachedGalleryLinks.length === 0) {
          const linksArr = JSON.parse(strFromU8(unzipped['cached-gallery-links.json']));
          if (Array.isArray(linksArr)) {
            parsed.bundle.cachedGalleryLinks = linksArr
              .map(normalizeGalleryLinkEntry)
              .filter((x: ExportedCachedImageLink | null): x is ExportedCachedImageLink => Boolean(x));
            if (!parsed.bundle.categories.includes('cachedGalleryLinks')) {
              parsed.bundle.categories.push('cachedGalleryLinks');
            }
          }
        }
        return buildPreviewFromBundle(parsed.bundle, 'zip');
      }
      if (unzipped['cached-gallery-links.json']) {
        const parsedLinks = await parseBatchBackupPayload('cached-gallery-links.json', strFromU8(unzipped['cached-gallery-links.json']));
        return buildPreviewFromBundle(parsedLinks.bundle, 'zip');
      }
      throw new Error('ZIP archive does not contain settings-bundle.json or cached-gallery-links.json');
    }
    return parseBatchBackupPayload(filename, strFromU8(bytes));
  }

  const text = String(payload || '').trim();
  if (!text) {
    throw new Error('Backup file is empty');
  }

  if (lower.endsWith('.json') || text.startsWith('{') || text.startsWith('[')) {
    const json = JSON.parse(text);

    if (json && typeof json === 'object' && !Array.isArray(json) && json.schema === 'ultra-steem-backup-v1') {
      const sanitizedSettings: BatchBackupBundle['settings'] = {};
      const categories: BackupCategory[] = [];

      for (const cat of ['appearance', 'editorAndAudio', 'readerFiltersAndLists'] as const) {
        const rawMap = json.settings?.[cat];
        if (rawMap && typeof rawMap === 'object') {
          const filtered: Record<string, string> = {};
          for (const [k, v] of Object.entries(rawMap)) {
            if (ALLOWED_LOCALSTORAGE_KEYS.has(k) && typeof v === 'string') {
              filtered[k] = v;
            }
          }
          if (Object.keys(filtered).length > 0) {
            sanitizedSettings[cat] = filtered;
            categories.push(cat);
          }
        }
      }

      const rawLinks = Array.isArray(json.cachedGalleryLinks) ? json.cachedGalleryLinks : [];
      const links = rawLinks
        .map(normalizeGalleryLinkEntry)
        .filter((x: ExportedCachedImageLink | null): x is ExportedCachedImageLink => Boolean(x));
      if (links.length > 0) {
        categories.push('cachedGalleryLinks');
      }

      return buildPreviewFromBundle(
        {
          schema: 'ultra-steem-backup-v1',
          exportedAt: String(json.exportedAt || new Date().toISOString()),
          appVersion: String(json.appVersion || getCurrentAppVersion()),
          categories,
          settings: sanitizedSettings,
          cachedGalleryLinks: links,
        },
        'json'
      );
    }

    if (Array.isArray(json)) {
      const links = json
        .map(normalizeGalleryLinkEntry)
        .filter((x: ExportedCachedImageLink | null): x is ExportedCachedImageLink => Boolean(x));
      return buildPreviewFromBundle(
        {
          schema: 'ultra-steem-backup-v1',
          exportedAt: new Date().toISOString(),
          appVersion: getCurrentAppVersion(),
          categories: links.length > 0 ? ['cachedGalleryLinks'] : [],
          settings: {},
          cachedGalleryLinks: links,
        },
        'json'
      );
    }
  }

  const extracted = extractGalleryLinksFromText(text);
  return buildPreviewFromBundle(
    {
      schema: 'ultra-steem-backup-v1',
      exportedAt: new Date().toISOString(),
      appVersion: getCurrentAppVersion(),
      categories: extracted.length > 0 ? ['cachedGalleryLinks'] : [],
      settings: {},
      cachedGalleryLinks: extracted,
    },
    lower.endsWith('.md') ? 'md' : 'txt'
  );
}
