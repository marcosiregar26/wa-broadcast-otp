import { useRef, useState } from 'react';
import { Upload, UserPlus, Trash2, Users, SquarePen, Check, X } from 'lucide-react';
import { postContacts, putContact, deleteContact, deleteAllContacts } from '../api';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from './ui/empty';
import { Button } from './ui/button';
import { Textarea } from './ui/textarea';
import { toast } from './ui/toast';

function parseContactLines(text) {
  const lines = String(text || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const parsed = [];
  for (const line of lines) {
    const parts = line.split(/[;,\t]+/).map((p) => p.trim());
    let name = '';
    let phone = '';
    if (parts.length >= 2) {
      // Deteksi kolom mana yang nomor HP
      const p0Digits = parts[0].replace(/\D/g, '');
      const p1Digits = parts[1].replace(/\D/g, '');
      if (p1Digits.length >= 8) {
        name = parts[0];
        phone = p1Digits;
      } else if (p0Digits.length >= 8) {
        phone = p0Digits;
        name = parts[1];
      }
    } else {
      phone = parts[0].replace(/\D/g, '');
    }
    if (phone.length >= 8 && !/^nama|name|no|nomor|phone$/i.test(line)) {
      parsed.push({ name, phone });
    }
  }
  return parsed;
}

export default function ContactImport({ contacts, setContacts }) {
  const [rawInput, setRawInput] = useState('');
  const [editingPhone, setEditingPhone] = useState(null);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const fileInputRef = useRef(null);

  const startEdit = (contact) => {
    setEditingPhone(contact.phone);
    setEditName(contact.name || '');
    setEditPhone(contact.phone || '');
  };

  const cancelEdit = () => {
    setEditingPhone(null);
    setEditName('');
    setEditPhone('');
  };

  const saveEdit = async () => {
    const cleanedPhone = editPhone.replace(/\D/g, '');
    if (cleanedPhone.length < 8) {
      toast.add({ type: 'warning', description: 'Nomor telepon minimal 8 digit.' });
      return;
    }
    const trimmedName = editName.trim();
    try {
      const { data } = await putContact(editingPhone, { name: trimmedName, phone: cleanedPhone });
      if (Array.isArray(data?.contacts)) {
        setContacts(data.contacts);
      }
      toast.add({ type: 'success', description: 'Kontak berhasil diperbarui.' });
      cancelEdit();
    } catch (err) {
      toast.add({
        type: 'error',
        description: err.response?.data?.error || 'Gagal memperbarui kontak.',
        priority: 'high',
      });
    }
  };

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseContactLines(text);
    if (parsed.length > 0) {
      try {
        const { data } = await postContacts(parsed);
        if (Array.isArray(data?.contacts)) {
          setContacts(data.contacts);
        }
        toast.add({ type: 'success', description: `${parsed.length} kontak diimpor dan disimpan.` });
      } catch (err) {
        toast.add({
          type: 'error',
          description: err.response?.data?.error || 'Gagal menyimpan kontak.',
          priority: 'high',
        });
      }
    } else {
      toast.add({ type: 'warning', description: 'Tidak ada kontak valid ditemukan di file.' });
    }
    e.target.value = '';
  };

  const handleAddText = async () => {
    const parsed = parseContactLines(rawInput);
    if (parsed.length === 0) {
      toast.add({ type: 'warning', description: 'Format kontak belum valid (gunakan: Nama, Nomor).' });
      return;
    }
    try {
      const { data } = await postContacts(parsed);
      if (Array.isArray(data?.contacts)) {
        setContacts(data.contacts);
      }
      setRawInput('');
      toast.add({ type: 'success', description: `${parsed.length} kontak ditambahkan dan disimpan.` });
    } catch (err) {
      toast.add({
        type: 'error',
        description: err.response?.data?.error || 'Gagal menambahkan kontak.',
        priority: 'high',
      });
    }
  };

  const handleDeleteContact = async (phone) => {
    try {
      const { data } = await deleteContact(phone);
      if (Array.isArray(data?.contacts)) {
        setContacts(data.contacts);
      }
    } catch {
      setContacts((prev) => prev.filter((x) => x.phone !== phone));
    }
  };

  const handleClearContacts = async () => {
    try {
      await deleteAllContacts();
      setContacts([]);
    } catch {
      setContacts([]);
    }
  };

  return (
    <div className="flex h-full max-h-[420px] flex-1 flex-col rounded-2xl border border-slate-200 bg-white shadow-sm lg:max-h-[calc(100vh-150px)] lg:min-h-[420px]">
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5">
        <div className="flex items-center gap-2 text-slate-900">
          <Users size={18} className="text-emerald-600" />
          <h2 className="text-sm font-bold">Kontak Personal (CSV)</h2>
          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-emerald-700">
            {contacts.length} kontak
          </span>
        </div>
        {contacts.length > 0 && (
          <button
            type="button"
            onClick={handleClearContacts}
            className="text-xs font-medium text-rose-600 hover:underline"
          >
            Kosongkan
          </button>
        )}
      </div>

      <div className="space-y-3 border-b border-slate-100 p-4">
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,.txt"
          onChange={handleFile}
          className="hidden"
        />

        <div className="flex gap-2">
          <Textarea
            rows={2}
            value={rawInput}
            onChange={(e) => setRawInput(e.target.value)}
            placeholder={'Tempel per baris:\nBudi Santoso, 081234567890'}
            className="min-h-[60px] resize-none text-xs"
          />
          <Button type="button" onClick={handleAddText} className="h-auto shrink-0">
            <UserPlus size={14} />
            Tambah
          </Button>
        </div>
        <p className="text-[11px] text-slate-500">
          Gunakan variabel <code className="rounded bg-slate-100 px-1">[nama]</code> atau{' '}
          <code className="rounded bg-slate-100 px-1">[nomor]</code> di pesan untuk sapaan otomatis.
        </p>
      </div>

      <div className="flex flex-1 flex-col overflow-y-auto p-3">
        {contacts.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Upload />
              </EmptyMedia>
              <EmptyTitle>Belum Ada Kontak</EmptyTitle>
              <EmptyDescription>
                Unggah file .CSV / .TXT (format: Nama, Nomor) atau tempel kontak di atas untuk memulai broadcast personal.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent className="flex-row justify-center gap-2">
              <Button onClick={() => fileInputRef.current?.click()}>
                <Upload size={14} />
                Upload File CSV
              </Button>
            </EmptyContent>
          </Empty>
        ) : (
          <div className="space-y-1.5">
            <div className="mb-2 flex justify-end">
              <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}>
                <Upload size={13} />
                Tambah dari CSV
              </Button>
            </div>
            {contacts.map((c) => (
              <div
                key={c.phone}
                className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs"
              >
                {editingPhone === c.phone ? (
                  <>
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <input
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') saveEdit();
                          if (e.key === 'Escape') cancelEdit();
                        }}
                        placeholder="Nama kontak"
                        aria-label="Edit nama kontak"
                        autoFocus
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                      />
                      <input
                        type="text"
                        inputMode="numeric"
                        value={editPhone}
                        onChange={(e) => setEditPhone(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') saveEdit();
                          if (e.key === 'Escape') cancelEdit();
                        }}
                        placeholder="Nomor WhatsApp"
                        aria-label="Edit nomor kontak"
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] tabular-nums text-slate-700 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                      />
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={saveEdit}
                        aria-label="Simpan kontak"
                        title="Simpan"
                        className="rounded-lg p-1.5 text-emerald-600 transition-colors hover:bg-emerald-50"
                      >
                        <Check size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={cancelEdit}
                        aria-label="Batal edit"
                        title="Batal"
                        className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-200/70 hover:text-slate-700"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-slate-800">{c.name || 'Tanpa Nama'}</p>
                      <p className="tabular-nums text-[11px] text-slate-500">+{c.phone}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => startEdit(c)}
                        aria-label="Edit kontak"
                        title="Edit kontak"
                        className="rounded p-1 text-slate-400 transition-colors hover:bg-slate-200/70 hover:text-slate-700"
                      >
                        <SquarePen size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteContact(c.phone)}
                        aria-label="Hapus kontak"
                        title="Hapus kontak"
                        className="rounded p-1 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
