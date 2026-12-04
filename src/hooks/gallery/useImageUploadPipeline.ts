import { useState, useCallback, useEffect, Dispatch, SetStateAction } from 'react';
import ExifReader from 'exifreader';
import { SecurityService } from '../../services/securityService';
import { sanitizeImageFilename } from '../../utils/steemImagePrediction';
import { ImageItem, AuthType } from '../../types';
import { useDeviceStore } from '../../store/deviceStore';
import { upsertCachedImage } from '../../services/imageCacheDb';
import { inspectImageFilesBatch } from '../../services/media/imageFormatGuard';
import {
  processImageBatchWithTransforms,
  type ImageOptimizeTransform,
} from '../../services/media/imageCompressionService';
import { resolveUploadImagesFormat } from '../../store/imageFormatGuardStore';
import { resolveUploadImagesOptimization } from '../../store/imageOptimizerStore';
import { useMediaPreferencesStore } from '../../store/mediaPreferencesStore';
import {
  resolveUploadAuthContext,
  uploadSingleImageToSteem,
} from '../../services/media/steemImageUploadService';

export const sanitizeFilename = sanitizeImageFilename;

export interface UploadBatchOptions {
  insertFirstAtCursor?: boolean;
  onBatchReady?: (resolvedFiles: File[]) => void;
  onFileUploaded?: (file: File, finalUrl: string, exifTable: string, index: number) => void;
  onFileFailed?: (file: File, error: Error, index: number) => void;
  onBatchCancelled?: () => void;
}

export interface UseImageUploadPipelineConfig {
  t: (key: any) => string;
  notify: (msg: string, type?: 'success' | 'error' | 'loading') => void;
  promptDialog: (message: string, defaultValue?: string, title?: string, inputType?: 'text' | 'password') => Promise<string | null>;
  setActiveModal: (modal: string | null) => void;
  initVault: () => Promise<void>;
  setPubLog: Dispatch<SetStateAction<{ msg: string; type: 'success' | 'error' | 'loading' | null }>>;
  username: string;
  setUsername: Dispatch<SetStateAction<string>>;
  selectedVaultUser: string;
  vaultAccounts: string[];
  setIsMiniGalleryOpen: Dispatch<SetStateAction<boolean>>;
  authType?: AuthType | 'VAULT';
  setImages: Dispatch<SetStateAction<ImageItem[]>>;
  setSourceInput: Dispatch<SetStateAction<string>>;
  insertImage: (url: string, name: string, position: 'left' | 'right' | 'center' | 'plain') => void;
}

export function useImageUploadPipeline({
  t,
  notify,
  promptDialog,
  setActiveModal,
  initVault,
  setPubLog,
  username,
  setUsername,
  selectedVaultUser,
  vaultAccounts,
  setIsMiniGalleryOpen,
  authType,
  setImages,
  setSourceInput,
  insertImage,
}: UseImageUploadPipelineConfig) {
  const [isUploading, setIsUploading] = useState(false);
  const [imageUploadAccount, setImageUploadAccount] = useState('');
  const [isExifEnabled, setIsExifEnabled] = useState(() => {
    if (typeof localStorage === 'undefined') return false;
    return localStorage.getItem('steem_exif_enabled') === 'true';
  });

  useEffect(() => {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('steem_exif_enabled', String(isExifEnabled));
    }
  }, [isExifEnabled]);

  useEffect(() => {
    const hasKeychain = typeof window !== 'undefined' && !!(window as any).steem_keychain;
    if (!hasKeychain && vaultAccounts.length > 0) {
      if (!imageUploadAccount || !vaultAccounts.includes(imageUploadAccount)) {
        setImageUploadAccount(selectedVaultUser || vaultAccounts[0]);
      }
    }
  }, [vaultAccounts, selectedVaultUser, imageUploadAccount]);

  const getExifTableFromBlob = useCallback(async (file: File | Blob): Promise<string> => {
    if (!isExifEnabled) return '';
    try {
      const arrayBuffer = await file.arrayBuffer();
      const tags = ExifReader.load(arrayBuffer);
      if (!tags) return '';

      const make = tags['Make']?.description || '';
      const model = tags['Model']?.description || '';
      const fNumber = tags['FNumber']?.description ? `f/${tags['FNumber'].description}` : '';
      const iso = tags['ISOSpeedRatings']?.description ? `ISO ${tags['ISOSpeedRatings'].description}` : '';
      const shutter = tags['ExposureTime']?.description || '';
      const focal = tags['FocalLength']?.description || '';

      if (!make && !model && !iso) return '';

      let table = '\n| Param | Camera Info |\n| --- | --- |\n';
      if (make || model) table += `| 📸 | ${make} ${model} |\n`;
      if (fNumber) table += `| 🔘 | ${fNumber} |\n`;
      if (shutter) table += `| ⏲️ | ${shutter} |\n`;
      if (iso) table += `| 🎞️ | ${iso} |\n`;
      if (focal) table += `| 🔍 | ${focal} |\n`;

      return table + '\n';
    } catch {
      return '';
    }
  }, [isExifEnabled]);

  const ensureAuthAndSigner = useCallback(async (): Promise<{
    uploadAuthType: 'VAULT' | 'KEYCHAIN';
    activeUser: string;
  } | null> => {
    const context = resolveUploadAuthContext({
      imageUploadAccount,
      authType,
      selectedVaultUser,
      vaultAccounts,
      username,
    });
    let { activeUser } = context;
    const { uploadAuthType } = context;

    if (!activeUser) {
      if (uploadAuthType === 'VAULT') {
        notify(t('needVaultAccount'), 'error');
        setActiveModal('keys');
        return null;
      }
      const inputUser = await promptDialog(t('username'));
      if (!inputUser) return null;
      activeUser = inputUser.replace('@', '').trim();
      setUsername(activeUser);
    }

    if (uploadAuthType === 'VAULT' && SecurityService.isLocked()) {
      let unlocked = false;
      let pinErrorMsg = '';
      while (!unlocked) {
        const pass = await promptDialog(
          pinErrorMsg ? `${t('pinError')} (${pinErrorMsg}). ${t('enterPin')}` : t('enterPin'),
          '',
          undefined,
          'password'
        );
        if (!pass) return null;
        try {
          setPubLog({ msg: t('verifyingPinMsg'), type: 'loading' });
          await SecurityService.unlock(pass);
          await initVault();
          unlocked = true;
          setPubLog({ msg: '', type: null });
        } catch (e: any) {
          pinErrorMsg = e.message || 'Incorrect PIN';
          notify(`❌ ${pinErrorMsg}`, 'error');
        }
      }
    } else if (uploadAuthType === 'KEYCHAIN' && !(window as any).steem_keychain) {
      notify(t('noKeychain'), 'error');
      return null;
    }

    return { uploadAuthType, activeUser };
  }, [imageUploadAccount, authType, selectedVaultUser, vaultAccounts, username, notify, t, setActiveModal, promptDialog, setUsername, setPubLog, initVault]);

  const uploadExternalImage = useCallback(async (url: string, fileName: string = 'image.jpg') => {
    const authCtx = await ensureAuthAndSigner();
    if (!authCtx) return;

    setIsUploading(true);
    setPubLog({ msg: t('preparingUpload').replace('{name}', fileName), type: 'loading' });

    try {
      let blob: Blob;
      try {
        const res = await fetch(url);
        if (!res.ok) throw new Error();
        blob = await res.blob();
      } catch {
        setPubLog({ msg: t('proxyAttempt'), type: 'loading' });
        const proxyUrl = `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`;
        const res = await fetch(proxyUrl);
        if (!res.ok) throw new Error(t('proxyError'));
        blob = await res.blob();
      }

      const initialSanitizedName = sanitizeImageFilename(fileName || 'image', blob.type);
      const rawExternalFile = new File([blob], initialSanitizedName, { type: blob.type });
      const mediaPrefs = useMediaPreferencesStore.getState();
      const shouldOptimize = mediaPrefs.isCompressionEnabled || mediaPrefs.watermark.enabled;

      let resolvedExternal: File[] | null;
      if (shouldOptimize && mediaPrefs.autoApplyWithoutPreview) {
        const inspections = await inspectImageFilesBatch([rawExternalFile]);
        const batchTransform: ImageOptimizeTransform = {
          outputFormat: mediaPrefs.outputFormat,
          quality: mediaPrefs.quality,
          maxDimension: mediaPrefs.maxDimension,
          rotationDeg: 0,
          cropRect: null,
          watermark: { ...mediaPrefs.watermark },
          adaptiveSizeGuard: mediaPrefs.smartAntiBloatCompression,
        };
        resolvedExternal = await processImageBatchWithTransforms(inspections, {}, batchTransform);
      } else if (shouldOptimize) {
        resolvedExternal = await resolveUploadImagesOptimization([rawExternalFile]);
      } else {
        resolvedExternal = await resolveUploadImagesFormat([rawExternalFile]);
      }

      if (!resolvedExternal || resolvedExternal.length === 0) {
        setPubLog({ msg: '', type: null });
        return;
      }

      const file = resolvedExternal[0];
      const { finalUrl, sanitizedName } = await uploadSingleImageToSteem({
        file,
        activeUser: authCtx.activeUser,
        uploadAuthType: authCtx.uploadAuthType,
        index: 0,
        total: 1,
        onProgressMsg: (msg, type) => setPubLog({ msg, type }),
        t,
      });

      const displayName = fileName && fileName !== 'image.jpg' ? fileName : sanitizedName;
      await upsertCachedImage({
        url: finalUrl,
        originalName: displayName,
        blob: file,
        source: 'uploaded',
        keepLink: true,
      });
      const newImg: ImageItem = { url: finalUrl, name: displayName, selected: false, addedAt: Date.now() };
      setImages((prev) => [newImg, ...prev]);
      setSourceInput((prev) => finalUrl + '\n' + prev);
    } catch (err: any) {
      console.error(err);
      setPubLog({ msg: `❌ ${t('error')}: ${err.message}`, type: 'error' });
    } finally {
      setIsUploading(false);
      setTimeout(() => setPubLog({ msg: '', type: null }), 3000);
    }
  }, [ensureAuthAndSigner, setPubLog, t, setImages, setSourceInput]);

  const uploadImageFiles = useCallback(async (
    rawFiles: File[],
    options: UploadBatchOptions = {}
  ) => {
    if (isUploading || rawFiles.length === 0) return;

    const mediaPrefs = useMediaPreferencesStore.getState();
    const shouldOptimize = mediaPrefs.isCompressionEnabled || mediaPrefs.watermark.enabled;
    let resolvedFiles: File[] | null;
    if (shouldOptimize && mediaPrefs.autoApplyWithoutPreview) {
      const inspections = await inspectImageFilesBatch(rawFiles);
      const batchTransform: ImageOptimizeTransform = {
        outputFormat: mediaPrefs.outputFormat,
        quality: mediaPrefs.quality,
        maxDimension: mediaPrefs.maxDimension,
        rotationDeg: 0,
        cropRect: null,
        watermark: { ...mediaPrefs.watermark },
        adaptiveSizeGuard: mediaPrefs.smartAntiBloatCompression,
      };
      resolvedFiles = await processImageBatchWithTransforms(
        inspections,
        {},
        batchTransform,
        (cur, total, name) => {
          setPubLog({
            msg: t('imgOptSilentPreparing')
              .replace('{current}', String(cur))
              .replace('{total}', String(total))
              .replace('{name}', name),
            type: 'loading',
          });
        }
      );
    } else if (shouldOptimize) {
      const inspections = await inspectImageFilesBatch(rawFiles);
      resolvedFiles = await resolveUploadImagesOptimization(rawFiles, inspections);
    } else {
      resolvedFiles = await resolveUploadImagesFormat(rawFiles);
    }
    if (!resolvedFiles || resolvedFiles.length === 0) {
      setPubLog({ msg: '', type: null });
      options.onBatchCancelled?.();
      return;
    }

    const authCtx = await ensureAuthAndSigner();
    if (!authCtx) {
      options.onBatchCancelled?.();
      return;
    }

    options.onBatchReady?.(resolvedFiles);
    setIsUploading(true);
    let successCount = 0;

    try {
      for (let i = 0; i < resolvedFiles.length; i++) {
        const originalFile = resolvedFiles[i];
        if (i > 0) await new Promise((resolve) => setTimeout(resolve, 400));

        try {
          const exifTable = await getExifTableFromBlob(originalFile);
          const { finalUrl, sanitizedName } = await uploadSingleImageToSteem({
            file: originalFile,
            activeUser: authCtx.activeUser,
            uploadAuthType: authCtx.uploadAuthType,
            index: i,
            total: resolvedFiles.length,
            onProgressMsg: (msg, type) => setPubLog({ msg, type }),
            t,
          });

          const displayName = originalFile.name || sanitizedName;
          await upsertCachedImage({
            url: finalUrl,
            originalName: displayName,
            blob: originalFile,
            source: 'uploaded',
            keepLink: true,
            exif: exifTable || undefined,
          });

          setImages((prev) => [
            ...prev.slice(0, i),
            { url: finalUrl, name: displayName, selected: false, exif: exifTable, addedAt: Date.now() },
            ...prev.slice(i),
          ]);
          setSourceInput((prev) => finalUrl + '\n' + prev);
          successCount++;

          if (options.onFileUploaded) {
            options.onFileUploaded(originalFile, finalUrl, exifTable, i);
          } else if (options.insertFirstAtCursor !== false && i === 0) {
            insertImage(finalUrl, displayName, 'plain');
          }
        } catch (err: any) {
          console.error(`Error uploading file ${originalFile.name}:`, err);
          options.onFileFailed?.(originalFile, err instanceof Error ? err : new Error(String(err)), i);
          setPubLog({
            msg: t('fileErrorWithIndex')
              .replace('{index}', String(i + 1))
              .replace('{name}', originalFile.name)
              .replace('{error}', err.message),
            type: 'error',
          });
          await new Promise((resolve) => setTimeout(resolve, 2500));
        }
      }
    } finally {
      setIsUploading(false);
      if (successCount > 0) {
        setPubLog({
          msg: t('uploadComplete')
            .replace('{count}', String(successCount))
            .replace('{total}', String(resolvedFiles.length)),
          type: 'success',
        });
        setTimeout(() => setPubLog({ msg: '', type: null }), 3000);
        if (resolvedFiles.length > 1 && useDeviceStore.getState().isMobileLayout) {
          setIsMiniGalleryOpen(true);
        }
      } else {
        setTimeout(() => setPubLog({ msg: '', type: null }), 3000);
      }
    }
  }, [isUploading, ensureAuthAndSigner, getExifTableFromBlob, setPubLog, t, setImages, setSourceInput, insertImage, setIsMiniGalleryOpen]);

  const handleFileUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputEl = e.target;
    const rawFiles = inputEl?.files ? Array.from(inputEl.files) : [];
    if (inputEl) inputEl.value = '';
    if (rawFiles.length === 0) return;
    await uploadImageFiles(rawFiles, { insertFirstAtCursor: true });
  }, [uploadImageFiles]);

  return {
    isUploading,
    setIsUploading,
    imageUploadAccount,
    setImageUploadAccount,
    isExifEnabled,
    setIsExifEnabled,
    getExifTableFromBlob,
    uploadExternalImage,
    uploadImageFiles,
    handleFileUpload,
  };
}
