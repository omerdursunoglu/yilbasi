import type { SelectHTMLAttributes } from 'react';
import { ChevronDown } from 'lucide-react';

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  wrapperClassName?: string;
  iconClassName?: string;
  compact?: boolean;
}

/**
 * Styled native select with a consistently positioned custom chevron icon.
 */
export function Select({
  wrapperClassName = '',
  iconClassName = 'text-[#5F2F48] dark:text-[#DAB5C9]',
  compact = false,
  className = '',
  disabled,
  children,
  ...props
}: SelectProps) {
  return (
    <div className={`relative ${wrapperClassName}`}>
      <select
        {...props}
        disabled={disabled}
        className={`appearance-none ${compact ? 'pr-7' : 'pr-9'} ${className}`}
      >
        {children}
      </select>
      <ChevronDown
        aria-hidden="true"
        className={`pointer-events-none absolute top-1/2 -translate-y-1/2 transition-opacity ${
          compact ? 'right-2 h-3.5 w-3.5' : 'right-3 h-4 w-4'
        } ${disabled ? 'opacity-40' : 'opacity-80'} ${iconClassName}`}
      />
    </div>
  );
}
