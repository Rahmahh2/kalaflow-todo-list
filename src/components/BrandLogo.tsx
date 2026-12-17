import React from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  subtitle?: string;
  className?: string;
}

const SIZE_MAP = {
  sm: { box: 'w-7 h-7', text: 'text-sm' },
  md: { box: 'w-8 h-8', text: 'text-base' },
  lg: { box: 'w-11 h-11', text: 'text-xl' },
};

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'md',
  showWordmark = true,
  subtitle,
  className = '',
}) => {
  const dims = SIZE_MAP[size];

  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        viewBox="0 0 36 36"
        className={`${dims.box} shrink-0 drop-shadow-xs`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="kalaflow-logo-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="var(--grad-from)" />
            <stop offset="55%" stopColor="var(--grad-via)" />
            <stop offset="100%" stopColor="var(--grad-to)" />
          </linearGradient>
        </defs>
        <rect x="0" y="0" width="36" height="36" rx="10" fill="url(#kalaflow-logo-grad)" />
        {/* Orbital chronos arc */}
        <path
          d="M26.5 14.2A9.5 9.5 0 1 0 25.2 24.4"
          fill="none"
          stroke="rgba(255,255,255,0.42)"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        {/* Rhythmic check-flow hand */}
        <path
          d="M12.5 18.4L16.4 22.2L25.8 12.2"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Timing pulse node */}
        <circle cx="26.8" cy="11.2" r="2" fill="#FFFFFF" />
      </svg>

      {showWordmark && (
        <span className="flex flex-col leading-none">
          <span
            className={`${dims.text} font-extrabold tracking-tight text-neutral-900 dark:text-neutral-50`}
          >
            Kala<span className="text-brand-gradient">Flow</span>
          </span>
          {subtitle && (
            <span className="text-[10px] font-medium text-neutral-500 dark:text-neutral-400 mt-0.5">
              {subtitle}
            </span>
          )}
        </span>
      )}
    </span>
  );
};
