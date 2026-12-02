import React from 'react';

interface RaLogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<RaLogoProps['size']>, string> = {
  xs: 'w-6 h-6',
  sm: 'w-7 h-7',
  md: 'w-9 h-9',
  lg: 'w-12 h-12',
};

export const RaLogo: React.FC<RaLogoProps> = ({ size = 'sm', className = '' }) => {
  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 rounded-[22%] overflow-hidden bg-black select-none ${SIZE_CLASSES[size]} ${className}`}
      aria-hidden="true"
    >
      <img
        src="/assets/aistudio/file_000000008c588211858cd9211dd76b34_251ae603.png"
        alt="RA Logo"
        className="w-full h-full object-cover"
        referrerPolicy="no-referrer"
      />
    </span>
  );
};
