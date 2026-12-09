import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronsUpDown } from 'lucide-react';

const ComboboxContext = createContext(null);

export function Combobox({
  items = [],
  value,
  onValueChange,
  itemToString = (item) => (typeof item === 'string' ? item : item?.label || item?.name || ''),
  children,
  className = '',
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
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

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) => itemToString(item).toLowerCase().includes(q));
  }, [items, query, itemToString]);

  return (
    <ComboboxContext.Provider
      value={{
        open,
        setOpen,
        query,
        setQuery,
        value,
        onValueChange,
        filteredItems,
        itemToString,
      }}
    >
      <div ref={containerRef} className={`relative inline-block ${className}`}>
        {children}
      </div>
    </ComboboxContext.Provider>
  );
}

export function ComboboxInput({ placeholder = 'Pilih item...', className = '' }) {
  const ctx = useContext(ComboboxContext);
  const displayValue = ctx?.open ? ctx.query : ctx?.value ? ctx.itemToString(ctx.value) : ctx?.query || '';

  return (
    <div className="relative flex items-center">
      <input
        type="text"
        value={displayValue}
        placeholder={placeholder}
        onFocus={() => {
          ctx?.setQuery('');
          ctx?.setOpen(true);
        }}
        onChange={(e) => {
          ctx?.setQuery(e.target.value);
          ctx?.setOpen(true);
        }}
        className={`h-8 w-44 rounded-lg border border-slate-200 bg-slate-50 pl-2.5 pr-7 text-xs font-medium text-slate-700 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none ${className}`}
      />
      <button
        type="button"
        aria-label="Toggle options"
        onClick={() => ctx?.setOpen((v) => !v)}
        className="absolute right-1.5 text-slate-400 hover:text-slate-700"
      >
        <ChevronsUpDown size={13} />
      </button>
    </div>
  );
}

export function ComboboxContent({ className = '', children }) {
  const ctx = useContext(ComboboxContext);
  if (!ctx?.open) return null;

  return (
    <div
      role="listbox"
      className={`absolute right-0 z-50 mt-1.5 max-h-56 w-56 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-lg ${className}`}
    >
      {children}
    </div>
  );
}

export function ComboboxEmpty({ children }) {
  const ctx = useContext(ComboboxContext);
  if (ctx?.filteredItems?.length > 0) return null;
  return <p className="px-2.5 py-2 text-center text-xs text-slate-400">{children}</p>;
}

export function ComboboxList({ children }) {
  const ctx = useContext(ComboboxContext);
  const items = ctx?.filteredItems || [];
  if (items.length === 0) return null;
  return <div className="space-y-0.5">{items.map((item) => children(item))}</div>;
}

export function ComboboxItem({ value, children, className = '' }) {
  const ctx = useContext(ComboboxContext);
  const selected = ctx?.value === value;

  return (
    <button
      type="button"
      role="option"
      aria-selected={selected}
      onClick={() => {
        ctx?.onValueChange?.(value);
        ctx?.setQuery('');
        ctx?.setOpen(false);
      }}
      className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors ${
        selected
          ? 'bg-emerald-50 text-emerald-800'
          : 'text-slate-700 hover:bg-slate-100'
      } ${className}`}
    >
      <span className="truncate">{children}</span>
      {selected && <Check size={13} className="shrink-0 text-emerald-600" />}
    </button>
  );
}
