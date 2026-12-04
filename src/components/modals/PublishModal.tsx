import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Rocket, Calendar, ChevronDown, ChevronUp, List as ListIcon } from 'lucide-react';
import { BaseModal } from './BaseModal';
import { Beneficiary, TagGroup, AuthType } from '../../types';
import { COMMON_TAGS, COMMUNITIES } from '../../data/communities';
import { PublishAccountSelector } from './publish/PublishAccountSelector';
import { PublishTagsSection } from './publish/PublishTagsSection';
import { PublishScheduleSection } from './publish/PublishScheduleSection';
import { PublishBeneficiariesSection } from './publish/PublishBeneficiariesSection';
import { PublishChecklistCard } from './publish/PublishChecklistCard';
import { PublishNodeStatusSection } from './publish/PublishNodeStatusSection';
import { inspectPostPreflight } from '../../services/steem/postInspectorService';
import {
  PublishTitleField,
  PublishRewardTypeSelector,
  PublishSignatureAndStatus,
} from './publish/PublishMetadataOptions';

export interface PublishModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang?: string;
  authType: AuthType;
  setAuthType: (type: AuthType) => void;
  username: string;
  setUsername: (name: string) => void;
  isVaultInitialized: boolean;
  isUnlocked: boolean;
  vaultAccounts: string[];
  selectedVaultUser: string;
  setSelectedVaultUser: (user: string) => void;
  vaultPin: string;
  setVaultPin: (pin: string) => void;
  initVault: () => void;
  pubTitle: string;
  setPubTitle: (title: string) => void;
  pubTags: string;
  setPubTags: React.Dispatch<React.SetStateAction<string>> | ((tags: string) => void);
  rewardType: '0' | '50' | 'SP' | string;
  setRewardType: (reward: any) => void;
  removeTitleLine: boolean;
  setRemoveTitleLine: (val: boolean) => void;
  beneficiaries: Beneficiary[];
  setBeneficiaries: React.Dispatch<React.SetStateAction<Beneficiary[]>> | ((bens: any) => void);
  benName: string;
  setBenName: (name: string) => void;
  benWeight: number | string;
  setBenWeight: (weight: any) => void;
  showAdvancedPublish: boolean;
  setShowAdvancedPublish: (val: boolean) => void;
  scheduledTime: string;
  setScheduledTime: (time: string) => void;
  setScheduleReason?: (reason: 'manual' | 'rc_recovery') => void;
  contentForPublish: string;
  mentions: string[];
  extractMentions: (text: string) => string[];
  performanceMode: boolean;
  addToQueue: () => void;
  pubLog: { msg: string; type: 'success' | 'error' | 'loading' | null };
  setPubLog: (log: { msg: string; type: 'success' | 'error' | 'loading' | null }) => void;
  handlePublish: () => void;
  setActiveModal: (modal: any) => void;
  tagGroups: TagGroup[];
  notify: (msg: string, type?: any) => void;
  promptDialog?: (title: string, defaultValue?: string) => Promise<string | null>;
  quickTags: string[];
  setQuickTags: (tags: string[]) => void;
  pinTag: (tag: string) => void;
  editingPermlink?: string | null;
  setEditingPermlink?: (p: string | null) => void;
  editingOriginalTitle?: string | null;
  setEditingOriginalTitle?: (t: string | null) => void;
  setIsPubTitleManuallyEdited?: (v: boolean) => void;
  allowTitleChangeInEdit?: boolean;
  setAllowTitleChangeInEdit?: (v: boolean) => void;
  t: (key: any) => string;
}

export const PublishModal: React.FC<PublishModalProps> = (props) => {
  const {
    isOpen, onClose, lang = 'uk',
    authType, setAuthType, username, setUsername,
    isVaultInitialized, isUnlocked, vaultAccounts,
    selectedVaultUser, setSelectedVaultUser, vaultPin, setVaultPin, initVault,
    pubTitle, setPubTitle, pubTags, setPubTags,
    rewardType, setRewardType, removeTitleLine, setRemoveTitleLine,
    beneficiaries, setBeneficiaries, benName, setBenName, benWeight, setBenWeight,
    showAdvancedPublish, setShowAdvancedPublish, scheduledTime, setScheduledTime,
    setScheduleReason,
    contentForPublish, mentions, extractMentions,
    addToQueue, pubLog, handlePublish, setActiveModal,
    tagGroups, notify, promptDialog, quickTags, setQuickTags, pinTag,
    editingPermlink = null, setEditingPermlink, editingOriginalTitle = null,
    setEditingOriginalTitle, setIsPubTitleManuallyEdited,
    allowTitleChangeInEdit = false, setAllowTitleChangeInEdit, t
  } = props;

  const toLocalDateTimeLocalString = (date: Date) => {
    const pad = (num: number) => String(num).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
  };

  const handleApplyPreset = (type: '1h' | '3h' | 'morning' | 'evening') => {
    const d = new Date();
    if (type === '1h') d.setHours(d.getHours() + 1);
    else if (type === '3h') d.setHours(d.getHours() + 3);
    else if (type === 'morning') {
      d.setDate(d.getDate() + 1);
      d.setHours(9, 0, 0, 0);
    } else if (type === 'evening') {
      d.setDate(d.getDate() + 1);
      d.setHours(18, 0, 0, 0);
    }
    setScheduledTime(toLocalDateTimeLocalString(d));
  };

  const [isScheduled, setIsScheduled] = React.useState(false);
  const [scheduledDiff, setScheduledDiff] = React.useState<{ text: string; isPast: boolean } | null>(null);
  const [isEditingQuickTags, setIsEditingQuickTags] = React.useState(false);

  React.useEffect(() => {
    if (!scheduledTime) {
      setIsScheduled(false);
      setScheduledDiff(null);
      return;
    }
    const target = new Date(scheduledTime).getTime();
    const nowTime = Date.now();
    setIsScheduled(target > nowTime);

    const diffMs = target - nowTime;
    if (diffMs <= 0) {
      setScheduledDiff({ text: t('scheduleTimeInPast'), isPast: true });
      return;
    }
    const diffHrs = Math.floor(diffMs / (1000 * 60 * 60));
    const days = Math.floor(diffHrs / 24);
    const remainingHrs = diffHrs % 24;

    let durationText = '';
    if (days > 0) durationText += `${days} ${t('scheduleDaysShort')} `;
    if (remainingHrs > 0) durationText += `${remainingHrs} ${t('scheduleHoursShort')} `;
    const BCP47_LOCALES: Record<string, string> = { uk: 'uk-UA', es: 'es-ES', ko: 'ko-KR', en: 'en-US' };
    const localeCode = BCP47_LOCALES[lang] || 'en-US';
    setScheduledDiff({
      text: t('scheduledForLabel')
        .replace('{date}', new Date(scheduledTime).toLocaleString(localeCode))
        .replace('{duration}', durationText),
      isPast: false
    });
  }, [scheduledTime, lang, t]);

  const suggestions = React.useMemo(() => {
    const list: string[] = [];
    const currentTags = (pubTags || '').split(/\s+/).filter(Boolean);
    const firstTag = currentTags[0];
    if (firstTag) {
      const matchedComm = COMMUNITIES.find(c => c.tags.includes(firstTag));
      if (matchedComm) {
        matchedComm.tags.forEach(tag => {
          if (tag !== firstTag && !currentTags.includes(tag) && !list.includes(tag)) {
            list.push(tag);
          }
        });
      }
    }
    if (tagGroups && tagGroups.length > 0) {
      tagGroups.forEach((group: TagGroup) => {
        group.tags.forEach((tag: string) => {
          if (!currentTags.includes(tag) && !list.includes(tag)) list.push(tag);
        });
      });
    }
    if (list.length < 4) {
      COMMON_TAGS.forEach(tag => {
        if (!currentTags.includes(tag) && !list.includes(tag) && list.length < 6) list.push(tag);
      });
    }
    return list.slice(0, 8);
  }, [pubTags, tagGroups]);

  const handleAddQuickTag = async () => {
    if (!promptDialog) return;
    const tag = await promptDialog(t('promptNewQuickTag'));
    if (!tag) return;
    const cleanTag = tag.toLowerCase().replace(/[^a-z0-9-]/g, '').replace(/^[^a-z]+/, '').trim();
    if (!cleanTag) {
      notify(t('errTagMustStartWithLetter'), 'error');
      return;
    }
    if (quickTags.includes(cleanTag)) {
      notify(t('errTagAlreadyInList'), 'error');
      return;
    }
    const updated = [...quickTags, cleanTag];
    setQuickTags(updated);
    localStorage.setItem('steem_quick_tags_v1', JSON.stringify(updated));
    notify(t('tagAddedNotify').replace('{tag}', cleanTag), 'success');
  };

  const handleRemoveQuickTag = (tagToRemove: string) => {
    const updated = quickTags.filter(item => item !== tagToRemove);
    setQuickTags(updated);
    localStorage.setItem('steem_quick_tags_v1', JSON.stringify(updated));
  };

  const activeUser = authType === 'VAULT' ? selectedVaultUser : username;
  const effectiveTitle = React.useMemo(() => {
    if (editingPermlink && !allowTitleChangeInEdit && editingOriginalTitle != null) {
      return editingOriginalTitle;
    }
    if (pubTitle?.trim()) return pubTitle;
    const firstLine = (contentForPublish || '').split('\n')[0] || '';
    return firstLine.replace(/[#*`]/g, '').trim().substring(0, 100);
  }, [editingPermlink, allowTitleChangeInEdit, editingOriginalTitle, pubTitle, contentForPublish]);

  const preflight = React.useMemo(
    () =>
      inspectPostPreflight({
        title: effectiveTitle,
        body: contentForPublish || '',
        tags: pubTags || '',
      }),
    [effectiveTitle, contentForPublish, pubTags]
  );

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      icon={Rocket}
      title={t('publishToSteem')}
      modalKey="modal-publish"
      bodyClassName="p-5 sm:p-6 space-y-4 max-h-[70vh] overflow-y-auto custom-scrollbar flex-1"
      footer={
        <div className="p-4 sm:p-5 bg-[var(--bg-main)]/40 border-t border-[var(--border-color)] flex flex-col gap-2">
          {isScheduled ? (
            <button
              onClick={addToQueue}
              disabled={pubLog.type === 'loading'}
              className="btn-primary w-full py-3.5 text-xs sm:text-sm bg-indigo-600 hover:bg-indigo-500 border-indigo-400"
              style={{ backgroundColor: 'var(--accent-hex)' }}
            >
              <Calendar size={18} className="stroke-[2.5px]" />
              {t('schedulePublishBtn')}
            </button>
          ) : (
            <button
              onClick={handlePublish}
              disabled={pubLog.type === 'loading' || preflight.hasBlockingErrors}
              className="btn-primary w-full py-3.5 text-xs sm:text-sm disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {pubLog.type === 'loading' ? (
                <div className="w-5 h-5 border-2 border-current/30 border-t-current rounded-full animate-spin" />
              ) : <Rocket size={18} className="stroke-[2.5px]" />}
              {t('publish')}
            </button>
          )}
          {!isScheduled && (
            <button onClick={addToQueue} className="btn-secondary w-full py-2.5 text-xs">
              <ListIcon size={16} />
              {t('addToQueue')}
            </button>
          )}
        </div>
      }
    >
      <PublishAccountSelector
        authType={authType}
        setAuthType={setAuthType}
        username={username}
        setUsername={setUsername}
        isVaultInitialized={isVaultInitialized}
        isUnlocked={isUnlocked}
        vaultAccounts={vaultAccounts}
        selectedVaultUser={selectedVaultUser}
        setSelectedVaultUser={setSelectedVaultUser}
        vaultPin={vaultPin}
        setVaultPin={setVaultPin}
        initVault={initVault}
        setActiveModal={setActiveModal}
        editingPermlink={editingPermlink}
        setEditingPermlink={setEditingPermlink}
        setEditingOriginalTitle={setEditingOriginalTitle}
        setAllowTitleChangeInEdit={setAllowTitleChangeInEdit}
        notify={notify}
        t={t}
      />

      <div className="space-y-3">
        <PublishTitleField
          pubTitle={pubTitle}
          setPubTitle={setPubTitle}
          editingPermlink={editingPermlink}
          editingOriginalTitle={editingOriginalTitle}
          allowTitleChangeInEdit={allowTitleChangeInEdit}
          setAllowTitleChangeInEdit={setAllowTitleChangeInEdit}
          setIsPubTitleManuallyEdited={setIsPubTitleManuallyEdited}
          removeTitleLine={removeTitleLine}
          setRemoveTitleLine={setRemoveTitleLine}
          t={t}
        />

        <PublishTagsSection
          pubTags={pubTags}
          setPubTags={setPubTags}
          setActiveModal={setActiveModal}
          quickTags={quickTags}
          isEditingQuickTags={isEditingQuickTags}
          setIsEditingQuickTags={setIsEditingQuickTags}
          handleAddQuickTag={handleAddQuickTag}
          handleRemoveQuickTag={handleRemoveQuickTag}
          suggestions={suggestions}
          pinTag={pinTag}
          t={t}
        />

        <PublishRewardTypeSelector rewardType={rewardType} setRewardType={setRewardType} t={t} />

        <div className="pt-2 border-t border-[var(--border-color)] space-y-3">
          <button
            onClick={() => setShowAdvancedPublish(!showAdvancedPublish)}
            className="flex items-center gap-2 text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest hover:text-cyan-400 transition-colors cursor-pointer"
          >
            {showAdvancedPublish ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            {t('beneficiaries')} &amp; {t('schedule')}
          </button>

          <AnimatePresence>
            {showAdvancedPublish && (
              <motion.div
                key="publish-advanced-section"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="space-y-4 overflow-hidden"
              >
                <PublishScheduleSection
                  scheduledTime={scheduledTime}
                  setScheduledTime={(val) => {
                    setScheduleReason?.('manual');
                    setScheduledTime(val);
                  }}
                  scheduledDiff={scheduledDiff}
                  handleApplyPreset={(preset) => {
                    setScheduleReason?.('manual');
                    handleApplyPreset(preset);
                  }}
                  t={t}
                />
                <PublishBeneficiariesSection
                  beneficiaries={beneficiaries}
                  setBeneficiaries={setBeneficiaries}
                  benName={benName}
                  setBenName={setBenName}
                  benWeight={benWeight}
                  setBenWeight={setBenWeight}
                  mentions={mentions}
                  contentForPublish={contentForPublish}
                  extractMentions={extractMentions}
                  setActiveModal={setActiveModal}
                  t={t}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <PublishChecklistCard
        activeUser={activeUser}
        pubTitle={effectiveTitle}
        pubTags={pubTags}
        contentForPublish={contentForPublish}
        preflight={preflight}
        onScheduleAtRecovery={(dateTimeLocal) => {
          setScheduleReason?.('rc_recovery');
          setScheduledTime(dateTimeLocal);
          setShowAdvancedPublish(true);
          notify(t('rcScheduledTimeApplied'), 'success');
        }}
        t={t}
      />

      <PublishNodeStatusSection isOpen={isOpen} t={t} />

      <PublishSignatureAndStatus contentForPublish={contentForPublish} pubLog={pubLog} t={t} />
    </BaseModal>
  );
};
