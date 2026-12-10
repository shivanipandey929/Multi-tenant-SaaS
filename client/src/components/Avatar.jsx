import { useState } from 'react';
import { getInitials } from '../utils/format';

export function Avatar({ name = 'User', avatarUrl = null, size = 'md', className = '' }) {
  const [imgFailed, setImgFailed] = useState(false);

  const sizeMap = {
    xs: 'h-6 w-6 text-[10px]',
    sm: 'h-8 w-8 text-xs',
    md: 'h-9 w-9 text-xs',
    lg: 'h-12 w-12 text-sm',
    xl: 'h-16 w-16 text-lg',
  };

  const dims = sizeMap[size] || sizeMap.md;

  if (avatarUrl && !imgFailed) {
    return (
      <img
        src={avatarUrl}
        alt={name}
        onError={() => setImgFailed(true)}
        className={`${dims} shrink-0 rounded-xl object-cover ring-1 ring-[var(--border)] ${className}`}
      />
    );
  }

  return (
    <div
      className={`${dims} flex shrink-0 items-center justify-center rounded-xl font-bold ${className}`}
      style={{
        backgroundColor: 'var(--primary)',
        color: 'var(--primary-contrast)',
      }}
      aria-label={name}
    >
      {getInitials(name)}
    </div>
  );
}
