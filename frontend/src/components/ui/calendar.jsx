import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const MONTHS_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const WEEKDAYS_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

function isSameDay(a, b) {
  if (!a || !b) return false;
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function Calendar({
  mode = 'single',
  selected,
  onSelect,
  captionLayout = 'dropdown',
  disabled,
  className = '',
}) {
  const today = useMemo(() => new Date(), []);
  const initialDate = selected instanceof Date && !Number.isNaN(selected.getTime()) ? selected : today;
  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());

  useEffect(() => {
    if (selected instanceof Date && !Number.isNaN(selected.getTime())) {
      setViewYear(selected.getFullYear());
      setViewMonth(selected.getMonth());
    }
  }, [selected]);

  const yearOptions = useMemo(() => {
    const base = today.getFullYear();
    const list = [];
    for (let y = base - 2; y <= base + 5; y++) list.push(y);
    return list;
  }, [today]);

  const cells = useMemo(() => {
    const firstDayOfMonth = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();
    const grid = [];

    for (let i = firstDayOfMonth - 1; i >= 0; i--) {
      grid.push({
        date: new Date(viewYear, viewMonth - 1, daysInPrevMonth - i),
        outside: true,
      });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      grid.push({
        date: new Date(viewYear, viewMonth, d),
        outside: false,
      });
    }
    while (grid.length % 7 !== 0) {
      const nextDay = grid.length - (firstDayOfMonth + daysInMonth) + 1;
      grid.push({
        date: new Date(viewYear, viewMonth + 1, nextDay),
        outside: true,
      });
    }
    return grid;
  }, [viewYear, viewMonth]);

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const isDateDisabled = (date) => {
    if (typeof disabled === 'function') return disabled(date);
    if (disabled?.before) {
      const b = new Date(disabled.before);
      b.setHours(0, 0, 0, 0);
      const d = new Date(date);
      d.setHours(0, 0, 0, 0);
      return d < b;
    }
    return false;
  };

  return (
    <div className={`w-[280px] select-none rounded-xl border border-slate-200 bg-white p-3 ${className}`}>
      {/* Header */}
      <div className="mb-3 flex items-center justify-between gap-1">
        <button
          type="button"
          onClick={goPrevMonth}
          aria-label="Bulan sebelumnya"
          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
        >
          <ChevronLeft size={14} />
        </button>

        {captionLayout === 'dropdown' ? (
          <div className="flex items-center gap-1.5">
            <select
              aria-label="Pilih bulan"
              value={viewMonth}
              onChange={(e) => setViewMonth(Number(e.target.value))}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-semibold text-slate-800 focus:border-emerald-600 focus:outline-none"
            >
              {MONTHS_ID.map((m, idx) => (
                <option key={m} value={idx}>
                  {m}
                </option>
              ))}
            </select>
            <select
              aria-label="Pilih tahun"
              value={viewYear}
              onChange={(e) => setViewYear(Number(e.target.value))}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-semibold text-slate-800 focus:border-emerald-600 focus:outline-none"
            >
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <span className="text-xs font-semibold text-slate-800">
            {MONTHS_ID[viewMonth]} {viewYear}
          </span>
        )}

        <button
          type="button"
          onClick={goNextMonth}
          aria-label="Bulan berikutnya"
          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
        >
          <ChevronRight size={14} />
        </button>
      </div>

      {/* Weekday Labels */}
      <div className="mb-1 grid grid-cols-7 text-center">
        {WEEKDAYS_ID.map((day) => (
          <span key={day} className="py-1 text-[11px] font-medium text-slate-400">
            {day}
          </span>
        ))}
      </div>

      {/* Days Grid */}
      <div className="grid grid-cols-7 gap-y-0.5">
        {cells.map(({ date, outside }) => {
          const isSelected = mode === 'single' && isSameDay(date, selected);
          const isToday = isSameDay(date, today);
          const itemDisabled = isDateDisabled(date);

          return (
            <button
              key={date.toISOString()}
              type="button"
              disabled={itemDisabled}
              onClick={() => {
                if (itemDisabled) return;
                onSelect?.(date);
              }}
              className={`mx-auto flex h-8 w-8 items-center justify-center rounded-lg text-xs tabular-nums transition-colors ${
                isSelected
                  ? 'bg-emerald-700 font-semibold text-white shadow-xs hover:bg-emerald-800'
                  : isToday
                    ? 'bg-emerald-50 font-semibold text-emerald-700 hover:bg-emerald-100'
                    : outside
                      ? 'text-slate-300 hover:bg-slate-50'
                      : 'text-slate-700 hover:bg-slate-100'
              } disabled:cursor-not-allowed disabled:opacity-35`}
            >
              {date.getDate()}
            </button>
          );
        })}
      </div>
    </div>
  );
}
