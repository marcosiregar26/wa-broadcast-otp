import { createContext, useContext, useEffect, useRef, useState } from 'react';

const DropdownContext = createContext(null);

export function DropdownMenu({ className = '', children }) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <DropdownContext.Provider value={{ open, setOpen }}>
      <div ref={containerRef} className={`relative inline-flex ${className}`}>
        {children}
      </div>
    </DropdownContext.Provider>
  );
}

export function DropdownMenuTrigger({ children, className = '' }) {
  const ctx = useContext(DropdownContext);
  return (
    <span
      onClick={() => ctx?.setOpen((v) => !v)}
      className={`inline-flex ${className}`}
    >
      {children}
    </span>
  );
}

export function DropdownMenuContent({
  align = 'end',
  side = 'bottom',
  className = '',
  children,
}) {
  const ctx = useContext(DropdownContext);
  if (!ctx?.open) return null;

  const alignClass = align === 'start' ? 'left-0' : 'right-0';
  const sideClass = side === 'top' ? 'bottom-full mb-1.5' : 'top-full mt-1.5';

  return (
    <div
      role="menu"
      className={`absolute z-50 min-w-[11rem] rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg ${alignClass} ${sideClass} ${className}`}
    >
      {children}
    </div>
  );
}

export function DropdownMenuGroup({ children }) {
  return <div className="space-y-0.5">{children}</div>;
}

export function DropdownMenuLabel({ className = '', children }) {
  return (
    <div className={`px-2.5 py-1.5 text-[11px] font-semibold text-slate-400 ${className}`}>
      {children}
    </div>
  );
}

export function DropdownMenuSeparator() {
  return <div className="my-1.5 h-px bg-slate-100" />;
}

export function DropdownMenuItem({
  variant = 'default',
  onClick,
  className = '',
  children,
}) {
  const ctx = useContext(DropdownContext);
  const variantClass =
    variant === 'destructive'
      ? 'text-rose-600 hover:bg-rose-50'
      : 'text-slate-700 hover:bg-slate-100';

  return (
    <button
      type="button"
      role="menuitem"
      onClick={(e) => {
        onClick?.(e);
        ctx?.setOpen(false);
      }}
      className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors [&>svg]:h-3.5 [&>svg]:w-3.5 ${variantClass} ${className}`}
    >
      {children}
    </button>
  );
}
