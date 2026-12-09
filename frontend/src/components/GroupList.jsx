import { useMemo, useState } from 'react';
import { Search, Users, CheckSquare, Square } from 'lucide-react';
import { Badge } from './ui/badge';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from './ui/empty';

export default function GroupList({ groups, loading, selected, onToggle, onToggleAll }) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    if (!query.trim()) return groups;
    return groups.filter((g) => g.name.toLowerCase().includes(query.toLowerCase()));
  }, [groups, query]);

  const selectedSet = useMemo(() => new Set(selected), [selected]);

  const allSelected = filtered.length > 0 && filtered.every((g) => selectedSet.has(g.id));

  return (
    <div className="flex h-full max-h-[360px] flex-1 flex-col rounded-2xl border border-slate-200 bg-white shadow-sm lg:max-h-[calc(100vh-150px)] lg:min-h-[420px]">
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5">
        <div className="flex items-center gap-2 text-slate-900">
          <Users size={18} aria-hidden="true" className="text-emerald-600" />
          <h2 className="text-sm font-bold">Grup &amp; Komunitas</h2>
          <Badge variant="success" className="tabular-nums">
            {selected.length} dipilih
          </Badge>
        </div>
      </div>

      <div className="border-b border-slate-100 px-4 py-2.5">
        <label htmlFor="group-search" className="sr-only">
          Cari nama grup atau komunitas
        </label>
        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 focus-within:border-emerald-600 focus-within:bg-white focus-within:ring-2 focus-within:ring-emerald-600/30">
          <Search size={14} aria-hidden="true" className="shrink-0 text-slate-400" />
          <input
            id="group-search"
            name="groupSearch"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari grup..."
            className="w-full bg-transparent text-base text-slate-800 placeholder:text-slate-400 focus-visible:outline-none sm:text-sm"
          />
        </div>
      </div>

      <button
        type="button"
        onClick={() => onToggleAll(filtered.map((g) => g.id), !allSelected)}
        className="flex items-center gap-2 border-b border-slate-100 px-4 py-2.5 text-xs font-semibold tabular-nums text-slate-600 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-600"
      >
        {allSelected ? (
          <CheckSquare size={14} aria-hidden="true" className="text-emerald-600" />
        ) : (
          <Square size={14} aria-hidden="true" className="text-slate-400" />
        )}
        Pilih semua ({filtered.length})
      </button>

      <div className="flex flex-1 flex-col overflow-y-auto px-3 py-3">
        {filtered.length === 0 && (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Users />
              </EmptyMedia>
              <EmptyTitle>
                {loading ? 'Memuat Daftar Grup...' : 'Belum Ada Grup'}
              </EmptyTitle>
              <EmptyDescription>
                {loading
                  ? 'Sedang mengambil daftar grup & komunitas dari WhatsApp Anda.'
                  : 'Anda belum bergabung ke grup/komunitas mana pun atau tidak ada yang cocok dengan pencarian.'}
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}

        {filtered.map((group) => {
          const isChecked = selectedSet.has(group.id);
          return (
            <label
              key={group.id}
              className={`mb-1 flex cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2.5 transition-colors ${
                isChecked ? 'bg-emerald-50 ring-1 ring-emerald-200/70' : 'hover:bg-slate-50'
              }`}
            >
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => onToggle(group.id)}
                  className="h-4 w-4 shrink-0 rounded accent-emerald-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-1"
                />
                <div className="min-w-0 flex-1">
                  <p title={group.name} className="truncate text-sm font-semibold text-slate-800">
                    {group.name}
                  </p>
                  <p className="text-xs tabular-nums text-slate-500">{group.participants} anggota</p>
                </div>
              </div>
              {group.isAnnounceOnly && (
                <Badge variant="secondary" className="shrink-0 whitespace-nowrap text-[10px]">
                  Komunitas
                </Badge>
              )}
            </label>
          );
        })}
      </div>
    </div>
  );
}
