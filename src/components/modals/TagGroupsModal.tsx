import { Tags, Trash2, Star } from 'lucide-react';
import { BaseModal } from './BaseModal';
import { cn } from '../../lib/utils';

export interface TagGroup {
  id: string;
  name: string;
  tags: string[];
}

interface TagGroupsModalProps {
  isOpen: boolean;
  onClose: () => void;
  tagGroups: TagGroup[];
  setTagGroups: (groups: TagGroup[]) => void;
  pubTags: string;
  setPubTags: (tags: string) => void;
  promptDialog: (title: string, defaultValue?: string) => Promise<string | null>;
  confirmDialog: (msg: string) => Promise<boolean>;
  pinTag: (tag: string) => void;
  t: (key: any) => string;
}

export const TagGroupsModal: React.FC<TagGroupsModalProps> = ({
  isOpen,
  onClose,
  tagGroups,
  setTagGroups,
  pubTags,
  setPubTags,
  promptDialog,
  confirmDialog,
  pinTag,
  t
}) => {
  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      size="md"
      icon={Tags}
      title={t('tagGroups')}
      modalKey="modal-tag-groups"
      bodyClassName="p-5 sm:p-6 space-y-4"
      footer={
        <div className="p-4 sm:p-5 bg-[var(--bg-main)]/40 border-t border-[var(--modal-border)] flex justify-end shrink-0 w-full">
          <button 
            type="button"
            onClick={onClose}
            className="btn-primary text-xs sm:text-sm w-full sm:w-auto"
          >
            {t('done')}
          </button>
        </div>
      }
    >
      <button 
        onClick={async () => {
          const name = await promptDialog(t('addTagGroup'));
          if (!name) return;
          const tags = await promptDialog(t('tagsPlaceholder'));
          if (!tags) return;
          const newGroup: TagGroup = {
            id: Date.now().toString(),
            name,
            tags: tags.split(/\s+/).filter(Boolean)
          };
          setTagGroups([...tagGroups, newGroup]);
        }}
        className="btn-primary w-full text-xs sm:text-sm"
      >
        {t('addTagGroup')}
      </button>

      <div className="space-y-2 max-h-[55vh] overflow-y-auto custom-scrollbar pr-1">
        {tagGroups.map((group, gIdx) => (
          <div 
            key={group.id || `group-${gIdx}`} 
            className="p-3 bg-[var(--bg-main)]/50 border border-[var(--border-color)] rounded-xl group hover:border-cyan-500/30 transition-colors"
          >
            <div className="flex justify-between items-center mb-2">
              <button 
                onClick={() => {
                  const currentTags = pubTags.split(/\s+/).filter(Boolean);
                  const nextTags = [...currentTags];
                  group.tags.forEach(tag => {
                    if (!nextTags.includes(tag)) nextTags.push(tag);
                  });
                  setPubTags(nextTags.join(' '));
                }}
                className="font-bold text-xs sm:text-sm text-[var(--text-main)] hover:text-cyan-400 transition-colors text-left"
              >
                {group.name} <span className="text-[var(--text-muted)] font-normal text-xs">({t('applyGroup')})</span>
              </button>
              <button 
                onClick={async () => {
                  if (await confirmDialog(t('delete') + '?')) {
                    setTagGroups(tagGroups.filter(g => g.id !== group.id));
                  }
                }}
                className="text-[var(--text-muted)] hover:text-red-400 opacity-80 sm:opacity-0 group-hover:opacity-100 transition-opacity p-1 cursor-pointer"
                title={t('delete')}
              >
                <Trash2 size={16} />
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {group.tags.filter(Boolean).map((tag, tIdx) => {
                const isSelected = pubTags.split(/\s+/).includes(tag);
                return (
                  <div 
                    key={`group-${group.id || gIdx}-tag-${tag}-${tIdx}`}
                    className="flex items-center gap-0.5 shrink-0"
                  >
                    <button 
                      type="button"
                      onClick={() => {
                        const currentTags = pubTags.split(/\s+/).filter(Boolean);
                        if (currentTags.includes(tag)) {
                          setPubTags(currentTags.filter(t => t !== tag).join(' '));
                        } else {
                          setPubTags([...currentTags, tag].join(' '));
                        }
                      }}
                      className={cn(
                        "text-xs px-2.5 py-1 rounded-l-lg transition-colors font-medium cursor-pointer h-7 flex items-center justify-center border-y border-l",
                        isSelected 
                          ? "bg-[rgb(var(--accent-color))] border-[rgb(var(--accent-color))] text-[var(--text-on-accent)] shadow-sm" 
                          : "bg-[var(--bg-card)] border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-main)]"
                      )}
                    >
                      #{tag}
                    </button>
                    <button
                      type="button"
                      onClick={() => pinTag(tag)}
                      className={cn(
                        "px-1.5 rounded-r-lg border-y border-r transition-all h-7 flex items-center justify-center hover:text-amber-400 cursor-pointer",
                        isSelected
                          ? "bg-[rgb(var(--accent-color))] border-[rgb(var(--accent-color))] text-[var(--text-on-accent)] opacity-90"
                          : "bg-[var(--bg-card)] border-[var(--border-color)] text-[var(--text-muted)] hover:border-[var(--text-muted)]"
                      )}
                      title={t('pinTagQuickSelect')}
                    >
                      <Star size={10} className="stroke-[2.5]" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
        {tagGroups.length === 0 && (
          <p className="text-center text-xs text-[var(--text-muted)] py-6">
            {t('noTagGroups')}
          </p>
        )}
      </div>
    </BaseModal>
  );
};
