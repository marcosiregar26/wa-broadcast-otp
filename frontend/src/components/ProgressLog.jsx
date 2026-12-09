import { CheckCircle2, XCircle, ListChecks } from 'lucide-react';

export default function ProgressLog({ logs, total }) {
  if (logs.length === 0) return null;

  const doneCount = logs.length;
  const percent = total ? Math.round((doneCount / total) * 100) : 0;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2 text-slate-900">
          <ListChecks size={16} className="text-emerald-600" />
          <h3 className="text-sm font-bold">Progres Pengiriman</h3>
        </div>
        <span className="text-xs font-medium tabular-nums text-slate-500">
          {doneCount}/{total} · {percent}%
        </span>
      </div>

      <div className="mb-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
        <div
          className="h-full rounded-full bg-emerald-600 transition-all"
          style={{ width: `${percent}%` }}
        />
      </div>

      <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
        {logs.map((log, idx) => (
          <div
            key={idx}
            className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-xs"
          >
            <span className="font-medium text-slate-700">{log.name || log.groupId}</span>
            {log.status === 'success' ? (
              <span className="flex items-center gap-1 font-semibold text-emerald-600">
                <CheckCircle2 size={13} /> Terkirim
              </span>
            ) : (
              <span className="flex items-center gap-1 font-semibold text-rose-600">
                <XCircle size={13} /> Gagal
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
