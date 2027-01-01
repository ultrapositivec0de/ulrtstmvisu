import { SecurityService } from '../securityService';
import { loadBuffer } from '../steem/dsteemLoader';
import { NativeHttpService } from '../nativeHttpService';
import {
  findWorkingPredictedImageUrl,
  ensureCompleteSteemImageUrl,
  sanitizeImageFilename,
} from '../../utils/steemImagePrediction';
import { AuthType } from '../../types';
import { fetchWithTimeout } from '../../utils/fetchWithTimeout';

export interface UploadSingleFileParams {
  file: File;
  activeUser: string;
  uploadAuthType: 'VAULT' | 'KEYCHAIN';
  index: number;
  total: number;
  onProgressMsg: (msg: string, type: 'loading' | 'success' | 'error') => void;
  t: (key: any) => string;
}

function uploadViaXhr(
  file: File,
  uploadUrl: string,
  index: number,
  total: number,
  onProgressMsg: (msg: string, type: 'loading' | 'success' | 'error') => void,
  t: (key: any) => string
): Promise<{ url?: string }> {
  return new Promise((resolve, reject) => {
    let isSettled = false;
    const safeReject = (err: Error) => {
      if (!isSettled) {
        isSettled = true;
        reject(err);
      }
    };
    const safeResolve = (val: any) => {
      if (!isSettled) {
        isSettled = true;
        resolve(val);
      }
    };

    const formData = new FormData();
    formData.append('file', file);
    const xhr = new XMLHttpRequest();
    xhr.open('POST', uploadUrl);
    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable) {
        const percent = Math.round((ev.loaded / ev.total) * 100);
        onProgressMsg(
          t('uploadProgress')
            .replace('{current}', String(index + 1))
            .replace('{total}', String(total))
            .replace('{name}', `${file.name} (${percent}%)`),
          'loading'
        );
      }
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const parsed = JSON.parse(xhr.responseText);
          if (parsed.success === false || parsed.error) {
            const errMsg =
              parsed.error?.message ||
              parsed.error?.name ||
              parsed.message ||
              (typeof parsed.error === 'string' ? parsed.error : 'Image host rejected signature');
            safeReject(new Error(`${t('serverError')}: ${errMsg}`));
            return;
          }
          safeResolve(parsed);
        } catch {
          safeReject(
            new Error(
              `Invalid JSON response: ${xhr.responseText ? xhr.responseText.substring(0, 100) : 'empty'}`
            )
          );
        }
      } else {
        let errorDetail: string;
        try {
          const errParsed = JSON.parse(xhr.responseText);
          errorDetail =
            errParsed.error?.message ||
            errParsed.error?.name ||
            errParsed.message ||
            (typeof errParsed.error === 'string' ? errParsed.error : '');
        } catch {
          errorDetail = xhr.responseText ? xhr.responseText.substring(0, 100) : '';
        }
        safeReject(new Error(`${t('serverError')}: ${xhr.status}${errorDetail ? ` (${errorDetail})` : ''}`));
      }
    };
    xhr.onerror = async () => {
      try {
        await fetchWithTimeout(uploadUrl, { method: 'POST', body: formData, mode: 'no-cors' }, 30000);
        const predicted = await findWorkingPredictedImageUrl(file, file.name);
        if (predicted) {
          safeResolve({ url: predicted });
          return;
        }
      } catch {
        // ignore transport errors
      }
      safeReject(new Error('Network connection error'));
    };
    xhr.onabort = () => safeReject(new Error('Upload aborted'));
    xhr.ontimeout = () => safeReject(new Error('Upload timed out (60s)'));
    xhr.timeout = 60000;
    xhr.send(formData);
  });
}

export async function uploadSingleImageToSteem({
  file: originalFile,
  activeUser,
  uploadAuthType,
  index,
  total,
  onProgressMsg,
  t,
}: UploadSingleFileParams): Promise<{ finalUrl: string; sanitizedName: string }> {
  const cleanUser = (activeUser || '').replace(/^@+/, '').trim();
  const sanitizedName = sanitizeImageFilename(originalFile.name, originalFile.type);
  const file = new File([originalFile], sanitizedName, { type: originalFile.type });

  if (uploadAuthType === 'VAULT') {
    const [Buf, arrayBuffer] = await Promise.all([loadBuffer(), file.arrayBuffer()]);
    const fileBuffer = Buf.from(arrayBuffer);
    const prefix = Buf.from('ImageSigningChallenge', 'utf8');
    const dataToSign = Buf.concat([prefix, fileBuffer]);

    let attempt = 0;
    let lastErr: any = null;
    while (attempt < 3) {
      attempt++;
      try {
        onProgressMsg(
          `[${index + 1}/${total}] ` +
            t('signingImage').replace('{name}', file.name) +
            (attempt > 1 ? t('signingImageAttempt').replace('{attempt}', String(attempt)) : ''),
          'loading'
        );
        const signature = await SecurityService.signBuffer(dataToSign, cleanUser);
        const uploadUrl = `https://steemitimages.com/${cleanUser}/${signature}`;

        let rawUrl = '';
        if (NativeHttpService.isNativeEnvironment()) {
          const nativeRes = await NativeHttpService.tryUpload(file, uploadUrl, file.name);
          if (nativeRes.handled && nativeRes.success && nativeRes.url) {
            rawUrl = nativeRes.url;
          }
        }
        if (!rawUrl) {
          const data: any = await uploadViaXhr(file, uploadUrl, index, total, onProgressMsg, t);
          rawUrl = data?.url || data?.link || data?.data?.url || '';
          if (!rawUrl && (data?.error || data?.message)) {
            throw new Error(
              data.error?.message ||
                data.error?.name ||
                data.message ||
                (typeof data.error === 'string' ? data.error : 'No URL returned from image host')
            );
          }
        }

        if (!rawUrl) {
          throw new Error('No URL returned from image host');
        }

        const finalUrl = await ensureCompleteSteemImageUrl(rawUrl, sanitizedName, originalFile.type);
        return { finalUrl, sanitizedName };
      } catch (err: any) {
        lastErr = err;
        if (attempt >= 3) throw lastErr;
        onProgressMsg(
          t('uploadRetryAttempt')
            .replace('{attempt}', String(attempt))
            .replace('{error}', err?.message || t('error'))
            .replace('{seconds}', String(attempt * 1.5)),
          'loading'
        );
        await new Promise((r) => setTimeout(r, 1500 * attempt));
      }
    }
    throw lastErr || new Error('Upload failed');
  }

  // KEYCHAIN flow
  onProgressMsg(
    `[${index + 1}/${total}] ` +
      t('uploadProgress')
        .replace('{current}', String(index + 1))
        .replace('{total}', String(total))
        .replace('{name}', file.name),
    'loading'
  );

  const signature = await SecurityService.signImageChallengeWithKeychain(file, cleanUser);
  const uploadEndpoint = `https://steemitimages.com/${cleanUser}/${signature}`;
  let url = '';

  if (NativeHttpService.isNativeEnvironment()) {
    const nativeRes = await NativeHttpService.tryUpload(file, uploadEndpoint, file.name);
    if (nativeRes.handled && nativeRes.success && nativeRes.url) {
      url = nativeRes.url;
    }
  }

  if (!url) {
    const formData = new FormData();
    formData.append('file', file);
    try {
      const resp = await fetchWithTimeout(uploadEndpoint, { method: 'POST', body: formData }, 60000);
      if (resp.ok) {
        try {
          const data = await resp.json();
          url = data.url || data.link || data.data?.url || '';
        } catch {
          // CORS blocked JSON body
        }
      }
    } catch {
      try {
        await fetchWithTimeout(uploadEndpoint, { method: 'POST', body: formData, mode: 'no-cors' }, 30000);
      } catch {
        // ignore transport errors
      }
    }
  }

  if (!url) {
    onProgressMsg(`[${index + 1}/${total}] ` + t('verifyingImage'), 'loading');
    const predicted = await findWorkingPredictedImageUrl(file, file.name);
    if (predicted) {
      url = predicted;
    }
  }

  if (!url) {
    throw new Error('Image could not be verified on server');
  }

  const finalUrl = await ensureCompleteSteemImageUrl(url, sanitizedName, originalFile.type);
  return { finalUrl, sanitizedName };
}

export function resolveUploadAuthContext(params: {
  imageUploadAccount: string;
  authType?: AuthType | 'VAULT';
  selectedVaultUser: string;
  vaultAccounts: string[];
  username: string;
}): { uploadAuthType: 'VAULT' | 'KEYCHAIN'; activeUser: string } {
  const hasKeychain = typeof window !== 'undefined' && !!(window as any).steem_keychain;
  const uploadAuthType: 'VAULT' | 'KEYCHAIN' = params.imageUploadAccount
    ? 'VAULT'
    : params.authType === 'VAULT'
      ? 'VAULT'
      : hasKeychain
        ? 'KEYCHAIN'
        : 'VAULT';

  let activeUser = params.imageUploadAccount;
  if (!activeUser) {
    activeUser =
      uploadAuthType === 'VAULT'
        ? params.selectedVaultUser || (params.vaultAccounts.length > 0 ? params.vaultAccounts[0] : '')
        : params.username;
  }

  return { uploadAuthType, activeUser };
}
