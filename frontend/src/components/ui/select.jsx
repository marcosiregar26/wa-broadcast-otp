import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

const SelectContext = createContext(null);

export function Select({ items = [], value, defaultValue, onValueChange, children, className = '' }) {
  const [internalVal, setInternalVal] = useState(defaultValue ?? null);
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  const currentVal = value !== undefined ? value : internalVal;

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

  const handleSelect = (nextVal) => {
    if (value === undefined) setInternalVal(nextVal);
    onValueChange?.(nextVal);
    setOpen(false);
  };

  return (
    <SelectContext.Provider value={{ items, currentVal, open, setOpen, handleSelect }}>
      <div ref={containerRef} className={`relative inline-block ${className}`}>
        {children}
      </div>
    </SelectContext.Provider>
  );
}

export function SelectTrigger({ className = '', children }) {
  const ctx = useContext(SelectContext);
  return (
    <button
      type="button"
      onClick={() => ctx?.setOpen((v) => !v)}
      aria-expanded={ctx?.open}
      className={`flex h-9 w-full items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 ${className}`}
    >
      <span className="truncate">{children}</span>
      <ChevronDown size={14} className="shrink-0 text-slate-400" />
    </button>
  );
}

export function SelectValue({ placeholder = 'Pilih opsi...' }) {
  const ctx = useContext(SelectContext);
  const matched = ctx?.items?.find((i) => i.value === ctx?.currentVal);
  return <span>{matched ? matched.label : placeholder}</span>;
}

export function SelectContent({ className = '', children }) {
  const ctx = useContext(SelectContext);
  if (!ctx?.open) return null;
  return (
    <div
      role="listbox"
      className={`absolute left-0 z-50 mt-1.5 w-full min-w-[12rem] rounded-xl border border-slate-200 bg-white p-1 shadow-lg ${className}`}
    >
      {children}
    </div>
  );
}

export function SelectGroup({ children }) {
  return <div className="space-y-0.5">{children}</div>;
}

export function SelectLabel({ className = '', children }) {
  return (
    <div className={`px-2.5 py-1.5 text-[11px] font-semibold text-slate-400 ${className}`}>
      {children}
    </div>
  );
}

export function SelectItem({ value, children, className = '' }) {
  const ctx = useContext(SelectContext);
  const selected = ctx?.currentVal === value;

  return (
    <button
      type="button"
      role="option"
      aria-selected={selected}
      onClick={() => ctx?.handleSelect(value)}
      className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors ${
        selected ? 'bg-emerald-50 text-emerald-800' : 'text-slate-700 hover:bg-slate-100'
      } ${className}`}
    >
      <span className="truncate">{children}</span>
      {selected && <Check size={13} className="shrink-0 text-emerald-600" />}
    </button>
  );
}
