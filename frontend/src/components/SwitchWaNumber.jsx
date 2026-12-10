import { useEffect, useState } from 'react';
import { Smartphone, RefreshCw, ArrowLeft, UserPlus, CheckCircle2 } from 'lucide-react';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from './ui/alert-dialog';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from './ui/select';
import QRPanel from './QRPanel';

const LINK_METHODS = [
  { label: 'Nomor Telepon (Kode Pairing)', value: 'phone' },
  { label: 'Scan QR Code', value: 'qr' },
];

export default function SwitchWaNumber({
  me,
  status,
  qrImage,
  pairingCode,
  pairingPhone,
  loadingInfo,
  savedSessions = [],
  onSwitchSaved,
  onStartNew,
  onRequestPairingCode,
  onReconnectPrevious,
  onBack,
  switching,
}) {
  const [method, setMethod] = useState('phone');
  const [selectedClientId, setSelectedClientId] = useState('');

  const sessionItems = savedSessions.map((s) => ({
    label: `${s.displayName || 'WhatsApp'} (+${s.phoneNumber})`,
    value: s.clientId,
  }));

  useEffect(() => {
    if (!selectedClientId && savedSessions.length > 0) {
      const other = savedSessions.find((s) => s.phoneNumber !== me?.number);
      setSelectedClientId((other || savedSessions[0]).clientId);
    }
  }, [savedSessions, me, selectedClientId]);

  return (
    <div className="w-full space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
            <Smartphone size={22} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold text-slate-900">Ganti Nomor WhatsApp</h1>
              <Badge variant={status === 'ready' ? 'success' : 'secondary'}>
                {status === 'ready' ? 'Terhubung' : status}
              </Badge>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              {me?.number
                ? `Nomor aktif saat ini: ${me.name || 'WhatsApp'} (+${me.number})`
                : 'Pilih nomor tersimpan tanpa scan QR, atau tautkan nomor baru.'}
            </p>
          </div>
        </div>

        <Button variant="outline" onClick={onBack}>
          <ArrowLeft size={14} />
          Kembali
        </Button>
      </div>

      {status === 'ready' ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Pakai Nomor yang Sudah Pernah Login (Tanpa Scan QR) */}
          <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-slate-900">
                <CheckCircle2 size={18} className="text-emerald-600" />
                <h2 className="text-sm font-bold">Nomor Tersimpan (Tanpa Scan QR)</h2>
              </div>
              <p className="text-xs text-slate-500">
                Nomor yang sudah pernah login tersimpan otomatis. Pilih di bawah untuk langsung menyambung ulang tanpa scan QR lagi.
              </p>

              {sessionItems.length > 0 ? (
                <div className="pt-2">
                  <Select
                    items={sessionItems}
                    value={selectedClientId}
                    onValueChange={setSelectedClientId}
                    className="w-full"
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Pilih nomor tersimpan..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectLabel>Nomor Tersimpan</SelectLabel>
                        {sessionItems.map((item) => (
                          <SelectItem key={item.value} value={item.value}>
                            {item.label}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </div>
              ) : (
                <p className="pt-2 text-xs text-slate-400">Belum ada nomor tersimpan lainnya.</p>
              )}
            </div>

            <div className="flex justify-end">
              <Button
                variant="outline"
                disabled={switching || !selectedClientId}
                onClick={() => onSwitchSaved(selectedClientId)}
              >
                <RefreshCw size={14} className={switching ? 'animate-spin' : ''} />
                Hubungkan Tanpa Scan QR
              </Button>
            </div>
          </div>

          {/* Tautkan Nomor Baru */}
          <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-slate-900">
                <UserPlus size={18} className="text-emerald-600" />
                <h2 className="text-sm font-bold">Tautkan Nomor Baru</h2>
              </div>
              <p className="text-xs text-slate-500">
                Menautkan nomor baru akan tetap menyimpan sesi nomor lama sehingga Anda bisa beralih kembali kapan saja tanpa scan QR ulang.
              </p>

              <div className="pt-2">
                <Select
                  items={LINK_METHODS}
                  value={method}
                  onValueChange={setMethod}
                  className="w-full"
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectLabel>Metode Tautan</SelectLabel>
                      {LINK_METHODS.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex justify-end">
              <AlertDialog>
                <AlertDialogTrigger
                  render={
                    <Button disabled={switching}>
                      <UserPlus size={14} />
                      {switching ? 'Menyiapkan...' : 'Tautkan Nomor Baru'}
                    </Button>
                  }
                />
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Tautkan Nomor WhatsApp Baru?</AlertDialogTitle>
                    <AlertDialogDescription>
                      Sesi nomor yang sedang aktif tetap tersimpan dan bisa dipilih kembali kapan saja tanpa scan QR ulang.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Batal</AlertDialogCancel>
                    <AlertDialogAction onClick={onStartNew}>
                      Lanjutkan
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </div>
        </div>
      ) : (
        <QRPanel
          qrImage={qrImage}
          pairingCode={pairingCode}
          pairingPhone={pairingPhone}
          status={status}
          loading={loadingInfo}
          savedSessions={savedSessions}
          onSwitchSaved={onSwitchSaved}
          onRequestPairingCode={onRequestPairingCode}
          onReconnectPrevious={onReconnectPrevious}
          onStartNewNumber={onStartNew}
          sessionBusy={switching}
          initialMode={method}
        />
      )}
    </div>
  );
}
