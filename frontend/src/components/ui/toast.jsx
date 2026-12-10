import { useEffect, useState } from 'react';
import { CheckCircle2, Info, AlertTriangle, AlertCircle, X } from 'lucide-react';

let listeners = [];
let toastsState = [];

function notify() {
  listeners.forEach((fn) => fn([...toastsState]));
}

function removeToast(id) {
  toastsState = toastsState.filter((t) => t.id !== id);
  notify();
}

export const toast = {
  add({ type = 'default', title, description, priority, duration }) {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const item = { id, type, title, description, priority };
    toastsState = [...toastsState.slice(-4), item];
    notify();

    const ms = duration !== undefined ? duration : priority === 'high' ? 6000 : 4000;
    if (ms > 0) {
      setTimeout(() => removeToast(id), ms);
    }
    return id;
  },
  dismiss(id) {
    removeToast(id);
  },
};

const TYPE_STYLES = {
  default: {
    box: 'border-slate-200 bg-white text-slate-900',
    icon: Info,
    iconColor: 'text-slate-600',
  },
  success: {
    box: 'border-emerald-200 bg-emerald-50 text-emerald-950',
    icon: CheckCircle2,
    iconColor: 'text-emerald-600',
  },
  info: {
    box: 'border-sky-200 bg-sky-50 text-sky-950',
    icon: Info,
    iconColor: 'text-sky-600',
  },
  warning: {
    box: 'border-amber-200 bg-amber-50 text-amber-950',
    icon: AlertTriangle,
    iconColor: 'text-amber-600',
  },
  error: {
    box: 'border-rose-200 bg-rose-50 text-rose-950',
    icon: AlertCircle,
    iconColor: 'text-rose-600',
  },
};

export function Toaster() {
  const [items, setItems] = useState(toastsState);

  useEffect(() => {
    listeners.push(setItems);
    return () => {
      listeners = listeners.filter((fn) => fn !== setItems);
    };
  }, []);

  if (items.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-16 right-4 z-50 flex w-full max-w-sm flex-col gap-2 md:bottom-5"
    >
      {items.map((t) => {
        const cfg = TYPE_STYLES[t.type] || TYPE_STYLES.default;
        const Icon = cfg.icon;
        return (
          <div
            key={t.id}
            role="status"
            className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-xs shadow-lg transition-all ${cfg.box}`}
          >
            <Icon size={16} className={`mt-0.5 shrink-0 ${cfg.iconColor}`} />
            <div className="min-w-0 flex-1">
              {t.title && <p className="mb-0.5 font-bold">{t.title}</p>}
              {t.description && <p className="leading-relaxed opacity-90">{t.description}</p>}
            </div>
            <button
              type="button"
              onClick={() => removeToast(t.id)}
              aria-label="Tutup notifikasi"
              className="rounded p-0.5 opacity-60 hover:opacity-100"
            >
              <X size={14} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
