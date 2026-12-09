export function Alert({ variant = 'default', className = '', children, ...props }) {
  const variantStyles =
    variant === 'destructive'
      ? 'border-rose-300 bg-rose-50 text-rose-800 [&>svg]:text-rose-600'
      : variant === 'success'
      ? 'border-emerald-300 bg-emerald-50 text-emerald-900 [&>svg]:text-emerald-600'
      : 'border-slate-200 bg-white text-slate-900 [&>svg]:text-emerald-600';

  return (
    <div
      role="alert"
      className={`relative w-full rounded-xl border px-4 py-3 text-sm [&>svg+div]:translate-y-[-2px] [&>svg]:absolute [&>svg]:left-4 [&>svg]:top-3.5 [&>svg~*]:pl-7 ${variantStyles} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function AlertTitle({ className = '', children, ...props }) {
  return (
    <h5 className={`mb-1 font-semibold leading-none tracking-tight ${className}`} {...props}>
      {children}
    </h5>
  );
}

export function AlertDescription({ className = '', children, ...props }) {
  return (
    <div className={`text-xs leading-relaxed opacity-90 ${className}`} {...props}>
      {children}
    </div>
  );
}
