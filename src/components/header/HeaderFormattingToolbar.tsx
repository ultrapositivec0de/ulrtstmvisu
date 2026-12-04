import React from 'react';
import {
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

interface HeaderFormattingToolbarProps {
  isHeaderCompact: boolean;
  TOOLS_MAP: Record<string, { label: string | React.ReactNode; action: (e?: React.MouseEvent) => void }>;
  activeFormats: any;
  t: (key: any) => string;
}

export const HeaderFormattingToolbar: React.FC<HeaderFormattingToolbarProps> = ({
  isHeaderCompact,
  TOOLS_MAP,
  activeFormats,
  t
}) => {
  return (
    <div
      className={cn("flex-1 min-w-0 px-1 items-center justify-center relative group/tools overflow-hidden", isHeaderCompact ? "hidden" : "flex")}
      onWheel={(e) => {
        const container = e.currentTarget.querySelector('.tools-scroll-container');
        if (container && e.deltaY !== 0) container.scrollLeft += e.deltaY;
      }}
    >
      <div data-tour="format-toolbar" className="tools-scroll-container mx-auto flex items-center justify-start gap-0.5 bg-[var(--bg-card)]/30 p-0.5 rounded-xl border border-subtle-token overflow-x-auto no-scrollbar scroll-smooth whitespace-nowrap max-w-full">
        <IconButton key="header-tool-B" id="header-tool-B" data-tool="B" icon={Bold} onClick={() => TOOLS_MAP['B']?.action()} title={t('bold')} ariaLabel={t('bold')} className="shrink-0 size-8" active={activeFormats.bold} />
        <IconButton key="header-tool-I" id="header-tool-I" data-tool="I" icon={Italic} onClick={() => TOOLS_MAP['I']?.action()} title={t('italic')} ariaLabel={t('italic')} className="shrink-0 size-8" active={activeFormats.italic} />
        <IconButton key="header-tool-S" id="header-tool-S" data-tool="S" icon={Strikethrough} onClick={() => TOOLS_MAP['S']?.action()} title={t('strike')} ariaLabel={t('strike')} className="shrink-0 size-8" active={activeFormats.strikethrough} />
        <button key="header-tool-sub" id="header-tool-sub" data-tool="sub" type="button" onMouseDown={(e) => e.preventDefault()} onPointerDown={(e) => e.preventDefault()} onClick={() => TOOLS_MAP['sub']?.action()} title={t('subscript')} aria-label={t('subscript')} className={cn("size-8 flex items-center justify-center hover:surface-card-hover rounded-lg text-[10px] font-black shrink-0", activeFormats.sub ? "bg-cyan-500/20 text-cyan-400 ring-1 ring-cyan-500/50" : "text-muted-token")}>X₂</button>
        <button key="header-tool-sup" id="header-tool-sup" data-tool="sup" type="button" onMouseDown={(e) => e.preventDefault()} onPointerDown={(e) => e.preventDefault()} onClick={() => TOOLS_MAP['sup']?.action()} title={t('superscript')} aria-label={t('superscript')} className={cn("size-8 flex items-center justify-center hover:surface-card-hover rounded-lg text-[10px] font-black shrink-0", activeFormats.sup ? "bg-cyan-500/20 text-cyan-400 ring-1 ring-cyan-500/50" : "text-muted-token")}>X²</button>
        <button key="header-tool-Color" id="header-tool-Color" data-tool="Color" type="button" onMouseDown={(e) => e.preventDefault()} onPointerDown={(e) => e.preventDefault()} onClick={() => TOOLS_MAP['Color']?.action()} title={t('redText')} aria-label={t('redText')} className={cn("size-8 flex items-center justify-center hover:surface-card-hover rounded-lg text-[10px] font-black shrink-0 transition-colors", activeFormats.phishy ? "bg-red-500/20 text-red-400 ring-1 ring-red-500/50" : "text-red-500")}>A</button>
        <div key="header-sep-1" className="h-4 w-px bg-[var(--border-subtle)] mx-0 shrink-0" />
        <button key="header-tool-H1" id="header-tool-H1" data-tool="H1" type="button" onMouseDown={(e) => e.preventDefault()} onPointerDown={(e) => e.preventDefault()} onClick={() => TOOLS_MAP['H1']?.action()} title={t('h1')} aria-label={t('h1')} className="size-8 flex items-center justify-center hover:surface-card-hover rounded-lg text-[10px] font-black text-muted-token shrink-0">H1</button>
        <button key="header-tool-H2" id="header-tool-H2" data-tool="H2" type="button" onMouseDown={(e) => e.preventDefault()} onPointerDown={(e) => e.preventDefault()} onClick={() => TOOLS_MAP['H2']?.action()} title={t('h2')} aria-label={t('h2')} className="size-8 flex items-center justify-center hover:surface-card-hover rounded-lg text-[10px] font-black text-muted-token shrink-0">H2</button>
        <button key="header-tool-H3" id="header-tool-H3" data-tool="H3" type="button" onMouseDown={(e) => e.preventDefault()} onPointerDown={(e) => e.preventDefault()} onClick={() => TOOLS_MAP['H3']?.action()} title={t('h3')} aria-label={t('h3')} className="size-8 flex items-center justify-center hover:surface-card-hover rounded-lg text-[10px] font-black text-muted-token shrink-0">H3</button>
        <div key="header-sep-2" className="h-4 w-px bg-[var(--border-subtle)] mx-0 shrink-0" />
        <IconButton key="header-tool-Left" id="header-tool-Left" data-tool="Left" icon={AlignLeft} onClick={() => TOOLS_MAP['Left']?.action()} title={t('leftText')} ariaLabel={t('leftText')} className="shrink-0 size-8" />
        <IconButton key="header-tool-Center" id="header-tool-Center" data-tool="Center" icon={AlignCenter} onClick={() => TOOLS_MAP['Center']?.action()} title={t('center')} ariaLabel={t('center')} className="shrink-0 size-8" />
        <IconButton key="header-tool-Right" id="header-tool-Right" data-tool="Right" icon={AlignRight} onClick={() => TOOLS_MAP['Right']?.action()} title={t('rightText')} ariaLabel={t('rightText')} className="shrink-0 size-8" />
        <IconButton key="header-tool-Justify" id="header-tool-Justify" data-tool="Justify" icon={AlignJustify} onClick={() => TOOLS_MAP['Justify']?.action()} title={t('justify')} ariaLabel={t('justify')} className="shrink-0 size-8" />
        <div key="header-sep-3" className="h-4 w-px bg-[var(--border-subtle)] mx-0 shrink-0" />
        <IconButton key="header-tool-Quote" id="header-tool-Quote" data-tool="Quote" icon={Quote} onClick={() => TOOLS_MAP['Quote']?.action()} title={t('quote')} ariaLabel={t('quote')} className="shrink-0 size-8" />
        <IconButton key="header-tool-List" id="header-tool-List" data-tool="List" icon={ListIcon} onClick={() => TOOLS_MAP['List']?.action()} title={t('listBullet')} ariaLabel={t('listBullet')} className="shrink-0 size-8" />
        <IconButton key="header-tool-Num" id="header-tool-Num" data-tool="Num" icon={ListOrdered} onClick={() => TOOLS_MAP['Num']?.action()} title={t('listOrdered')} ariaLabel={t('listOrdered')} className="shrink-0 size-8" />
        <IconButton key="header-tool-HR" id="header-tool-HR" data-tool="HR" icon={Minus} onClick={() => TOOLS_MAP['HR']?.action()} title={t('hr')} ariaLabel={t('hr')} className="shrink-0 size-8" />
        <button key="header-tool-Esc" id="header-tool-Esc" data-tool="Esc" type="button" onMouseDown={(e) => e.preventDefault()} onPointerDown={(e) => e.preventDefault()} onClick={() => TOOLS_MAP['Esc']?.action()} title={t('escapeChar')} aria-label={t('escapeChar')} className="size-8 flex items-center justify-center hover:surface-card-hover rounded-lg text-[11px] font-mono font-bold text-muted-token shrink-0">\</button>
        <div key="header-sep-4" className="h-4 w-px bg-[var(--border-subtle)] mx-0 shrink-0" />
        <IconButton key="header-tool-Link" id="header-tool-Link" data-tool="Link" icon={LinkIcon} onClick={() => TOOLS_MAP['Link']?.action()} title={t('link')} ariaLabel={t('link')} className="shrink-0 size-8" />
        <IconButton key="header-tool-Inline" id="header-tool-Inline" data-tool="Inline" icon={Terminal} onClick={() => TOOLS_MAP['Inline']?.action()} title={t('inlineCode')} ariaLabel={t('inlineCode')} className="shrink-0 size-8" active={activeFormats.code} />
        <IconButton key="header-tool-Code" id="header-tool-Code" data-tool="Code" icon={Code} onClick={() => TOOLS_MAP['Code']?.action()} title={t('codeBlock')} ariaLabel={t('codeBlock')} className="shrink-0 size-8" />
        <IconButton key="header-tool-Indent" id="header-tool-Indent" data-tool="Indent" icon={Indent} onClick={() => TOOLS_MAP['Indent']?.action()} title={t('indent')} ariaLabel={t('indent')} className="shrink-0 size-8" />
        <div key="header-sep-5" className="h-4 w-px bg-[var(--border-subtle)] mx-0 shrink-0" />
        <IconButton key="header-tool-Table" id="header-tool-Table" data-tool="Table" icon={LayoutGrid} onClick={(e) => TOOLS_MAP['Table']?.action(e)} title={t('table')} ariaLabel={t('table')} className="shrink-0 size-8" />
        <IconButton key="header-tool-Separator" id="header-tool-Separator" data-tool="Separator" icon={SplitSquareHorizontal} onClick={() => TOOLS_MAP['Separator']?.action()} title={t('tableSelector1ColSep')} ariaLabel={t('tableSelector1ColSep')} className="shrink-0 size-8" />
        <IconButton key="header-tool-Import" id="header-tool-Import" data-tool="Import" icon={TableIcon} onClick={() => TOOLS_MAP['Import']?.action()} title={t('importTable')} ariaLabel={t('importTable')} className="shrink-0 size-8" />
        <div key="header-sep-6" className="h-4 w-px bg-[var(--border-subtle)] mx-0 shrink-0" />
        <IconButton key="header-tool-Img" id="header-tool-Img" data-tool="Img" icon={ImageIcon} onClick={() => TOOLS_MAP['Img']?.action()} title={t('insertLocalImage')} ariaLabel={t('insertLocalImage')} className="shrink-0 size-8" />
        <IconButton key="header-tool-Gallery" id="header-tool-Gallery" data-tool="Gallery" icon={Images} onClick={() => TOOLS_MAP['Gallery']?.action()} title={t('miniGallery')} ariaLabel={t('miniGallery')} className="shrink-0 size-8" />
        <IconButton key="header-tool-Video" id="header-tool-Video" data-tool="Video" icon={Video} onClick={() => TOOLS_MAP['Video']?.action()} title={t('videoEmbedTitle')} ariaLabel={t('videoEmbedTitle')} className="shrink-0 size-8" />
        <button key="header-tool-Caption" id="header-tool-Caption" data-tool="Caption" type="button" onMouseDown={(e) => e.preventDefault()} onPointerDown={(e) => e.preventDefault()} onClick={() => TOOLS_MAP['Caption']?.action()} title={t('captionShort')} aria-label={t('captionShort')} className="size-8 flex items-center justify-center hover:surface-card-hover rounded-lg text-[9px] font-bold text-muted-token shrink-0 uppercase tracking-tighter">Cap</button>
        <div key="header-sep-7" className="h-4 w-px bg-[var(--border-subtle)] mx-0 shrink-0" />
        <IconButton key="header-tool-Mentions" id="header-tool-Mentions" data-tool="Mentions" icon={AtSign} onClick={() => TOOLS_MAP['Mentions']?.action()} title={t('mentions')} ariaLabel={t('mentions')} className="shrink-0 size-8" />
        <IconButton key="header-tool-Templates" id="header-tool-Templates" data-tool="Templates" icon={FileText} onClick={() => TOOLS_MAP['Templates']?.action()} title={t('templates')} ariaLabel={t('templates')} className="shrink-0 size-8" />
      </div>
    </div>
  );
};
