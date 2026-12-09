import { useEffect, useState } from 'react';
import {
  Shield,
  Save,
  Key,
  Copy,
  Check,
  RefreshCw,
  Smartphone,
  LogOut,
} from 'lucide-react';
import { Avatar, AvatarFallback } from './ui/avatar';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { toast } from './ui/toast';
import { getApiKey, postAdminRename, postRotateApiKey, ADMIN_TOKEN_KEY } from '../api';

export default function AdminProfile({
  adminUser,
  onAdminUserChange,
  me,
  waStatus,
  onLogoutWa,
  onLogoutAdmin,
}) {
  const [nameInput, setNameInput] = useState(adminUser || '');
  const [savingName, setSavingName] = useState(false);

  const [apiKey, setApiKey] = useState('');
  const [copied, setCopied] = useState(false);
  const [rotating, setRotating] = useState(false);

  useEffect(() => {
    setNameInput(adminUser || '');
  }, [adminUser]);

  useEffect(() => {
    getApiKey()
      .then(({ data }) => setApiKey(data.apiKey || ''))
      .catch(() => {});
  }, []);

  const handleSaveName = async (e) => {
    e.preventDefault();
    if (!nameInput.trim()) return;
    setSavingName(true);
    try {
      const { data } = await postAdminRename(nameInput.trim());
      localStorage.setItem(ADMIN_TOKEN_KEY, data.token);
      onAdminUserChange(data.username);
      toast.add({ type: 'success', description: `Nama profil diperbarui menjadi "${data.username}".` });
    } catch (err) {
      toast.add({
        type: 'error',
        description: err.response?.data?.error || 'Gagal memperbarui nama profil.',
        priority: 'high',
      });
    } finally {
      setSavingName(false);
    }
  };

  const handleCopyKey = async () => {
    if (!apiKey) return;
    await navigator.clipboard.writeText(apiKey).catch(() => {});
    setCopied(true);
    toast.add({ type: 'info', description: 'API Key disalin ke clipboard.' });
    setTimeout(() => setCopied(false), 2000);
  };

  const handleRotateKey = async () => {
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
    <div className="w-full space-y-5">
      {/* Header Card Profil */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-4">
          <Avatar size="lg">
            <AvatarFallback>{String(adminUser || 'AD').slice(0, 2)}</AvatarFallback>
          </Avatar>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold capitalize text-slate-900">{adminUser}</h1>
              <Badge variant="success">Administrator</Badge>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Kelola informasi akun admin, sesi WhatsApp tertaut, dan API Key integrasi.
            </p>
          </div>
        </div>

        <Button variant="destructive" onClick={onLogoutAdmin}>
          <LogOut size={14} />
          Logout Admin
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Form Edit Nama Admin */}
        <form
          onSubmit={handleSaveName}
          className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-slate-900">
              <Shield size={18} className="text-emerald-600" />
              <h2 className="text-sm font-bold">Informasi Akun Admin</h2>
            </div>

            <div>
              <label htmlFor="profile-admin-name" className="mb-1.5 block text-xs font-semibold text-slate-700">
                Nama / Username Admin
              </label>
              <input
                id="profile-admin-name"
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Masukkan nama admin"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <Button type="submit" disabled={savingName}>
              <Save size={14} />
              {savingName ? 'Menyimpan...' : 'Simpan Perubahan'}
            </Button>
          </div>
        </form>

        {/* Sesi WhatsApp Tertaut */}
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-slate-900">
                <Smartphone size={18} className="text-emerald-600" />
                <h2 className="text-sm font-bold">Sesi WhatsApp Tertaut</h2>
              </div>
              <Badge variant={waStatus === 'ready' ? 'success' : 'secondary'}>
                {waStatus === 'ready' ? 'Terhubung' : waStatus}
              </Badge>
            </div>

            <div className="rounded-xl border border-slate-100 bg-slate-50 p-4 text-xs">
              <p className="text-slate-500">Nama Akun WhatsApp</p>
              <p className="mt-0.5 font-semibold text-slate-900">{me?.name || '-'}</p>
              <p className="mt-2.5 text-slate-500">Nomor Terhubung</p>
              <p className="mt-0.5 tabular-nums font-semibold text-slate-900">
                {me?.number ? `+${me.number}` : '-'}
              </p>
            </div>
          </div>

          <div className="flex justify-end">
            <Button variant="outline" onClick={onLogoutWa}>
              <RefreshCw size={14} />
              Ganti Nomor WA
            </Button>
          </div>
        </div>
      </div>

      {/* API Key Integrasi */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-3 flex items-center gap-2 text-slate-900">
          <Key size={18} className="text-emerald-600" />
          <h2 className="text-sm font-bold">API Key Integrasi Eksternal</h2>
        </div>
        <p className="mb-3 text-xs text-slate-500">
          Gunakan header <code className="rounded bg-slate-100 px-1 py-0.5">X-API-Key</code> untuk memanggil layanan OTP dari aplikasi eksternal.
        </p>

        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
          <code className="min-w-0 flex-1 truncate text-xs font-semibold text-slate-800">
            {apiKey || 'Memuat...'}
          </code>
          <Button variant="outline" size="sm" onClick={handleCopyKey}>
            {copied ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
            {copied ? 'Disalin' : 'Salin'}
          </Button>
          <Button variant="outline" size="sm" onClick={handleRotateKey} disabled={rotating}>
            <RefreshCw size={13} className={rotating ? 'animate-spin' : ''} />
            Rotate Key
          </Button>
        </div>
      </div>
    </div>
  );
}
