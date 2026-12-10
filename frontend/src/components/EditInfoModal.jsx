import { useEffect, useState } from 'react';
import { SquarePen, X, Check } from 'lucide-react';
import { Button } from './ui/button';
import { Textarea } from './ui/textarea';
import { toast } from './ui/toast';

export default function EditInfoModal({ open, onClose, adminInfo, onSave, me }) {
  const [form, setForm] = useState({
    role: 'Super Admin',
    email: 'admin@stbhinneka.ac.id',
    institution: 'Universitas Satya Terra Bhinneka',
    bio: 'Administrator Broadcast & OTP WhatsApp Kampus',
  });

  useEffect(() => {
    if (!open) return;
    setForm({
      role: adminInfo?.role || 'Super Admin',
      email: adminInfo?.email || '',
      institution: adminInfo?.institution || '',
      bio: adminInfo?.bio || '',
    });
  }, [open, adminInfo]);

  if (!open) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave?.({
      role: adminInfo?.role || form.role.trim() || 'Super Admin',
      email: adminInfo?.email || form.email.trim() || 'admin@stbhinneka.ac.id',
      institution: form.institution.trim(),
      bio: form.bio.trim(),
    });
    toast.add({ type: 'success', description: 'Semua informasi profil berhasil diperbarui.' });
    onClose?.();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 px-4">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2 text-slate-900">
            <SquarePen size={18} className="text-emerald-600" />
            <h2 className="text-sm font-bold">Edit Informasi Profil</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs sm:grid-cols-2">
            <div>
              <span className="text-slate-500">Nama Akun WA (Realtime)</span>
              <p className="mt-0.5 font-semibold text-slate-800">{me?.name || '-'}</p>
            </div>
            <div>
              <span className="text-slate-500">Nomor Terhubung</span>
              <p className="mt-0.5 tabular-nums font-semibold text-slate-800">
                {me?.number ? `+${me.number}` : '-'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="info-role" className="mb-1.5 block text-xs font-semibold text-slate-700">
                Peran
              </label>
              <input
                id="info-role"
                type="text"
                value={form.role}
                readOnly
                disabled
                className="w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2 text-sm text-slate-500 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="info-email" className="mb-1.5 block text-xs font-semibold text-slate-700">
                Email
              </label>
              <input
                id="info-email"
                type="email"
                value={form.email}
                readOnly
                disabled
                className="w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2 text-sm text-slate-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="info-institution" className="mb-1.5 block text-xs font-semibold text-slate-700">
              Instansi / Unit
            </label>
            <input
              id="info-institution"
              type="text"
              value={form.institution}
              onChange={(e) => setForm((p) => ({ ...p, institution: e.target.value }))}
              placeholder="Universitas Satya Terra Bhinneka"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
          </div>

          <div>
            <label htmlFor="info-bio" className="mb-1.5 block text-xs font-semibold text-slate-700">
              Catatan / Deskripsi
            </label>
            <Textarea
              id="info-bio"
              rows={2}
              value={form.bio}
              onChange={(e) => setForm((p) => ({ ...p, bio: e.target.value }))}
              placeholder="Deskripsi singkat peran admin..."
              className="min-h-[64px] resize-none text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Batal
            </Button>
            <Button type="submit">
              <Check size={14} />
              Simpan Perubahan
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
