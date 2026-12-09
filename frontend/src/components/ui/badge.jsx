export function Badge({ variant = 'default', className = '', children, ...props }) {
  const variantStyles =
    variant === 'destructive'
      ? 'border-transparent bg-rose-600 text-white'
      : variant === 'secondary'
      ? 'border-transparent bg-slate-100 text-slate-800'
      : variant === 'success'
      ? 'border-transparent bg-emerald-100 text-emerald-800'
      : variant === 'outline'
      ? 'border-slate-200 bg-white text-slate-700'
      : 'border-transparent bg-emerald-700 text-white';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold leading-tight transition-colors ${variantStyles} ${className}`}
      {...props}
    >
      {children}
    </span>
  );
}
