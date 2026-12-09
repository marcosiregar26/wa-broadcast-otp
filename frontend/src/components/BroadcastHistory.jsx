import { useEffect, useState } from 'react';
import {
  History,
  Download,
  CalendarClock,
  Trash2,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { getBroadcastHistory, getSchedules, deleteSchedule } from '../api';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from './ui/empty';

export default function BroadcastHistory() {
  const [broadcasts, setBroadcasts] = useState([]);
  const [schedules, setSchedules] = useState([]);
  const [expandedId, setExpandedId] = useState(null);

  const loadAll = () => {
    getBroadcastHistory()
      .then(({ data }) => setBroadcasts(data.broadcasts || []))
      .catch(() => {});
    getSchedules()
      .then(({ data }) => setSchedules(data.schedules || []))
      .catch(() => {});
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleDeleteSchedule = async (id) => {
    const { data } = await deleteSchedule(id);
    setSchedules(data.schedules || []);
  };

  const handleExportCsv = () => {
    const rows = [['ID', 'Waktu', 'Pesan', 'Total', 'Sukses', 'Gagal', 'Status']];
    for (const b of broadcasts) {
      rows.push([
        b.id,
        new Date(b.createdAt).toLocaleString('id-ID'),
        `"${String(b.message || '').replace(/"/g, '""').replace(/\r?\n/g, ' ')}"`,
        b.totalGroups,
        b.successCount,
        b.failedCount,
        b.status,
      ]);
    }
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `riwayat-broadcast-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="w-full space-y-6">
      {/* Scheduled Broadcasts */}
      {schedules.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center gap-2 text-slate-900">
            <CalendarClock size={18} className="text-emerald-600" />
            <h2 className="text-sm font-bold">Jadwal Broadcast ({schedules.length})</h2>
          </div>
          <div className="space-y-2">
            {schedules.map((sch) => (
              <div
                key={sch.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50 px-4 py-3 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-slate-800">
                    {new Date(sch.scheduledAt).toLocaleString('id-ID')} ·{' '}
                    <span className="uppercase text-emerald-700">{sch.status}</span>
                  </p>
                  <p className="truncate text-slate-600">{sch.message}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteSchedule(sch.id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 size={13} /> Hapus
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Full Broadcast History */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-slate-900">
            <History size={18} className="text-emerald-600" />
            <h2 className="text-sm font-bold">Riwayat Broadcast ({broadcasts.length})</h2>
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={broadcasts.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
          >
            <Download size={14} /> Export CSV
          </button>
        </div>

        {broadcasts.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <History />
              </EmptyMedia>
              <EmptyTitle>Belum Ada Riwayat Broadcast</EmptyTitle>
              <EmptyDescription>
                Riwayat pengiriman pesan massal dan laporan sukses/gagal akan muncul di sini.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <div className="space-y-2.5">
            {broadcasts.map((b) => {
              const isOpen = expandedId === b.id;
              return (
                <div key={b.id} className="rounded-xl border border-slate-200 bg-slate-50/70">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isOpen ? null : b.id)}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-slate-900">{b.message}</p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {new Date(b.createdAt).toLocaleString('id-ID')} · Sukses: {b.successCount}/
                        {b.totalGroups} · Gagal: {b.failedCount}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 ring-1 ring-slate-200">
                        {b.status}
                      </span>
                      {isOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                    </div>
                  </button>

                  {isOpen && Array.isArray(b.logs) && (
                    <div className="space-y-1 border-t border-slate-200 bg-white px-4 py-3">
                      {b.logs.map((l) => (
                        <div key={l.id} className="flex items-center justify-between text-xs">
                          <span className="truncate text-slate-700">{l.name || l.groupId}</span>
                          {l.status === 'success' ? (
                            <span className="flex items-center gap-1 font-semibold text-emerald-700">
                              <CheckCircle2 size={12} /> Terkirim
                            </span>
                          ) : (
                            <span className="flex items-center gap-1 font-semibold text-rose-700">
                              <XCircle size={12} /> Gagal {l.error ? `(${l.error})` : ''}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
