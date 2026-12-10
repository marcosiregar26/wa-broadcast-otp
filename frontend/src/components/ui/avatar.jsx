import { useEffect, useState } from 'react';

export function Avatar({ size = 'default', className = '', children, ...props }) {
  const sizeClass =
    size === 'sm'
      ? 'h-8 w-8 text-xs'
      : size === 'lg'
        ? 'h-12 w-12 text-base'
        : size === 'xl'
          ? 'h-24 w-24 text-2xl'
          : 'h-10 w-10 text-sm';

  return (
    <span
      className={`relative inline-flex shrink-0 overflow-hidden rounded-full bg-emerald-700 text-white ${sizeClass} ${className}`}
      {...props}
    >
      {children}
    </span>
  );
}

export function AvatarImage({ src, alt = '', className = '' }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) return null;
  return (
    <img
      src={src}
      alt={alt}
      onError={() => setFailed(true)}
      className={`absolute inset-0 z-10 h-full w-full object-cover ${className}`}
    />
  );
}

export function AvatarFallback({ className = '', children }) {
  return (
    <span
      className={`flex h-full w-full items-center justify-center rounded-full bg-emerald-700 font-bold uppercase text-white ${className}`}
    >
      {children}
    </span>
  );
}
