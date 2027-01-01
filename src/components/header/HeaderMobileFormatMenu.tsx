import React from 'react';
import {
  Type,
  ChevronDown,
  Bold,
  Italic,
  Strikethrough,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  Quote,
  Link as LinkIcon,
  Minus,
  Terminal,
  Code,
  Indent,
  LayoutGrid,
  SplitSquareHorizontal,
  Table as TableIcon,
  AtSign,
  FileText,
  List as ListIcon,
  ListOrdered,
  Image as ImageIcon,
  Images,
  Video
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { IconButton } from '../common/IconButton';

interface HeaderMobileFormatMenuProps {
  isHeaderCompact: boolean;
  showMobileToolsOpen: boolean;
  setShowMobileToolsOpen: (open: boolean) => void;
  setShowMobileTools1: (open: boolean) => void;
  setShowMobileTools2: (open: boolean) => void;
  setShowNotificationList: (show: boolean) => void;
  setShowLangMenu: (show: boolean) => void;
  TOOLS_MAP: Record<string, { label: string | React.ReactNode; action: (e?: React.MouseEvent) => void }>;
  activeFormats: any;
  t: (key: any) => string;
}

export const HeaderMobileFormatMenu: React.FC<HeaderMobileFormatMenuProps> = ({
  isHeaderCompact,
  showMobileToolsOpen,
  setShowMobileToolsOpen,
  setShowMobileTools1,
  setShowMobileTools2,
  setShowNotificationList,
  setShowLangMenu,
  TOOLS_MAP,
  activeFormats,
  t
}) => {
  return (
    <div className={cn("relative mobile-tools-container shrink-0", !isHeaderCompact ? "hidden" : "flex")}>
      <button
        id="mobile-format-tools-btn"
        data-tour="format-toolbar"
        onMouseDown={(e) => e.preventDefault()}
        onClick={(e) => {
          e.stopPropagation();
          const nextState = !showMobileToolsOpen;
          setShowMobileToolsOpen(nextState);
          if (nextState) {
            setShowMobileTools1(false);
            setShowMobileTools2(false);
            setShowNotificationList(false);
            setShowLangMenu(false);
          }
        }}
        className="flex shrink-0 items-center justify-center bg-[var(--bg-card)]/40 px-1.5 min-[400px]:px-2 sm:px-2.5 py-1 rounded-xl border border-subtle-token text-secondary hover:text-primary hover:bg-[var(--bg-card-hover)]/50 transition-all gap-1 h-8 sm:h-9"
        title={t('formatting')}
      >
        <Type className="shrink-0" style={{ width: 'var(--header-icon-size, 16px)', height: 'var(--header-icon-size, 16px)' }} />
        <ChevronDown size={12} className={cn("hidden min-[400px]:inline transition-transform duration-200 shrink-0 opacity-70", showMobileToolsOpen && "rotate-180")} />
      </button>

      {/* Tools Dropdown */}
      <div className={cn(
        "fixed top-14 left-2 right-2 sm:absolute sm:top-full sm:left-0 sm:right-auto mt-2 bg-[var(--modal-bg)] border border-[var(--border-color)] p-2.5 rounded-xl shadow-2xl z-[250] flex-col gap-2.5 max-w-[calc(100vw-1rem)] sm:w-max max-h-[75vh] overflow-y-auto custom-scrollbar mx-auto sm:mx-0",
        showMobileToolsOpen ? "flex" : "hidden"
      )}>
        {/* Group 1: Text Formatting */}
        <div className="flex flex-wrap gap-1 bg-[var(--bg-card)]/40 p-1 rounded-lg items-center">
          <IconButton id="mobile-tool-B" data-tool="B" icon={Bold} onClick={() => { TOOLS_MAP['B']?.action(); setShowMobileToolsOpen(false); }} title={t('bold')} ariaLabel={t('bold')} className="shrink-0 size-8" active={activeFormats.bold} />
          <IconButton id="mobile-tool-I" data-tool="I" icon={Italic} onClick={() => { TOOLS_MAP['I']?.action(); setShowMobileToolsOpen(false); }} title={t('italic')} ariaLabel={t('italic')} className="shrink-0 size-8" active={activeFormats.italic} />
          <IconButton id="mobile-tool-S" data-tool="S" icon={Strikethrough} onClick={() => { TOOLS_MAP['S']?.action(); setShowMobileToolsOpen(false); }} title={t('strike')} ariaLabel={t('strike')} className="shrink-0 size-8" active={activeFormats.strikethrough} />
          <button id="mobile-tool-sub" data-tool="sub" type="button" onMouseDown={(e) => e.preventDefault()} onPointerDown={(e) => e.preventDefault()} onClick={() => { TOOLS_MAP['sub']?.action(); setShowMobileToolsOpen(false); }} title={t('subscript')} aria-label={t('subscript')} className={cn("size-8 flex items-center justify-center hover:surface-card-hover rounded-lg text-[10px] font-black shrink-0", activeFormats.sub ? "bg-cyan-500/20 text-cyan-400" : "text-muted-token")}>X₂</button>
          <button id="mobile-tool-sup" data-tool="sup" type="button" onMouseDown={(e) => e.preventDefault()} onPointerDown={(e) => e.preventDefault()} onClick={() => { TOOLS_MAP['sup']?.action(); setShowMobileToolsOpen(false); }} title={t('superscript')} aria-label={t('superscript')} className={cn("size-8 flex items-center justify-center hover:surface-card-hover rounded-lg text-[10px] font-black shrink-0", activeFormats.sup ? "bg-cyan-500/20 text-cyan-400" : "text-muted-token")}>X²</button>
          <button id="mobile-tool-Color" data-tool="Color" type="button" onMouseDown={(e) => e.preventDefault()} onPointerDown={(e) => e.preventDefault()} onClick={() => { TOOLS_MAP['Color']?.action(); setShowMobileToolsOpen(false); }} title={t('redText')} aria-label={t('redText')} className={cn("size-8 flex items-center justify-center hover:surface-card-hover rounded-lg text-[10px] font-black shrink-0 transition-colors", activeFormats.phishy ? "bg-red-500/20 text-red-400 ring-1 ring-red-500/50" : "text-red-500")}>A</button>
        </div>
        {/* Group 2: Headings */}
        <div className="flex flex-wrap gap-1 bg-[var(--bg-card)]/40 p-1 rounded-lg">
          <button id="mobile-tool-H1" data-tool="H1" type="button" onMouseDown={(e) => e.preventDefault()} onPointerDown={(e) => e.preventDefault()} onClick={() => { TOOLS_MAP['H1']?.action(); setShowMobileToolsOpen(false); }} title={t('h1')} aria-label={t('h1')} className="size-8 flex items-center justify-center hover:surface-card-hover rounded-lg text-[10px] font-black text-muted-token shrink-0">H1</button>
          <button id="mobile-tool-H2" data-tool="H2" type="button" onMouseDown={(e) => e.preventDefault()} onPointerDown={(e) => e.preventDefault()} onClick={() => { TOOLS_MAP['H2']?.action(); setShowMobileToolsOpen(false); }} title={t('h2')} aria-label={t('h2')} className="size-8 flex items-center justify-center hover:surface-card-hover rounded-lg text-[10px] font-black text-muted-token shrink-0">H2</button>
          <button id="mobile-tool-H3" data-tool="H3" type="button" onMouseDown={(e) => e.preventDefault()} onPointerDown={(e) => e.preventDefault()} onClick={() => { TOOLS_MAP['H3']?.action(); setShowMobileToolsOpen(false); }} title={t('h3')} aria-label={t('h3')} className="size-8 flex items-center justify-center hover:surface-card-hover rounded-lg text-[10px] font-black text-muted-token shrink-0">H3</button>
        </div>
        {/* Group 3: Alignment */}
        <div className="flex flex-wrap gap-1 bg-[var(--bg-card)]/40 p-1 rounded-lg">
          <IconButton id="mobile-tool-Left" data-tool="Left" icon={AlignLeft} onClick={() => { TOOLS_MAP['Left']?.action(); setShowMobileToolsOpen(false); }} title={t('leftText')} ariaLabel={t('leftText')} className="shrink-0 size-8" />
          <IconButton id="mobile-tool-Center" data-tool="Center" icon={AlignCenter} onClick={() => { TOOLS_MAP['Center']?.action(); setShowMobileToolsOpen(false); }} title={t('center')} ariaLabel={t('center')} className="shrink-0 size-8" />
          <IconButton id="mobile-tool-Right" data-tool="Right" icon={AlignRight} onClick={() => { TOOLS_MAP['Right']?.action(); setShowMobileToolsOpen(false); }} title={t('rightText')} ariaLabel={t('rightText')} className="shrink-0 size-8" />
          <IconButton id="mobile-tool-Justify" data-tool="Justify" icon={AlignJustify} onClick={() => { TOOLS_MAP['Justify']?.action(); setShowMobileToolsOpen(false); }} title={t('justify')} ariaLabel={t('justify')} className="shrink-0 size-8" />
        </div>
        {/* Group 4: Lists, Quotes & Breaks */}
        <div className="flex flex-wrap gap-1 bg-[var(--bg-card)]/40 p-1 rounded-lg items-center">
          <IconButton id="mobile-tool-Quote" data-tool="Quote" icon={Quote} onClick={() => { TOOLS_MAP['Quote']?.action(); setShowMobileToolsOpen(false); }} title={t('quote')} ariaLabel={t('quote')} className="shrink-0 size-8" />
          <IconButton id="mobile-tool-List" data-tool="List" icon={ListIcon} onClick={() => { TOOLS_MAP['List']?.action(); setShowMobileToolsOpen(false); }} title={t('listBullet')} ariaLabel={t('listBullet')} className="shrink-0 size-8" />
          <IconButton id="mobile-tool-Num" data-tool="Num" icon={ListOrdered} onClick={() => { TOOLS_MAP['Num']?.action(); setShowMobileToolsOpen(false); }} title={t('listOrdered')} ariaLabel={t('listOrdered')} className="shrink-0 size-8" />
          <IconButton id="mobile-tool-HR" data-tool="HR" icon={Minus} onClick={() => { TOOLS_MAP['HR']?.action(); setShowMobileToolsOpen(false); }} title={t('hr')} ariaLabel={t('hr')} className="shrink-0 size-8" />
          <button id="mobile-tool-Esc" data-tool="Esc" type="button" onMouseDown={(e) => e.preventDefault()} onPointerDown={(e) => e.preventDefault()} onClick={() => { TOOLS_MAP['Esc']?.action(); setShowMobileToolsOpen(false); }} title={t('escapeChar')} aria-label={t('escapeChar')} className="size-8 flex items-center justify-center hover:surface-card-hover rounded-lg text-[11px] font-mono font-bold text-muted-token shrink-0">\</button>
        </div>
        {/* Group 5: Code & Links */}
        <div className="flex flex-wrap gap-1 bg-[var(--bg-card)]/40 p-1 rounded-lg items-center text-muted-token text-xs font-bold uppercase tracking-widest pl-2">
          <span className="shrink-0 mr-auto">{t('mobileToolsCodeGroup')}</span>
          <div className="flex items-center gap-1">
            <IconButton id="mobile-tool-Link" data-tool="Link" icon={LinkIcon} onClick={() => { TOOLS_MAP['Link']?.action(); setShowMobileToolsOpen(false); }} title={t('link')} ariaLabel={t('link')} className="shrink-0 size-8" />
            <IconButton id="mobile-tool-Inline" data-tool="Inline" icon={Terminal} onClick={() => { TOOLS_MAP['Inline']?.action(); setShowMobileToolsOpen(false); }} title={t('inlineCode')} ariaLabel={t('inlineCode')} className="shrink-0 size-8" active={activeFormats.code} />
            <IconButton id="mobile-tool-Code" data-tool="Code" icon={Code} onClick={() => { TOOLS_MAP['Code']?.action(); setShowMobileToolsOpen(false); }} title={t('codeBlock')} ariaLabel={t('codeBlock')} className="shrink-0 size-8" />
            <IconButton id="mobile-tool-Indent" data-tool="Indent" icon={Indent} onClick={() => { TOOLS_MAP['Indent']?.action(); setShowMobileToolsOpen(false); }} title={t('indent')} ariaLabel={t('indent')} className="shrink-0 size-8" />
          </div>
        </div>
        {/* Group 6: Tables */}
        <div className="flex flex-wrap gap-1 bg-[var(--bg-card)]/40 p-1 rounded-lg items-center text-muted-token text-xs font-bold uppercase tracking-widest pl-2">
          <span className="shrink-0 mr-auto">{t('table')}</span>
          <div className="flex items-center gap-1">
            <IconButton id="mobile-tool-Table" data-tool="Table" icon={LayoutGrid} onClick={(e) => { TOOLS_MAP['Table']?.action(e); setShowMobileToolsOpen(false); }} title={t('table')} ariaLabel={t('table')} className="shrink-0 size-8" />
            <IconButton id="mobile-tool-Separator" data-tool="Separator" icon={SplitSquareHorizontal} onClick={() => { TOOLS_MAP['Separator']?.action(); setShowMobileToolsOpen(false); }} title={t('tableSelector1ColSep')} ariaLabel={t('tableSelector1ColSep')} className="shrink-0 size-8" />
            <IconButton id="mobile-tool-Import" data-tool="Import" icon={TableIcon} onClick={() => { TOOLS_MAP['Import']?.action(); setShowMobileToolsOpen(false); }} title={t('importTable')} ariaLabel={t('importTable')} className="shrink-0 size-8" />
          </div>
        </div>
        {/* Group 7: Media & Gallery */}
        <div className="flex flex-wrap gap-1 bg-[var(--bg-card)]/40 p-1 rounded-lg items-center text-muted-token text-xs font-bold uppercase tracking-widest pl-2">
          <span className="shrink-0 mr-auto">{t('gallery')}</span>
          <div className="flex items-center gap-1">
            <IconButton id="mobile-tool-Img" data-tool="Img" icon={ImageIcon} onClick={() => { TOOLS_MAP['Img']?.action(); setShowMobileToolsOpen(false); }} title={t('insertLocalImage')} ariaLabel={t('insertLocalImage')} className="shrink-0 size-8" />
            <IconButton id="mobile-tool-Gallery" data-tool="Gallery" icon={Images} onClick={() => { TOOLS_MAP['Gallery']?.action(); setShowMobileToolsOpen(false); }} title={t('miniGallery')} ariaLabel={t('miniGallery')} className="shrink-0 size-8" />
            <IconButton id="mobile-tool-Video" data-tool="Video" icon={Video} onClick={() => { TOOLS_MAP['Video']?.action(); setShowMobileToolsOpen(false); }} title={t('videoEmbedTitle')} ariaLabel={t('videoEmbedTitle')} className="shrink-0 size-8" />
            <button id="mobile-tool-Caption" data-tool="Caption" type="button" onMouseDown={(e) => e.preventDefault()} onPointerDown={(e) => e.preventDefault()} onClick={() => { TOOLS_MAP['Caption']?.action(); setShowMobileToolsOpen(false); }} title={t('captionShort')} aria-label={t('captionShort')} className="size-8 flex items-center justify-center hover:surface-card-hover rounded-lg text-[9px] font-bold text-muted-token shrink-0 uppercase tracking-tighter">Cap</button>
          </div>
        </div>
        {/* Group 8: Inserts & Templates */}
        <div className="flex flex-wrap gap-1 bg-[var(--bg-card)]/40 p-1 rounded-lg">
          <IconButton id="mobile-tool-Mentions" data-tool="Mentions" icon={AtSign} onClick={() => { TOOLS_MAP['Mentions']?.action(); setShowMobileToolsOpen(false); }} title={t('mentions')} ariaLabel={t('mentions')} className="shrink-0 size-8" />
          <IconButton id="mobile-tool-Templates" data-tool="Templates" icon={FileText} onClick={() => { TOOLS_MAP['Templates']?.action(); setShowMobileToolsOpen(false); }} title={t('templates')} ariaLabel={t('templates')} className="shrink-0 size-8" />
        </div>
      </div>
    </div>
  );
};
