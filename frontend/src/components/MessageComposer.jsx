import { useEffect, useState } from 'react';
import {
  Send,
  Timer,
  MessageSquareText,
  Paperclip,
  X,
  CalendarClock,
  FileText,
  BookmarkPlus,
  Trash2,
} from 'lucide-react';
import { getTemplates, postTemplate, deleteTemplate } from '../api';
import { Textarea } from './ui/textarea';
import { toast } from './ui/toast';
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from './ui/combobox';

export default function MessageComposer({
  message,
  setMessage,
  delaySeconds,
  setDelaySeconds,
  media,
  setMedia,
  scheduledAt,
  setScheduledAt,
  onSend,
  sending,
  selectedCount,
  targetMode,
}) {
  const [templates, setTemplates] = useState([]);
  const [showSaveTpl, setShowSaveTpl] = useState(false);
  const [tplName, setTplName] = useState('');
  const [enableSchedule, setEnableSchedule] = useState(false);

  useEffect(() => {
    getTemplates()
      .then(({ data }) => {
        if (Array.isArray(data.templates)) setTemplates(data.templates);
      })
      .catch(() => {});
  }, []);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      toast.add({ type: 'warning', description: 'Ukuran file maksimal 15 MB.' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      setMedia({
        filename: file.name,
        mimetype: file.type || 'application/octet-stream',
        dataBase64: base64,
        previewUrl: file.type?.startsWith('image/') ? result : null,
      });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSaveTemplate = async () => {
    if (!tplName.trim() || !message.trim()) return;
    try {
      const { data } = await postTemplate({ name: tplName.trim(), content: message });
      if (data.template) {
        setTemplates((prev) => [data.template, ...prev]);
        toast.add({ type: 'success', description: `Template "${data.template.name}" disimpan.` });
      }
      setTplName('');
      setShowSaveTpl(false);
    } catch {
      // abaikan error
    }
  };

  const handleDeleteTemplate = async (id) => {
    try {
      const { data } = await deleteTemplate(id);
      if (Array.isArray(data.templates)) setTemplates(data.templates);
    } catch {
      // abaikan
    }
  };

  return (
    <div className="flex flex-1 flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-slate-900">
          <MessageSquareText size={18} aria-hidden="true" className="text-emerald-600" />
          <label htmlFor="broadcast-message" className="text-sm font-bold">
            Tulis Pesan Massal
          </label>
        </div>

        {/* Template Combobox */}
        <div className="flex flex-wrap items-center gap-2">
          <Combobox
            items={templates}
            itemToString={(t) => t?.name || ''}
            onValueChange={(tpl) => {
              if (tpl?.content) setMessage(tpl.content);
            }}
          >
            <ComboboxInput placeholder="Pilih Template..." />
            <ComboboxContent>
              <ComboboxEmpty>Template tidak ditemukan.</ComboboxEmpty>
              <ComboboxList>
                {(item) => (
                  <ComboboxItem key={item.id} value={item}>
                    {item.name}
                  </ComboboxItem>
                )}
              </ComboboxList>
            </ComboboxContent>
          </Combobox>

          <button
            type="button"
            onClick={() => setShowSaveTpl((v) => !v)}
            title="Simpan pesan saat ini sebagai template"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            <BookmarkPlus size={13} />
            Simpan Template
          </button>
        </div>
      </div>

      {showSaveTpl && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <input
            type="text"
            value={tplName}
            onChange={(e) => setTplName(e.target.value)}
            placeholder="Nama template (mis: Info KRS)"
            className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800"
          />
          <button
            type="button"
            onClick={handleSaveTemplate}
            className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
          >
            Simpan
          </button>
          {templates.length > 0 && (
            <div className="flex w-full flex-wrap gap-1.5 pt-1">
              {templates.map((t) => (
                <span
                  key={t.id}
                  className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[11px] text-slate-600 ring-1 ring-slate-200"
                >
                  {t.name}
                  <button
                    type="button"
                    onClick={() => handleDeleteTemplate(t.id)}
                    className="text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 size={11} />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      <Textarea
        id="broadcast-message"
        name="broadcastMessage"
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        rows={6}
        placeholder="Tulis pesan... Variabel: {{nama_grup}} / {{nama}}, {{tanggal}}, {{hari}}"
        className="min-h-[160px] resize-y p-4 text-base sm:text-sm lg:min-h-[240px]"
      />

      {/* Media Attachment Preview */}
      {media && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs">
          <div className="flex min-w-0 items-center gap-2.5">
            {media.previewUrl ? (
              <img src={media.previewUrl} alt={media.filename} className="h-10 w-10 rounded-lg object-cover" />
            ) : (
              <FileText size={20} className="shrink-0 text-emerald-700" />
            )}
            <div className="min-w-0">
              <p className="truncate font-semibold text-slate-800">{media.filename}</p>
              <p className="text-[11px] text-slate-500">{media.mimetype}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMedia(null)}
            className="rounded-lg p-1 text-slate-500 hover:bg-white hover:text-rose-600"
          >
            <X size={15} />
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 focus-within:border-emerald-600 focus-within:bg-white focus-within:ring-2 focus-within:ring-emerald-600/30">
            <Timer size={14} aria-hidden="true" className="text-slate-500" />
            <label htmlFor="broadcast-delay" className="text-xs font-medium text-slate-600">
              Jeda
            </label>
            <input
              id="broadcast-delay"
              name="delaySeconds"
              type="number"
              inputMode="numeric"
              min={1}
              value={delaySeconds}
              onChange={(e) => setDelaySeconds(Number(e.target.value))}
              className="w-12 bg-transparent text-base font-semibold tabular-nums text-slate-800 focus-visible:outline-none sm:text-sm"
            />
            <span className="text-xs text-slate-500">dtk</span>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100">
            <Paperclip size={14} />
            Lampiran Gambar/PDF
            <input
              type="file"
              accept="image/*,.pdf,.doc,.docx,.xls,.xlsx"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>

          <button
            type="button"
            onClick={() => {
              const next = !enableSchedule;
              setEnableSchedule(next);
              if (!next) setScheduledAt('');
            }}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
              enableSchedule
                ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <CalendarClock size={14} />
            Jadwalkan
          </button>
        </div>

        <button
          type="button"
          onClick={onSend}
          disabled={sending}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold tabular-nums text-white shadow-sm transition-[transform,background-color] duration-150 ease-out hover:bg-emerald-800 active:not-disabled:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 disabled:shadow-none sm:w-auto"
        >
          {enableSchedule && scheduledAt ? <CalendarClock size={15} /> : <Send size={15} aria-hidden="true" />}
          {sending
            ? 'Memproses...'
            : enableSchedule && scheduledAt
            ? `Jadwalkan (${selectedCount} ${targetMode === 'contacts' ? 'kontak' : 'grup'})`
            : `Kirim ke ${selectedCount} ${targetMode === 'contacts' ? 'kontak' : 'grup'}`}
        </button>
      </div>

      {enableSchedule && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 px-3.5 py-2.5">
          <label htmlFor="schedule-time" className="text-xs font-semibold text-emerald-900">
            Waktu Kirim Otomatis:
          </label>
          <input
            id="schedule-time"
            type="datetime-local"
            value={scheduledAt}
            onChange={(e) => setScheduledAt(e.target.value)}
            className="rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-xs text-slate-800"
          />
        </div>
      )}

      <p className="text-xs text-slate-500">
        Tips: gunakan jeda minimal 3–5 detik antar tujuan agar akun tidak dianggap spam oleh WhatsApp.
      </p>
    </div>
  );
}
