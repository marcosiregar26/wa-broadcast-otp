import { useEffect, useState } from 'react';
import {
  Send,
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
import { DurationInput } from './ui/duration-input';
import { Calendar } from './ui/calendar';
import { toast } from './ui/toast';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from './ui/select';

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
  const [selectedTplId, setSelectedTplId] = useState(null);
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

        {/* Template Select */}
        <div className="flex flex-wrap items-center gap-2">
          <Select
            items={[
              { label: 'Pilih Template...', value: null },
              ...templates.map((t) => ({ label: t.name, value: t.id })),
            ]}
            value={selectedTplId}
            onValueChange={(id) => {
              setSelectedTplId(id);
              const found = templates.find((t) => t.id === id);
              if (found?.content) setMessage(found.content);
            }}
            className="w-48"
          >
            <SelectTrigger className="h-8">
              <SelectValue placeholder="Pilih Template..." />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectLabel>Template Pesan</SelectLabel>
                {templates.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.name}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>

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
        placeholder="Tulis pesan... Variabel: [nama_grup] / [nama], [tanggal], [hari]"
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
          <DurationInput
            id="broadcast-delay"
            name="delaySeconds"
            label="Jeda"
            unit="dtk"
            value={delaySeconds}
            min={1}
            max={60}
            onChange={setDelaySeconds}
          />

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
              if (!next) {
                setScheduledAt('');
              } else if (!scheduledAt) {
                const d = new Date(Date.now() + 5 * 60 * 1000);
                const pad = (n) => String(n).padStart(2, '0');
                setScheduledAt(
                  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
                );
              }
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

      {enableSchedule && (() => {
        const parsedDate = scheduledAt ? new Date(scheduledAt) : new Date();
        const validDate = !Number.isNaN(parsedDate.getTime()) ? parsedDate : new Date();
        const pad = (n) => String(n).padStart(2, '0');
        const timePart = scheduledAt && scheduledAt.includes('T')
          ? scheduledAt.split('T')[1].slice(0, 5)
          : `${pad(validDate.getHours())}:${pad(validDate.getMinutes())}`;

        const handleDateSelect = (day) => {
          if (!day) return;
          const dateStr = `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;
          setScheduledAt(`${dateStr}T${timePart}`);
        };

        const handleTimeChange = (e) => {
          const nextTime = e.target.value || '09:00';
          const dateStr = `${validDate.getFullYear()}-${pad(validDate.getMonth() + 1)}-${pad(validDate.getDate())}`;
          setScheduledAt(`${dateStr}T${nextTime}`);
        };

        return (
          <div className="flex flex-col gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 sm:flex-row sm:items-start">
            <Calendar
              mode="single"
              selected={validDate}
              onSelect={handleDateSelect}
              captionLayout="dropdown"
              disabled={{ before: new Date() }}
              className="rounded-lg border shadow-xs"
            />
            <div className="flex flex-1 flex-col gap-3">
              <div>
                <p className="text-xs font-bold text-emerald-950">Waktu Kirim Otomatis</p>
                <p className="mt-0.5 text-[11px] text-emerald-800/80">
                  Pilih tanggal di kalender dan atur jam pengiriman broadcast.
                </p>
              </div>
              <div>
                <label htmlFor="schedule-time-input" className="mb-1 block text-xs font-semibold text-emerald-900">
                  Jam Kirim
                </label>
                <input
                  id="schedule-time-input"
                  type="time"
                  value={timePart}
                  onChange={handleTimeChange}
                  className="rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-xs font-semibold tabular-nums text-slate-800 focus:border-emerald-600 focus:outline-none"
                />
              </div>
              <div className="rounded-lg border border-emerald-200/80 bg-white/80 px-3 py-2 text-xs text-emerald-900">
                Dijadwalkan: <span className="font-semibold">{validDate.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</span> pukul <span className="font-semibold tabular-nums">{timePart}</span>
              </div>
            </div>
          </div>
        );
      })()}

      <p className="text-xs text-slate-500">
        Tips: gunakan jeda minimal 3–5 detik antar tujuan agar akun tidak dianggap spam oleh WhatsApp.
      </p>
    </div>
  );
}
