import * as React from 'react';
import { Timer, ChevronUp, ChevronDown } from 'lucide-react';

const DurationInput = React.forwardRef(
  (
    {
      className = '',
      label = 'Jeda',
      unit = 'dtk',
      value = 0,
      onChange,
      min = 0,
      max = 999,
      step = 1,
      disabled = false,
      ...props
    },
    ref
  ) => {
    const clamp = (val) => Math.max(min, Math.min(max, val));

    const handleIncrement = () => {
      if (disabled) return;
      onChange?.(clamp(Number(value) + step));
    };

    const handleDecrement = () => {
      if (disabled) return;
      onChange?.(clamp(Number(value) - step));
    };

    const handleInputChange = (e) => {
      const raw = e.target.value;
      if (raw === '') {
        onChange?.(min);
        return;
      }
      const parsed = Number(raw);
      if (!Number.isNaN(parsed)) {
        onChange?.(clamp(parsed));
      }
    };

    return (
      <div
        className={`inline-flex h-9 items-center gap-2 rounded-full border border-slate-200 bg-slate-50/90 px-3.5 text-sm shadow-xs transition-colors focus-within:border-emerald-600 focus-within:bg-white focus-within:ring-2 focus-within:ring-emerald-600/20 ${
          disabled ? 'cursor-not-allowed opacity-50' : ''
        } ${className}`}
      >
        <Timer className="h-4 w-4 shrink-0 text-slate-500" />

        {label && (
          <span className="select-none text-xs font-medium text-slate-500">{label}</span>
        )}

        <input
          ref={ref}
          type="number"
          inputMode="numeric"
          value={value}
          min={min}
          max={max}
          step={step}
          disabled={disabled}
          onChange={handleInputChange}
          aria-label={label || 'Durasi'}
          className="w-7 bg-transparent text-center text-sm font-semibold tabular-nums text-slate-800 focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
          {...props}
        />

        <div className="-space-y-1 flex flex-col">
          <button
            type="button"
            tabIndex={-1}
            disabled={disabled || value >= max}
            onClick={handleIncrement}
            aria-label="Tambah"
            className="text-slate-500 transition-colors hover:text-slate-900 disabled:opacity-30"
          >
            <ChevronUp className="h-3 w-3" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            disabled={disabled || value <= min}
            onClick={handleDecrement}
            aria-label="Kurangi"
            className="text-slate-500 transition-colors hover:text-slate-900 disabled:opacity-30"
          >
            <ChevronDown className="h-3 w-3" />
          </button>
        </div>

        {unit && (
          <span className="select-none text-xs text-slate-500">{unit}</span>
        )}
      </div>
    );
  }
);
DurationInput.displayName = 'DurationInput';

export { DurationInput };
