import React from 'react';
import { Check } from 'lucide-react';
import { cn } from '../../lib/utils';
import {
  THEMES_REGISTRY,
  getThemeDefinition,
  useThemeStore,
  type ThemeId,
  type ThemeRegistryItem,
} from '../../store/themeStore';
import type { TranslationKey } from '../../locales';

export interface ThemeSwatchGridProps {
  compact?: boolean;
  onSelectTheme?: (theme: ThemeRegistryItem) => void;
  t: (key: any) => string;
}

export const ThemeSwatchGrid: React.FC<ThemeSwatchGridProps> = ({
  compact = false,
  onSelectTheme,
  t,
}) => {
  const themeId = useThemeStore((s) => s.themeId);
  const setThemeId = useThemeStore((s) => s.setThemeId);

  const handleSelect = (item: ThemeRegistryItem) => {
    setThemeId(item.id);
    onSelectTheme?.(item);
  };

  const getTileLayoutClass = (idx: number, total: number) => {
    const isOddEnd = total % 2 === 1 && idx === total - 1;
    if (compact) {
      return isOddEnd
        ? 'col-span-2 flex-row items-center justify-between px-3 py-2.5 gap-3'
        : 'col-span-1 flex-col gap-1.5';
    }
    const mobileSpan = isOddEnd ? 'col-span-2' : 'col-span-1';
    const rem3 = total % 3;
    const isDesktopFull = rem3 === 1 && idx === total - 1;
    let desktopSpan = 'sm:col-span-2';
    if (isDesktopFull) {
      desktopSpan = 'sm:col-span-6';
    } else if (rem3 === 2 && idx >= total - 2) {
      desktopSpan = 'sm:col-span-3';
    }

    if (isOddEnd && isDesktopFull) {
      return `${mobileSpan} ${desktopSpan} flex-row items-center justify-between px-3 py-2.5 gap-3`;
    }
    if (isOddEnd && !isDesktopFull) {
      return `${mobileSpan} ${desktopSpan} flex-row items-center justify-between px-3 py-2.5 gap-3 sm:flex-col sm:items-stretch sm:justify-start sm:p-2 sm:gap-1.5`;
    }
    if (!isOddEnd && isDesktopFull) {
      return `${mobileSpan} ${desktopSpan} flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between sm:px-3 sm:py-2.5 sm:gap-3`;
    }
    return `${mobileSpan} ${desktopSpan} flex-col gap-1.5`;
  };

  const renderGroup = (titleKey: TranslationKey, items: ThemeRegistryItem[]) => (
    <div className="space-y-1.5">
      <p className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider px-0.5">
        {t(titleKey)}
      </p>
      <div className={cn('grid gap-1.5', compact ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-6')}>
        {items.map((item, idx) => {
          const isActive = themeId === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => handleSelect(item)}
              className={cn(
                'group flex rounded-xl border p-2 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)]',
                getTileLayoutClass(idx, items.length),
                isActive
                  ? 'border-[var(--accent)] bg-[rgb(var(--accent-color)/0.12)]'
                  : 'border-[var(--border-color)] bg-[var(--bg-card)]/60 hover:bg-[var(--bg-card-hover)]',
              )}
              aria-pressed={isActive}
              title={t(item.labelKey)}
            >
              <div className="flex items-center justify-between gap-1.5 min-w-0">
                <span className="text-[11px] font-bold text-[var(--text-main)] truncate">
                  {t(item.labelKey)}
                </span>
                {isActive && (
                  <Check size={12} className="shrink-0 text-[var(--accent)]" aria-hidden="true" />
                )}
              </div>
              <div className="flex items-center gap-1.5 shrink-0" aria-hidden="true">
                {item.swatches.map((hex, dotIdx) => (
                  <span
                    key={`${item.id}-dot-${dotIdx}`}
                    className="w-3.5 h-3.5 rounded-full border border-black/20 shrink-0"
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );

  const baseThemes = THEMES_REGISTRY.filter((item) => item.category === 'base');
  const comfortThemes = THEMES_REGISTRY.filter(
    (item) => item.category === 'comfort-dark' || item.category === 'comfort-light',
  );
  const effectThemes = THEMES_REGISTRY.filter((item) => item.category === 'effect');

  return (
    <div className="space-y-3" data-active-theme={getThemeDefinition(themeId).id}>
      {renderGroup('themeGroupBase', baseThemes)}
      {renderGroup('themeGroupComfort', comfortThemes)}
      {effectThemes.length > 0 && renderGroup('themeGroupEffects', effectThemes)}
    </div>
  );
};

export type { ThemeId };
