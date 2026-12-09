export function Button({
  variant = 'default',
  size = 'default',
  className = '',
  children,
  ...props
}) {
  const variantStyles =
    variant === 'outline'
      ? 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
      : variant === 'secondary'
      ? 'bg-slate-100 text-slate-800 hover:bg-slate-200'
      : variant === 'destructive'
      ? 'bg-rose-600 text-white hover:bg-rose-700'
      : variant === 'link'
      ? 'text-emerald-700 underline-offset-4 hover:underline'
      : 'bg-emerald-700 text-white hover:bg-emerald-800 shadow-sm';

  const sizeStyles =
    size === 'icon'
      ? 'h-9 w-9 p-0'
      : size === 'sm'
      ? 'h-8 px-3 text-xs'
      : 'h-9 px-4 text-xs';

  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center gap-1.5 rounded-xl font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${variantStyles} ${sizeStyles} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
