import { useRef } from 'react';
import { Camera, SquarePen } from 'lucide-react';
import { Avatar, AvatarImage, AvatarFallback } from './ui/avatar';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { toast } from './ui/toast';
import { resizeImageToDataUrl } from '../utils/image';

export default function AdminProfile({
  adminUser,
  adminInfo,
  adminAvatar = '/admin-avatar.jpg',
  onAdminAvatarChange,
  onEditInfo,
  me,
}) {
  const displayName = me?.name || adminUser || 'Admin';
  const roleLabel = adminInfo?.role || 'Super Admin';
  const fileInputRef = useRef(null);

  const handleAvatarFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.add({ type: 'warning', description: 'Pilih file gambar (JPG, PNG, WebP).' });
      return;
    }
    try {
      const dataUrl = await resizeImageToDataUrl(file, 256);
      onAdminAvatarChange?.(dataUrl);
      toast.add({ type: 'success', description: 'Foto profil berhasil diperbarui.' });
    } catch (err) {
      toast.add({ type: 'error', description: err.message, priority: 'high' });
    }
  };

  return (
    <div className="w-full">
      <div className="grid grid-cols-1 gap-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:grid-cols-12">
        {/* Kiri: Avatar Besar + Nama WA Business */}
        <div className="flex flex-col items-center justify-center gap-4 border-b border-slate-100 pb-6 text-center lg:col-span-4 lg:border-b-0 lg:border-r lg:pb-0 lg:pr-6">
          <div className="flex flex-col items-center">
            <div className="relative">
              <Avatar size="xl" className="shadow-sm">
                <AvatarImage src={adminAvatar} alt={displayName} />
                <AvatarFallback>{String(displayName).slice(0, 2)}</AvatarFallback>
              </Avatar>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title="Ubah foto profil"
                aria-label="Ubah foto profil"
                className="absolute -bottom-1 -right-1 z-20 flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-sm transition-colors hover:bg-slate-50 hover:text-emerald-700"
              >
                <Camera size={14} />
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleAvatarFile}
                className="hidden"
              />
            </div>

            <h1 className="mt-4 text-lg font-bold text-slate-900">{displayName}</h1>
            <div className="mt-1.5">
              <Badge variant="success">{roleLabel}</Badge>
            </div>
            <p className="mt-2 max-w-[240px] text-xs leading-relaxed text-slate-500">
              {adminInfo?.bio || 'Kelola informasi akun admin dan sesi WhatsApp tertaut.'}
            </p>
          </div>
        </div>

        {/* Kanan: Informasi Akun & Sesi WhatsApp */}
        <div className="flex flex-col justify-between gap-5 lg:col-span-8">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900">Profil Akun</h2>
            </div>

            <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-100 bg-slate-50 p-4 text-xs sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <p className="text-slate-500">Peran</p>
                <p className="mt-1 font-semibold text-slate-900">{roleLabel}</p>
              </div>
              <div>
                <p className="text-slate-500">Nama Akun WhatsApp</p>
                <p className="mt-1 font-semibold text-slate-900">{me?.name || '-'}</p>
              </div>
              <div>
                <p className="text-slate-500">Nomor Terhubung</p>
                <p className="mt-1 tabular-nums font-semibold text-slate-900">
                  {me?.number ? `+${me.number}` : '-'}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Email</p>
                <p className="mt-1 truncate font-semibold text-slate-900">
                  {adminInfo?.email || '-'}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Instansi / Unit</p>
                <p className="mt-1 font-semibold text-slate-900">
                  {adminInfo?.institution || '-'}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Catatan</p>
                <p className="mt-1 font-semibold text-slate-900">
                  {adminInfo?.bio || '-'}
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline" onClick={onEditInfo}>
              <SquarePen size={14} />
              Edit Profil
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
