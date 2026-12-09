import { useEffect, useState } from 'react';
import { Key, Copy, Check, RefreshCw, X } from 'lucide-react';
import { getApiKey, postRotateApiKey, BACKEND_URL } from '../api';
import { toast } from './ui/toast';

export default function ApiKeyModal({ open, onClose }) {
  const [apiKey, setApiKey] = useState('');
  const [copied, setCopied] = useState(false);
  const [rotating, setRotating] = useState(false);

  useEffect(() => {
    if (!open) return;
    getApiKey()
      .then(({ data }) => setApiKey(data.apiKey || ''))
      .catch(() => {});
  }, [open]);

  if (!open) return null;

  const handleCopy = async () => {
    if (!apiKey) return;
    await navigator.clipboard.writeText(apiKey).catch(() => {});
    setCopied(true);
    toast.add({ type: 'info', description: 'API Key disalin ke clipboard.' });
    setTimeout(() => setCopied(false), 2000);
  };

  const handleRotate = async () => {
    setRotating(true);
    try {
      const { data } = await postRotateApiKey();
      setApiKey(data.apiKey || '');
      toast.add({ type: 'success', description: 'API Key baru berhasil dibuat.' });
    } finally {
      setRotating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 px-4">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2 text-slate-900">
            <Key size={18} className="text-emerald-600" />
            <h2 className="text-sm font-bold">API Key Integrasi Eksternal</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X size={18} />
          </button>
        </div>

        <p className="mb-3 text-xs text-slate-600">
          Gunakan header <code className="rounded bg-slate-100 px-1 py-0.5">X-API-Key</code> agar aplikasi lain (SIAKAD, presensi RFID, portal login) bisa memanggil API OTP tanpa login admin.
        </p>

        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
          <code className="min-w-0 flex-1 truncate text-xs font-semibold text-slate-800">
            {apiKey || 'Memuat...'}
          </code>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            {copied ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
            {copied ? 'Disalin' : 'Salin'}
          </button>
          <button
            type="button"
            onClick={handleRotate}
            disabled={rotating}
            title="Buat API Key baru"
            className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 hover:bg-amber-100 disabled:opacity-50"
          >
            <RefreshCw size={13} className={rotating ? 'animate-spin' : ''} />
            Rotate
          </button>
        </div>

        <div className="mt-4 rounded-xl bg-slate-900 p-3.5 text-[11px] text-slate-100">
          <p className="mb-1.5 font-semibold text-emerald-400">Contoh Request Kirim OTP:</p>
          <pre className="overflow-x-auto whitespace-pre-wrap leading-relaxed">
{`POST ${BACKEND_URL}/api/otp/send
Headers: { "Content-Type": "application/json", "X-API-Key": "${apiKey || 'YOUR_API_KEY'}" }
Body:    { "phone": "081234567890" }`}
          </pre>
        </div>
      </div>
    </div>
  );
}
