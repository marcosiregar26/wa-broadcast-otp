import { useEffect, useRef, useState } from 'react';
import {
  KeyRound,
  Send,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Loader2,
  Clock,
  Eye,
  EyeOff,
  AlertCircle,
} from 'lucide-react';
import { getOtpHistory, postSendOtp, postVerifyOtp, socket } from '../api';
import { Alert, AlertTitle, AlertDescription } from './ui/alert';
import { Badge } from './ui/badge';
import { Spinner } from './ui/spinner';
import { toast } from './ui/toast';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from './ui/empty';

export default function OTPPanel({ me }) {
  const [phoneInput, setPhoneInput] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState(null);
  const [lastSentInfo, setLastSentInfo] = useState(null);

  const [verifyPhone, setVerifyPhone] = useState('');
  const [verifyCode, setVerifyCode] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verifyResult, setVerifyResult] = useState(null);
  const lastAutoCheckedRef = useRef('');

  const [history, setHistory] = useState([]);
  const [maskOtp, setMaskOtp] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    getOtpHistory()
      .then(({ data }) => {
        if (Array.isArray(data.history)) {
          setHistory(data.history);
        }
      })
      .catch(() => {});

    const onOtpVerified = (payload) => {
      if (!payload) return;
      setHistory((prev) =>
        prev.map((item) =>
          item.id === payload.id || (item.phone === payload.phone && item.status === 'sent')
            ? { ...item, status: 'verified', verifiedAt: payload.verifiedAt }
            : item
        )
      );
      setVerifyResult({
        valid: true,
        phone: payload.phone,
        message: `OTP untuk +${payload.phone} otomatis terverifikasi (pesan sudah dibaca penerima).`,
      });
      toast.add({
        type: 'success',
        description: `OTP +${payload.phone} otomatis terverifikasi setelah dibaca.`,
      });
    };

    socket.on('wa:otp-verified', onOtpVerified);
    return () => {
      socket.off('wa:otp-verified', onOtpVerified);
    };
  }, []);

  // Perbarui waktu setiap 1 detik untuk status kedaluwarsa otomatis
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const runVerify = async (phone, code) => {
    setVerifying(true);
    setVerifyResult(null);
    try {
      const { data } = await postVerifyOtp({ phone, code });
      setVerifyResult(data);
      if (data.valid) {
        setHistory((prev) =>
          prev.map((item) =>
            item.phone === data.phone && item.status === 'sent'
              ? { ...item, status: 'verified' }
              : item
          )
        );
      }
    } catch (err) {
      setVerifyResult({
        valid: false,
        message: err.response?.data?.error || 'Gagal memverifikasi OTP.',
      });
    } finally {
      setVerifying(false);
    }
  };

  // Verifikasi otomatis begitu nomor terisi dan kode OTP mencapai 6 digit
  useEffect(() => {
    const cleanPhone = verifyPhone.trim();
    const cleanCode = verifyCode.replace(/\D/g, '').slice(0, 6);
    if (!cleanPhone || cleanCode.length !== 6) {
      lastAutoCheckedRef.current = '';
      return;
    }

    const key = `${cleanPhone}:${cleanCode}`;
    if (lastAutoCheckedRef.current === key) return;

    const timer = setTimeout(() => {
      lastAutoCheckedRef.current = key;
      runVerify(cleanPhone, cleanCode);
    }, 250);

    return () => clearTimeout(timer);
  }, [verifyPhone, verifyCode]);

  const handleSendOtp = async (e) => {
    e.preventDefault();
    const phones = phoneInput
      .split(/[\n,;]+/)
      .map((p) => p.trim())
      .filter(Boolean);

    if (phones.length === 0) {
      setSendError('Masukkan minimal satu nomor WhatsApp tujuan (contoh: 081234567890).');
      document.getElementById('otp-send-phone')?.focus();
      return;
    }

    setSending(true);
    setSendError(null);
    setLastSentInfo(null);

    try {
      for (let i = 0; i < phones.length; i++) {
        const rawPhone = phones[i];
        try {
          const { data } = await postSendOtp({
            phone: rawPhone,
            provider: 'wa_web',
          });
          const item = {
            id: data.id || `${data.phone}-${Date.now()}-${i}`,
            phone: data.phone,
            code: data.code,
            expiresAt: data.expiresAt,
            createdAt: data.createdAt,
            status: 'sent',
          };
          setHistory((prev) => [item, ...prev]);
          if (i === 0) {
            setVerifyPhone(data.phone);
            setVerifyCode('');
            setVerifyResult(null);
            lastAutoCheckedRef.current = '';
            setLastSentInfo(item);
          }
          toast.add({ type: 'success', description: `OTP terkirim ke +${data.phone}.` });
        } catch (err) {
          const msg = err.response?.data?.error || 'Gagal mengirim OTP.';
          setSendError(msg);
          toast.add({ type: 'error', description: msg, priority: 'high' });
          setHistory((prev) => [
            {
              id: `${rawPhone}-${Date.now()}-${i}`,
              phone: rawPhone,
              code: null,
              createdAt: Date.now(),
              status: 'failed',
              error: msg,
            },
            ...prev,
          ]);
        }
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="grid w-full grid-cols-1 items-start gap-6 lg:grid-cols-5">
      <form
        onSubmit={handleSendOtp}
        className="flex flex-col gap-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-3"
      >
        <div className="flex items-center justify-between gap-2 text-slate-900">
          <div className="flex items-center gap-2">
            <KeyRound size={18} aria-hidden="true" className="text-emerald-600" />
            <h2 className="text-sm font-bold">Kirim OTP Otomatis</h2>
          </div>
          {me?.name && (
            <Badge variant="success">Pengirim: {me.name}</Badge>
          )}
        </div>

        <div>
          <label htmlFor="otp-send-phone" className="mb-1.5 block text-xs font-semibold text-slate-700">
            Nomor WhatsApp Tujuan
          </label>
          <input
            id="otp-send-phone"
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            value={phoneInput}
            onChange={(e) => setPhoneInput(e.target.value)}
            placeholder="Contoh: 081234567890 (atau pisahkan koma untuk banyak nomor)"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-base text-slate-800 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-1 sm:text-sm"
          />
          <p className="mt-2 text-xs text-slate-500">
            Kode OTP 6 digit akan dibuat otomatis (berlaku 5 menit) dan langsung dikirim ke WhatsApp tujuan.
          </p>
        </div>

        {lastSentInfo && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900">
            <div className="flex items-center justify-between gap-2">
              <p className="font-semibold">OTP terkirim ke +{lastSentInfo.phone}:</p>
              {lastSentInfo.expiresAt && (
                <span className="tabular-nums text-[11px] font-medium text-emerald-700">
                  {lastSentInfo.expiresAt > now
                    ? `Berlaku ${Math.ceil((lastSentInfo.expiresAt - now) / 1000)} dtk`
                    : 'Kedaluwarsa'}
                </span>
              )}
            </div>
            <p className="mt-1 font-mono text-lg font-extrabold tracking-widest text-emerald-700">
              {maskOtp ? '••••••' : lastSentInfo.code}
            </p>
          </div>
        )}

        {sendError && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Gagal Mengirim OTP</AlertTitle>
            <AlertDescription>{sendError}</AlertDescription>
          </Alert>
        )}

        <button
          type="submit"
          disabled={sending}
          className="mt-auto flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-sm font-semibold text-white shadow-sm transition-[transform,background-color] duration-150 ease-out hover:bg-emerald-800 active:not-disabled:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 disabled:shadow-none"
        >
          {sending ? (
            <Loader2 size={16} aria-hidden="true" className="animate-spin motion-reduce:animate-none" />
          ) : (
            <Send size={16} aria-hidden="true" />
          )}
          {sending ? 'Mengirim OTP...' : 'Kirim OTP Otomatis'}
        </button>
      </form>

      <div className="flex flex-col gap-6 lg:col-span-2">
        <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-2 text-slate-900">
            <div className="flex items-center gap-2">
              <ShieldCheck size={18} aria-hidden="true" className="text-emerald-600" />
              <h3 className="text-sm font-bold">Verifikasi OTP Otomatis</h3>
            </div>
            {verifying && (
              <Badge variant="secondary">
                <Spinner />
                Mengecek...
              </Badge>
            )}
          </div>

          <div>
            <label htmlFor="otp-verify-phone" className="mb-1 block text-xs font-semibold text-slate-700">
              Nomor WhatsApp
            </label>
            <input
              id="otp-verify-phone"
              name="verifyPhone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              value={verifyPhone}
              onChange={(e) => {
                setVerifyPhone(e.target.value);
                setVerifyResult(null);
              }}
              placeholder="Contoh: 6281234567890"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-base text-slate-800 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-1 sm:text-sm"
            />
          </div>

          <div>
            <label htmlFor="otp-verify-code" className="mb-1 block text-xs font-semibold text-slate-700">
              Kode OTP (otomatis dicek saat 6 digit terisi)
            </label>
            <input
              id="otp-verify-code"
              name="otpCode"
              type="text"
              inputMode="numeric"
              maxLength={6}
              autoComplete="one-time-code"
              value={verifyCode}
              onChange={(e) => {
                const val = e.target.value.replace(/\D/g, '').slice(0, 6);
                setVerifyCode(val);
                if (val.length < 6) setVerifyResult(null);
              }}
              placeholder="Ketik 6 digit kode OTP..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-base tabular-nums tracking-widest text-slate-800 placeholder:text-slate-400 placeholder:tracking-normal focus:border-emerald-600 focus:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-1 sm:text-sm"
            />
          </div>

          {verifyResult && (
            <Alert variant={verifyResult.valid ? 'success' : 'destructive'}>
              {verifyResult.valid ? (
                <CheckCircle2 className="h-4 w-4" />
              ) : (
                <AlertCircle className="h-4 w-4" />
              )}
              <AlertTitle>
                {verifyResult.valid ? 'Verifikasi Berhasil' : 'Verifikasi Gagal'}
              </AlertTitle>
              <AlertDescription>{verifyResult.message}</AlertDescription>
            </Alert>
          )}
        </div>

        <div className="flex-1 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900">Riwayat OTP</h3>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMaskOtp((v) => !v)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
              >
                {maskOtp ? <Eye size={12} /> : <EyeOff size={12} />}
                {maskOtp ? 'Tampilkan' : 'Sembunyikan'}
              </button>
              <span className="text-xs font-medium tabular-nums text-slate-500">{history.length} entri</span>
            </div>
          </div>

          {history.length === 0 ? (
            <Empty className="py-6">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <KeyRound />
                </EmptyMedia>
                <EmptyTitle>Belum Ada OTP</EmptyTitle>
                <EmptyDescription>
                  Kode OTP yang dikirim akan tercatat otomatis di sini.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
              {history.map((item) => {
                const isExpired =
                  item.status === 'expired' ||
                  (item.status === 'sent' && item.expiresAt && now > item.expiresAt);
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold tabular-nums text-slate-800">+{item.phone}</p>
                      <p className="truncate text-[11px] tabular-nums text-slate-500">
                        {item.code ? `OTP: ${maskOtp ? '••••••' : item.code}` : item.error} ·{' '}
                        {new Date(item.createdAt).toLocaleTimeString('id-ID')}
                      </p>
                    </div>
                    {item.status === 'verified' ? (
                      <span className="flex shrink-0 items-center gap-1 font-semibold text-emerald-700">
                        <CheckCircle2 size={13} aria-hidden="true" /> Terverifikasi
                      </span>
                    ) : isExpired ? (
                      <span className="flex shrink-0 items-center gap-1 font-semibold text-slate-500">
                        <Clock size={13} aria-hidden="true" /> Kedaluwarsa
                      </span>
                    ) : item.status === 'sent' ? (
                      <span className="flex shrink-0 items-center gap-1 font-semibold text-amber-700">
                        <Clock size={13} aria-hidden="true" /> Terkirim
                      </span>
                    ) : (
                      <span className="flex shrink-0 items-center gap-1 font-semibold text-rose-700">
                        <XCircle size={13} aria-hidden="true" /> Gagal
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
