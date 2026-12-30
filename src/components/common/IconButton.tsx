import React from 'react';
import { cn } from '../../lib/utils';

export interface IconButtonProps {
  id?: string;
  'data-tool'?: string;
  'data-tour'?: string;
  ariaLabel?: string;
  icon: any;
  onClick: (e?: React.MouseEvent | any) => void;
  title?: string;
  className?: string;
  active?: boolean;
  size?: number;
  iconClassName?: string;
  onPointerEnter?: () => void;
  onPointerDown?: () => void;
  onFocus?: () => void;
}

export const IconButton: React.FC<IconButtonProps> = ({
  id,
  'data-tool': dataTool,
  'data-tour': dataTour,
  ariaLabel,
  icon: Icon,
  onClick,
  title,
  className,
  active = false,
  size,
  iconClassName,
  onPointerEnter,
  onPointerDown,
  onFocus
}) => (
  <button
    id={id}
    data-tool={dataTool}
    data-tour={dataTour}
    type="button"
    onClick={onClick}
    onPointerEnter={onPointerEnter}
    onFocus={onFocus}
    onMouseDown={(e) => e.preventDefault()}
    onPointerDown={(e) => {
      e.preventDefault();
      onPointerDown?.();
    }}
    title={title}
    aria-label={ariaLabel || title}
    style={{
      minWidth: 'var(--header-btn-size, 2rem)',
      minHeight: 'var(--header-btn-size, 2rem)',
    }}
    className={cn(
      "p-1.5 rounded-md transition-all duration-200 flex items-center justify-center shrink-0 cursor-pointer",
      "hover:bg-[var(--bg-card)] active:scale-95",
      active ? "bg-cyan-500/20 text-cyan-400 border border-cyan-500/30" : "text-[var(--text-muted)] hover:text-[var(--text-main)]",
      className
    )}
  >
    <Icon 
      className={cn("shrink-0 transition-transform", iconClassName)}
      style={{
        width: size ? `${size}px` : 'var(--header-icon-size, 18px)',
        height: size ? `${size}px` : 'var(--header-icon-size, 18px)',
      }}
    />
  </button>
);
