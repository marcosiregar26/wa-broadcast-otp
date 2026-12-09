export function Empty({ className = '', children, ...props }) {
  return (
    <div
      className={`flex min-w-0 flex-1 flex-col items-center justify-center gap-4 rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-6 text-center ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function EmptyHeader({ className = '', children, ...props }) {
  return (
    <div className={`flex max-w-sm flex-col items-center gap-2 text-center ${className}`} {...props}>
      {children}
    </div>
  );
}

export function EmptyMedia({ variant = 'icon', className = '', children, ...props }) {
  const styles =
    variant === 'icon'
      ? 'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70 [&>svg]:h-5 [&>svg]:w-5'
      : 'flex shrink-0 items-center justify-center';

  return (
    <div className={`${styles} ${className}`} {...props}>
      {children}
    </div>
  );
}

export function EmptyTitle({ className = '', children, ...props }) {
  return (
    <div className={`text-sm font-bold tracking-tight text-slate-900 ${className}`} {...props}>
      {children}
    </div>
  );
}

export function EmptyDescription({ className = '', children, ...props }) {
  return (
    <div className={`text-xs leading-relaxed text-slate-500 ${className}`} {...props}>
      {children}
    </div>
  );
}

export function EmptyContent({ className = '', children, ...props }) {
  return (
    <div className={`flex w-full max-w-sm flex-col items-center gap-2 text-xs ${className}`} {...props}>
      {children}
    </div>
  );
}
