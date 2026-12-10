import { useState } from 'react';
import {
  Loader2,
  WifiOff,
  Copy,
  Check,
  ChevronRight,
  Lock,
  MoreVertical,
  Settings,
  Smartphone,
  AlertCircle,
  RefreshCw,
  UserPlus,
} from 'lucide-react';
import { Button } from './ui/button';
import { Alert, AlertTitle, AlertDescription } from './ui/alert';
import { toast } from './ui/toast';

function formatPairingCode(code) {
  const clean = String(code || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  if (clean.length === 8) {
    return `${clean.slice(0, 4)}-${clean.slice(4)}`;
  }
  return code;
}

export default function QRPanel({
  qrImage,
  pairingCode,
  pairingPhone,
  status,
  loading,
  savedSessions = [],
  onSwitchSaved,
  onRequestPairingCode,
  onReconnectPrevious,
  onStartNewNumber,
  sessionBusy = false,
  initialMode = 'qr',
}) {
  const [loginMode, setLoginMode] = useState(initialMode); // qr | phone
  const [phoneInput, setPhoneInput] = useState('');
  const [requestingCode, setRequestingCode] = useState(false);
  const [localError, setLocalError] = useState(null);
  const [copied, setCopied] = useState(false);

  const isSyncing = status === 'authenticated' || status === 'loading';
  const percent = typeof loading?.percent === 'number' ? loading.percent : null;

  const handleSubmitPhone = async (e) => {
    e.preventDefault();
    if (!phoneInput.trim()) {
      setLocalError('Masukkan nomor WhatsApp Anda terlebih dahulu (contoh: 081234567890).');
      return;
    }
    setLocalError(null);
    setRequestingCode(true);
    try {
      await onRequestPairingCode(phoneInput.trim());
      toast.add({ type: 'success', description: 'Kode pairing berhasil dibuat. Masukkan di WhatsApp HP Anda.' });
    } catch (err) {
      const msg = err?.response?.data?.error || err?.message || 'Gagal meminta kode pairing.';
      setLocalError(msg);
      toast.add({ type: 'error', description: msg, priority: 'high' });
    } finally {
      setRequestingCode(false);
    }
  };

  const handleCopy = async () => {
    if (!pairingCode) return;
    try {
      await navigator.clipboard.writeText(pairingCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // abaikan jika clipboard tidak tersedia
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center py-4 sm:py-6">
      {/* Top Banner ala WhatsApp Web */}
      <div className="mb-4 flex w-full items-center justify-between gap-4 rounded-2xl border border-slate-900/15 bg-white px-6 py-4 shadow-sm">
        <div className="flex items-center gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
            <Smartphone size={20} />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900">
              Hubungkan WhatsApp sebelum masuk ke menu utama
            </p>
            <p className="text-xs text-slate-600">
              Scan kode QR atau masukkan nomor telepon Anda untuk mengakses Pesan Massal &amp; Kirim OTP.
            </p>
          </div>
        </div>
        <span className="hidden shrink-0 rounded-full bg-[#25D366] px-4 py-1.5 text-xs font-semibold text-slate-950 sm:inline-flex">
          WA Broadcast &amp; OTP
        </span>
      </div>

      {/* Nomor Tersimpan (Tanpa Scan QR Ulang) */}
      {savedSessions.length > 0 && status !== 'ready' && !isSyncing && (
        <div className="mb-4 flex w-full flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-white px-5 py-3.5 shadow-sm">
          <div className="text-left">
            <p className="text-xs font-bold text-slate-900">
              Nomor yang sudah pernah login tersimpan
            </p>
            <p className="text-[11px] text-slate-500">
              Klik nomor di samping untuk langsung masuk tanpa scan QR ulang.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {savedSessions.map((s) => (
              <Button
                key={s.clientId}
                variant="outline"
                size="sm"
                disabled={sessionBusy}
                onClick={() => onSwitchSaved?.(s.clientId)}
              >
                <RefreshCw size={12} className={sessionBusy ? 'animate-spin' : ''} />
                {s.displayName || 'WhatsApp'} (+{s.phoneNumber})
              </Button>
            ))}
          </div>
        </div>
      )}

      {/* Main Login Card ala WhatsApp Web */}
      <div className="w-full rounded-2xl border border-slate-900/15 bg-white px-6 py-8 shadow-sm sm:px-10 sm:py-10">
        {isSyncing ? (
          <div className="mx-auto flex max-w-sm flex-col items-center justify-center gap-4 py-8 text-center">
            <Loader2
              size={36}
              aria-hidden="true"
              className="animate-spin text-emerald-600 motion-reduce:animate-none"
            />
            <div className="space-y-1">
              <p className="text-base font-bold text-slate-900">
                {status === 'authenticated' ? 'Autentikasi berhasil!' : 'Menyiapkan WhatsApp Web...'}
              </p>
              <p className="text-xs text-slate-600">
                {loading?.message || 'Menyinkronkan sesi dan daftar grup...'}
                {percent !== null ? ` (${percent}%)` : ''}
              </p>
            </div>
            {percent !== null && (
              <div className="h-2 w-full overflow-hidden rounded-full bg-emerald-100">
                <div
                  className="h-full rounded-full bg-emerald-600 transition-all duration-300"
                  style={{ width: `${Math.min(100, Math.max(0, percent))}%` }}
                />
              </div>
            )}
          </div>
        ) : status === 'disconnected' ? (
          <div className="mx-auto max-w-md space-y-5 py-4 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
              <Smartphone size={24} />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-xl font-bold text-slate-900">
                Pilih Nomor WhatsApp
              </h1>
              <p className="text-xs leading-relaxed text-slate-600">
                Lanjutkan menggunakan nomor WhatsApp sebelumnya yang tersimpan atau tautkan nomor baru.
              </p>
            </div>
            <div className="flex flex-col gap-2.5 sm:flex-row sm:justify-center">
              <Button
                variant="outline"
                onClick={onReconnectPrevious}
                disabled={sessionBusy}
              >
                <RefreshCw size={14} className={sessionBusy ? 'animate-spin' : ''} />
                Lanjut Nomor Sebelumnya
              </Button>
              <Button
                onClick={onStartNewNumber}
                disabled={sessionBusy}
              >
                <UserPlus size={14} />
                Masukkan Nomor Baru
              </Button>
            </div>
          </div>
        ) : loginMode === 'qr' ? (
          <div className="flex flex-col items-center justify-between gap-8 md:flex-row md:items-start">
            {/* Left Instructions */}
            <div className="flex-1 space-y-6">
              <h1 className="text-2xl font-normal tracking-tight text-slate-900 sm:text-[28px]">
                Scan untuk masuk
              </h1>

              <ol className="space-y-4 text-sm text-slate-700">
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-slate-300 text-xs font-semibold text-slate-700">
                    1
                  </span>
                  <span className="leading-relaxed">
                    Buka <strong>WhatsApp</strong> di ponsel Anda
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-slate-300 text-xs font-semibold text-slate-700">
                    2
                  </span>
                  <span className="leading-relaxed">
                    Ketuk <strong>Menu</strong>{' '}
                    <MoreVertical size={14} className="inline rounded bg-slate-100 p-0.5 text-slate-700" /> di Android atau{' '}
                    <strong>Setelan</strong>{' '}
                    <Settings size={14} className="inline rounded bg-slate-100 p-0.5 text-slate-700" /> di iPhone, lalu pilih{' '}
                    <strong>Perangkat Tertaut</strong>
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-slate-300 text-xs font-semibold text-slate-700">
                    3
                  </span>
                  <span className="leading-relaxed">
                    Ketuk <strong>Tautkan Perangkat</strong> lalu arahkan kamera ke kode QR di samping
                  </span>
                </li>
              </ol>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setLoginMode('phone');
                    setLocalError(null);
                  }}
                  className="inline-flex items-center gap-1 border-b border-emerald-700 pb-0.5 text-sm font-medium text-emerald-800 transition-colors hover:text-emerald-600"
                >
                  Masuk dengan nomor telepon
                  <ChevronRight size={15} />
                </button>
              </div>
            </div>

            {/* Right QR Code */}
            <div className="flex shrink-0 flex-col items-center">
              {qrImage ? (
                <div className="relative rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
                  <img src={qrImage} alt="QR Code WhatsApp" className="h-60 w-60 sm:h-64 sm:w-64" />
                </div>
              ) : (
                <div className="flex h-60 w-60 flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 text-center text-xs text-slate-500 sm:h-64 sm:w-64">
                  <Loader2
                    size={28}
                    aria-hidden="true"
                    className="animate-spin text-emerald-600 motion-reduce:animate-none"
                  />
                  <span>Menyiapkan QR Code WhatsApp Web...</span>
                </div>
              )}
            </div>
          </div>
        ) : (
          // Phone Number Login Mode ala WhatsApp Web
          <div className="mx-auto max-w-md space-y-6 text-center">
            <div className="space-y-1.5">
              <h1 className="text-2xl font-normal tracking-tight text-slate-900">
                Masukkan nomor telepon
              </h1>
              <p className="text-sm text-slate-600">
                Masukkan nomor WhatsApp Anda untuk mendapatkan kode tautan 8 karakter.
              </p>
            </div>

            <form onSubmit={handleSubmitPhone} className="space-y-3 text-left">
              <div className="flex gap-2">
                <input
                  id="wa-login-phone"
                  type="tel"
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  placeholder="Contoh: 081234567890 atau 62812..."
                  disabled={requestingCode}
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                />
                <button
                  type="submit"
                  disabled={requestingCode}
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full bg-emerald-700 px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {requestingCode ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      Meminta...
                    </>
                  ) : (
                    'Lanjut'
                  )}
                </button>
              </div>
            </form>

            {localError && (
              <Alert variant="destructive" className="text-left">
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>Gagal Meminta Kode</AlertTitle>
                <AlertDescription>{localError}</AlertDescription>
              </Alert>
            )}

            {pairingCode && (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5">
                <p className="text-xs font-medium text-emerald-800">
                  Masukkan kode ini di WhatsApp HP Anda {pairingPhone ? `(+${pairingPhone})` : ''}
                </p>
                <div className="mt-3 flex items-center justify-center gap-3">
                  <span className="font-mono text-2xl font-extrabold tracking-[0.22em] text-slate-900">
                    {formatPairingCode(pairingCode)}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopy}
                    title="Salin kode pairing"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-emerald-200 bg-white text-emerald-700 transition-colors hover:bg-emerald-100"
                  >
                    {copied ? <Check size={15} /> : <Copy size={15} />}
                  </button>
                </div>
                <p className="mt-3 text-xs text-slate-600">
                  Buka WhatsApp → <strong>Perangkat Tertaut → Tautkan Perangkat → Tautkan dengan nomor telepon saja</strong>.
                </p>
              </div>
            )}

            <div className="pt-2">
              <button
                type="button"
                onClick={() => {
                  setLoginMode('qr');
                  setLocalError(null);
                }}
                className="inline-flex items-center gap-1 border-b border-emerald-700 pb-0.5 text-sm font-medium text-emerald-800 transition-colors hover:text-emerald-600"
              >
                Masuk dengan kode QR
                <ChevronRight size={15} />
              </button>
            </div>
          </div>
        )}
      </div>

      <p className="mt-5 inline-flex items-center gap-1.5 text-xs text-slate-500">
        <Lock size={12} />
        Sesi WhatsApp Anda tersimpan aman secara lokal di server ini.
      </p>
    </div>
  );
}
