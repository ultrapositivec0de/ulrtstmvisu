import fs from 'node:fs';
import path from 'node:path';
import type { LocaleMeta } from '../src/locales/types';
import { meta as ukMeta, translations as ukRaw } from '../src/locales/uk';
import { meta as enMeta, translations as enRaw } from '../src/locales/en';
import { meta as esMeta, translations as esRaw } from '../src/locales/es';
import { meta as koMeta, translations as koRaw } from '../src/locales/ko';

const ROOT = process.cwd();

function walk(dir: string, out: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const f = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (['node_modules', 'dist', '.git'].includes(e.name)) continue;
      walk(f, out);
    } else if ((e.name.endsWith('.ts') || e.name.endsWith('.tsx')) && !e.name.endsWith('.bak')) {
      out.push(f);
    }
  }
  return out;
}

const files = walk(path.join(ROOT, 'src')).filter((f) => !f.includes(`${path.sep}locales${path.sep}`));
const allSrcText = files.map((f) => fs.readFileSync(f, 'utf8')).join('\n');

const keepKeys = new Set(['loginRequired', 'nativeName', 'flag']);
const unusedToPrune = new Set<string>();

for (const key of Object.keys(ukRaw)) {
  if (keepKeys.has(key)) continue;
  if (key.startsWith('audioPreset_') || key.startsWith('pkgDesc_') || key.startsWith('rewards')) continue;
  if (!allSrcText.includes(key)) {
    unusedToPrune.add(key);
  }
}

console.log(`Pruning ${unusedToPrune.size} unused obsolete keys...`);

const dicts: Record<string, Record<string, string>> = {
  uk: { ...ukRaw },
  en: { ...enRaw },
  es: { ...esRaw },
  ko: { ...koRaw },
};

// Prune unused keys across all 4 dicts
for (const lang of Object.keys(dicts)) {
  for (const key of unusedToPrune) {
    delete dicts[lang][key];
  }
}

// 1.1 & 1.4 new keys
const additions: Record<string, Record<string, string>> = {
  uk: {
    copy: 'Копіювати',
    copySuccess: 'Скопійовано в буфер обміну!',
    inboxLoginRequiredDesc: 'Увійдіть у Сховище або вкажіть свій нікнейм, щоб переглядати відповіді.',
    loading: 'Завантаження...',
    inboxLoadMoreCount: 'Завантажити ще (Зараз: {count})',
    inboxNewBadge: 'Нове',
    inboxRepliedBadge: 'Відповіли',
    inboxVotedBadge: 'Проголосовано',
    inboxUpvoteBtn: 'Підтримати',
    inboxQuoteReplyBtn: 'Цитувати й відповісти',
    replyToAuthorPlaceholder: 'Відповісти @{author}',
    dragToolToReorder: 'Перетягнути «{tool}» для зміни порядку',
    moveToolUp: 'Перемістити «{tool}» вище',
    moveToolDown: 'Перемістити «{tool}» нижче',
    lightboxDownloadImage: 'Завантажити зображення',
    imgWmResizeAria: 'Змінити розмір водяного знака',
    mobileToolsCodeGroup: 'Код',
    walletDexFillOrKill: 'Виконати все або скасувати (Fill-or-Kill)',
    walletDelegateAmountPlaceholder: 'Сума SP',
    audioSynthSubtitle: 'Синтезатор Web Audio',
    editorUndo: 'Скасувати дію',
    editorRedo: 'Повторити дію',
  },
  en: {
    copy: 'Copy',
    copySuccess: 'Copied to clipboard!',
    inboxLoginRequiredDesc: 'Please log in via Vault or enter your username to see replies.',
    loading: 'Loading...',
    inboxLoadMoreCount: 'Load More (Current: {count})',
    inboxNewBadge: 'New',
    inboxRepliedBadge: 'Replied',
    inboxVotedBadge: 'Voted',
    inboxUpvoteBtn: 'Upvote',
    inboxQuoteReplyBtn: 'Quote & Reply',
    replyToAuthorPlaceholder: 'Reply to @{author}',
    dragToolToReorder: 'Drag {tool} to reorder',
    moveToolUp: 'Move {tool} up',
    moveToolDown: 'Move {tool} down',
    lightboxDownloadImage: 'Download image',
    imgWmResizeAria: 'Resize watermark',
    mobileToolsCodeGroup: 'Code',
    walletDexFillOrKill: 'Fill-or-Kill',
    walletDelegateAmountPlaceholder: 'SP amount',
    audioSynthSubtitle: 'Web Audio Synth',
    editorUndo: 'Undo',
    editorRedo: 'Redo',
  },
  es: {
    copy: 'Copiar',
    copySuccess: '¡Copiado al portapapeles!',
    inboxLoginRequiredDesc: 'Inicia sesión en la Bóveda o introduce tu usuario para ver las respuestas.',
    loading: 'Cargando...',
    inboxLoadMoreCount: 'Cargar más (Actual: {count})',
    inboxNewBadge: 'Nuevo',
    inboxRepliedBadge: 'Respondido',
    inboxVotedBadge: 'Votado',
    inboxUpvoteBtn: 'Votar',
    inboxQuoteReplyBtn: 'Citar y responder',
    replyToAuthorPlaceholder: 'Responder a @{author}',
    dragToolToReorder: 'Arrastrar {tool} para reordenar',
    moveToolUp: 'Subir {tool}',
    moveToolDown: 'Bajar {tool}',
    lightboxDownloadImage: 'Descargar imagen',
    imgWmResizeAria: 'Cambiar tamaño de marca de agua',
    mobileToolsCodeGroup: 'Código',
    walletDexFillOrKill: 'Fill-or-Kill',
    walletDelegateAmountPlaceholder: 'Cantidad de SP',
    audioSynthSubtitle: 'Sintetizador Web Audio',
    editorUndo: 'Deshacer',
    editorRedo: 'Rehacer',
  },
  ko: {
    copy: '복사',
    copySuccess: '클립보드에 복사되었습니다!',
    inboxLoginRequiredDesc: '답글을 보려면 볼트에서 로그인하거나 사용자 이름을 입력하세요.',
    loading: '로딩 중...',
    inboxLoadMoreCount: '더 불러오기 (현재: {count})',
    inboxNewBadge: '새 글',
    inboxRepliedBadge: '답글 완료',
    inboxVotedBadge: '투표함',
    inboxUpvoteBtn: '추천',
    inboxQuoteReplyBtn: '인용 및 답글',
    replyToAuthorPlaceholder: '@{author}님에게 답글',
    dragToolToReorder: '{tool} 순서 변경 드래그',
    moveToolUp: '{tool} 위로 이동',
    moveToolDown: '{tool} 아래로 이동',
    lightboxDownloadImage: '이미지 다운로드',
    imgWmResizeAria: '워터마크 크기 조절',
    mobileToolsCodeGroup: '코드',
    walletDexFillOrKill: '전액 체결 또는 취소 (Fill-or-Kill)',
    walletDelegateAmountPlaceholder: 'SP 수량',
    audioSynthSubtitle: 'Web Audio 신시사이저',
    editorUndo: '실행 취소',
    editorRedo: '다시 실행',
  },
};

for (const [lang, entries] of Object.entries(additions)) {
  Object.assign(dicts[lang], entries);
}

// 1.2 Placeholder sync
dicts.uk.uploadProgress = '⏳ Завантаження {current} з {total}: {name}...';
dicts.en.uploadProgress = '⏳ Uploading {current} of {total}: {name}...';
dicts.es.uploadProgress = '⏳ Subiendo {current} de {total}: {name}...';
dicts.ko.uploadProgress = '⏳ 업로드 중 {current}/{total}: {name}...';

dicts.uk.uploadComplete = '✅ Завантажено {count} з {total} зображень.';
dicts.en.uploadComplete = '✅ Uploaded {count} of {total} images.';
dicts.es.uploadComplete = '✅ Se subieron {count} de {total} imágenes.';
dicts.ko.uploadComplete = '✅ {total}개 중 {count}개 이미지가 업로드되었습니다.';

dicts.uk.splitSuccess = 'Допис розділено на {count} частин та збережено в чернетки!';
dicts.en.splitSuccess = 'Post split into {count} parts and saved to drafts!';
dicts.es.splitSuccess = '¡Post dividido en {count} partes y guardado en borradores!';
dicts.ko.splitSuccess = '포스트가 {count}개 파트로 분할되어 초안에 저장되었습니다!';

dicts.uk.confirmDeleteAccount = 'Ви впевнені, що хочете видалити акаунт @{acc}?';

// 1.3 Ukrainian orthography & terminology fixes in uk.ts
dicts.uk.previewError = "Помилка рендерингу прев'ю";
dicts.uk.excludeMutedAccounts = 'Не показувати приховані акаунти';

for (const key of Object.keys(dicts.uk)) {
  let val = dicts.uk[key];
  // Replace Cyrillic ПІН with PIN consistently
  val = val.replace(/ПІН-коду/g, 'PIN-коду');
  val = val.replace(/ПІН-кодом/g, 'PIN-кодом');
  val = val.replace(/ПІН-код/g, 'PIN-код');
  val = val.replace(/ПІН/g, 'PIN');
  // Replace calque "Невірний" -> "Неправильний"
  val = val.replace(/Невірний/g, 'Неправильний');
  val = val.replace(/невірний/g, 'неправильний');
  dicts.uk[key] = val;
}

const metas: Record<string, LocaleMeta> = {
  uk: ukMeta,
  en: enMeta,
  es: esMeta,
  ko: koMeta,
};

for (const lang of ['uk', 'en', 'es', 'ko']) {
  const outPath = path.join(ROOT, 'src', 'locales', `${lang}.ts`);
  const content =
    `import type { LocaleMeta } from './types';\n\n` +
    `export const meta: LocaleMeta = ${JSON.stringify(metas[lang], null, 2)};\n\n` +
    `export const translations = ${JSON.stringify(dicts[lang], null, 2)} as const;\n`;
  fs.writeFileSync(outPath, content, 'utf8');
  console.log(`Wrote ${lang}.ts (${Object.keys(dicts[lang]).length} keys)`);
}
