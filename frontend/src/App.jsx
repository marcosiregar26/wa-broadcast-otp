import { useEffect, useState, useCallback, useRef } from 'react';
import {
  Megaphone,
  KeyRound,
  History,
  Wifi,
  WifiOff,
  Loader2,
  QrCode,
  RotateCcw,
  LogOut,
  Key,
  Users,
  UserCheck,
  Shield,
  AlertCircle,
  CheckCircle2,
  RefreshCcw,
  Pencil,
} from 'lucide-react';
import {
  socket,
  ADMIN_TOKEN_KEY,
  getAdminMe,
  postAdminRename,
  getStatus,
  getGroups,
  getBroadcastHistory,
  postBroadcast,
  postBroadcastContacts,
  postSchedule,
  postPairingCode,
  postLogout,
  postRestart,
  postResetSession,
} from './api';
import LoginModal from './components/LoginModal';
import ApiKeyModal from './components/ApiKeyModal';
import QRPanel from './components/QRPanel';
import GroupList from './components/GroupList';
import ContactImport from './components/ContactImport';
import MessageComposer from './components/MessageComposer';
import ProgressLog from './components/ProgressLog';
import OTPPanel from './components/OTPPanel';
import BroadcastHistory from './components/BroadcastHistory';
import { Alert, AlertTitle, AlertDescription } from './components/ui/alert';
import { Badge } from './components/ui/badge';
import { Spinner } from './components/ui/spinner';
import { Toaster, toast } from './components/ui/toast';
import { Button } from './components/ui/button';
import { ButtonGroup } from './components/ui/button-group';
import { Avatar, AvatarFallback } from './components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './components/ui/dropdown-menu';

const STATUS_BADGE = {
  idle: { label: 'Menyiapkan...', dot: 'bg-slate-300', icon: Loader2, spin: true },
  qr: { label: 'Scan QR', dot: 'bg-amber-300', icon: QrCode, spin: false },
  loading: { label: 'Menyinkronkan...', dot: 'bg-amber-300', icon: Loader2, spin: true },
  authenticated: { label: 'Autentikasi...', dot: 'bg-amber-300', icon: Loader2, spin: true },
  ready: { label: 'Terhubung', dot: 'bg-emerald-300', icon: Wifi, spin: false },
  disconnected: { label: 'Terputus', dot: 'bg-rose-300', icon: WifiOff, spin: false },
};

export default function App() {
  const [adminUser, setAdminUser] = useState(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [showApiKeyModal, setShowApiKeyModal] = useState(false);
  const [showRenameModal, setShowRenameModal] = useState(false);
  const [renameInput, setRenameInput] = useState('');
  const [renaming, setRenaming] = useState(false);

  const [activeTab, setActiveTab] = useState('broadcast'); // broadcast | otp | history
  const [targetMode, setTargetMode] = useState('groups'); // groups | contacts

  const [status, setStatus] = useState('idle');
  const [me, setMe] = useState(null);
  const [qrImage, setQrImage] = useState(null);
  const [pairingCode, setPairingCode] = useState(null);
  const [pairingPhone, setPairingPhone] = useState(null);
  const [loadingInfo, setLoadingInfo] = useState(null);

  const [groups, setGroups] = useState([]);
  const groupsRef = useRef([]);
  const [loadingGroups, setLoadingGroups] = useState(false);
  const [selected, setSelected] = useState([]);
  const [contacts, setContacts] = useState([]);

  const [message, setMessage] = useState('');
  const [delaySeconds, setDelaySeconds] = useState(4);
  const [media, setMedia] = useState(null);
  const [scheduledAt, setScheduledAt] = useState('');
  const [sending, setSending] = useState(false);
  const [sessionBusy, setSessionBusy] = useState(false);
  const [logs, setLogs] = useState([]);
  const [logTotal, setLogTotal] = useState(0);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const lastWheelSwitchRef = useRef(0);

  const tabsOrder = ['broadcast', 'otp', 'history'];
  const handleSidebarWheel = (e) => {
    if (Math.abs(e.deltaY) < 12) return;
    const nowTs = Date.now();
    if (nowTs - lastWheelSwitchRef.current < 260) return;
    lastWheelSwitchRef.current = nowTs;
    const idx = tabsOrder.indexOf(activeTab);
    if (idx === -1) return;
    const nextIdx =
      e.deltaY > 0
        ? (idx + 1) % tabsOrder.length
        : (idx - 1 + tabsOrder.length) % tabsOrder.length;
    setActiveTab(tabsOrder[nextIdx]);
  };

  useEffect(() => {
    groupsRef.current = groups;
  }, [groups]);

  // Cek sesi login admin
  useEffect(() => {
    const token = localStorage.getItem(ADMIN_TOKEN_KEY);
    if (!token) {
      setCheckingAuth(false);
      return;
    }
    getAdminMe()
      .then(({ data }) => setAdminUser(data.username))
      .catch(() => {
        localStorage.removeItem(ADMIN_TOKEN_KEY);
        setAdminUser(null);
      })
      .finally(() => setCheckingAuth(false));

    const onUnauthorized = () => setAdminUser(null);
    window.addEventListener('wa:unauthorized', onUnauthorized);
    return () => window.removeEventListener('wa:unauthorized', onUnauthorized);
  }, []);

  const fetchGroups = useCallback(async () => {
    setLoadingGroups(true);
    setError(null);
    try {
      const { data } = await getGroups();
      const nextGroups = Array.isArray(data.groups) ? data.groups : [];
      const validIds = new Set(nextGroups.map((g) => g.id));
      setGroups(nextGroups);
      setSelected((prev) => prev.filter((id) => validIds.has(id)));
    } catch (err) {
      setError(err.response?.data?.error || 'Gagal memuat daftar grup.');
    } finally {
      setLoadingGroups(false);
    }
  }, []);

  const fetchBroadcastHistory = useCallback(async () => {
    try {
      const { data } = await getBroadcastHistory();
      if (Array.isArray(data.broadcasts) && data.broadcasts.length > 0) {
        const latest = data.broadcasts[0];
        setLogTotal(latest.totalGroups);
        setLogs(
          latest.logs.map((l) => ({
            groupId: l.groupId,
            name: l.name,
            status: l.status,
          }))
        );
      }
    } catch {
      // abaikan jika belum ada riwayat
    }
  }, []);

  useEffect(() => {
    if (!adminUser) return;

    fetchBroadcastHistory();
    getStatus()
      .then(({ data }) => {
        setStatus(data.status);
        if (data.me) setMe(data.me);
        if (data.qrImage) setQrImage(data.qrImage);
        if (data.pairingCode) {
          setPairingCode(data.pairingCode);
          setPairingPhone(data.pairingPhone || null);
        }
        setLoadingInfo(data.loading || null);
        if (data.status === 'ready') {
          fetchGroups();
        }
      })
      .catch(() => {
        setError('Tidak dapat terhubung ke backend.');
      });

    const onStatus = (payload) => {
      setStatus(payload.status);
      if (payload.me) setMe(payload.me);
      if (payload.loading !== undefined) {
        setLoadingInfo(payload.loading);
      }
      if (payload.status === 'qr') {
        setLoadingInfo(null);
        setError(null);
      }
      if (payload.status === 'loading' || payload.status === 'authenticated') {
        setQrImage(null);
        setError(null);
      }
      if (payload.status === 'ready') {
        setQrImage(null);
        setPairingCode(null);
        setPairingPhone(null);
        setLoadingInfo(null);
        setError(null);
        fetchGroups();
        toast.add({ type: 'success', description: 'WhatsApp berhasil terhubung.' });
      }
      if (payload.status === 'disconnected') {
        setMe(null);
        setQrImage(null);
        setPairingCode(null);
        setPairingPhone(null);
        setLoadingInfo(null);
        setGroups([]);
        setSelected([]);
        if (payload.reason) {
          setError(`WhatsApp terputus: ${payload.reason}`);
          toast.add({ type: 'error', description: `WhatsApp terputus: ${payload.reason}`, priority: 'high' });
        }
      }
    };

    const onQr = (payload) => {
      setQrImage(payload.qrImage);
      setLoadingInfo(null);
      setError(null);
    };

    const onPairingCode = (payload) => {
      setPairingCode(payload.code);
      setPairingPhone(payload.phone || null);
      setError(null);
    };

    const onProgress = (progress) => {
      setLogTotal(progress.total);
      setLogs((prev) => [
        ...prev,
        {
          groupId: progress.groupId,
          name: progress.name || groupsRef.current.find((g) => g.id === progress.groupId)?.name,
          status: progress.result.status,
        },
      ]);
    };

    const onDone = () => {
      setSending(false);
      setNotice('Broadcast selesai diproses.');
      toast.add({ type: 'success', description: 'Semua pesan broadcast selesai diproses.' });
    };
    const onBroadcastError = (payload) => {
      setSending(false);
      setError(payload.error);
      toast.add({ type: 'error', description: payload.error, priority: 'high' });
    };

    const onGroupsUpdated = (payload) => {
      const nextGroups = Array.isArray(payload?.groups) ? payload.groups : [];
      const validIds = new Set(nextGroups.map((g) => g.id));
      setGroups(nextGroups);
      setSelected((prev) => prev.filter((id) => validIds.has(id)));
    };

    socket.on('wa:status', onStatus);
    socket.on('wa:qr', onQr);
    socket.on('wa:pairing-code', onPairingCode);
    socket.on('wa:groups-updated', onGroupsUpdated);
    socket.on('wa:broadcast-progress', onProgress);
    socket.on('wa:broadcast-done', onDone);
    socket.on('wa:broadcast-error', onBroadcastError);

    return () => {
      socket.off('wa:status', onStatus);
      socket.off('wa:qr', onQr);
      socket.off('wa:pairing-code', onPairingCode);
      socket.off('wa:groups-updated', onGroupsUpdated);
      socket.off('wa:broadcast-progress', onProgress);
      socket.off('wa:broadcast-done', onDone);
      socket.off('wa:broadcast-error', onBroadcastError);
    };
  }, [adminUser, fetchGroups, fetchBroadcastHistory]);

  const toggleGroup = (id) => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((g) => g !== id) : [...prev, id]));
  };

  const toggleAll = (ids, checkAll) => {
    setSelected((prev) => {
      if (checkAll) return Array.from(new Set([...prev, ...ids]));
      return prev.filter((id) => !ids.includes(id));
    });
  };

  const handleSend = async () => {
    const targetCount = targetMode === 'contacts' ? contacts.length : selected.length;
    if (targetCount === 0) {
      setError(
        targetMode === 'contacts'
          ? 'Tambahkan minimal 1 kontak tujuan terlebih dahulu.'
          : 'Pilih minimal 1 grup tujuan terlebih dahulu.'
      );
      return;
    }
    if (!message.trim() && !media) {
      setError('Tulis pesan atau pilih lampiran media terlebih dahulu.');
      document.getElementById('broadcast-message')?.focus();
      return;
    }

    setError(null);
    setNotice(null);

    const mediaPayload = media
      ? { filename: media.filename, mimetype: media.mimetype, dataBase64: media.dataBase64 }
      : null;

    if (scheduledAt) {
      const ts = new Date(scheduledAt).getTime();
      setSending(true);
      try {
        await postSchedule({
          targetType: targetMode,
          groupIds: targetMode === 'groups' ? selected : [],
          contacts: targetMode === 'contacts' ? contacts : [],
          message,
          delayMs: delaySeconds * 1000,
          media: mediaPayload,
          scheduledAt: ts,
        });
        setScheduledAt('');
        const msg = `Broadcast dijadwalkan untuk ${new Date(ts).toLocaleString('id-ID')}.`;
        setNotice(`${msg} Cek di tab Riwayat.`);
        toast.add({ type: 'success', description: msg });
      } catch (err) {
        const msg = err.response?.data?.error || 'Gagal menjadwalkan broadcast.';
        setError(msg);
        toast.add({ type: 'error', description: msg, priority: 'high' });
      } finally {
        setSending(false);
      }
      return;
    }

    setLogs([]);
    setLogTotal(targetCount);
    setSending(true);
    try {
      if (targetMode === 'contacts') {
        await postBroadcastContacts({
          contacts,
          message,
          delayMs: delaySeconds * 1000,
          media: mediaPayload,
        });
      } else {
        await postBroadcast({
          groupIds: selected,
          message,
          delayMs: delaySeconds * 1000,
          media: mediaPayload,
        });
      }
    } catch (err) {
      setSending(false);
      setError(err.response?.data?.error || 'Gagal memulai broadcast.');
    }
  };

  const handleLogout = async () => {
    if (sessionBusy) return;
    setSessionBusy(true);
    try {
      setError(null);
      setActiveTab('broadcast');
      await postLogout();
    } catch (err) {
      setError(err.response?.data?.error || 'Gagal logout.');
    } finally {
      setSessionBusy(false);
    }
  };

  const handleResetSession = async () => {
    if (sessionBusy) return;
    setSessionBusy(true);
    try {
      setError(null);
      setQrImage(null);
      setPairingCode(null);
      setPairingPhone(null);
      setLoadingInfo(null);
      setActiveTab('broadcast');
      await postResetSession();
    } catch (err) {
      setError(err.response?.data?.error || 'Gagal mereset sesi.');
    } finally {
      setSessionBusy(false);
    }
  };

  const handleRequestPairingCode = async (phone) => {
    setError(null);
    const { data } = await postPairingCode(phone);
    setPairingCode(data.code);
    setPairingPhone(data.phone);
    return data;
  };

  const handleAdminLogout = () => {
    localStorage.removeItem(ADMIN_TOKEN_KEY);
    setAdminUser(null);
  };

  const handleRenameSubmit = async (e) => {
    e.preventDefault();
    if (!renameInput.trim()) return;
    setRenaming(true);
    try {
      const { data } = await postAdminRename(renameInput.trim());
      localStorage.setItem(ADMIN_TOKEN_KEY, data.token);
      setAdminUser(data.username);
      setShowRenameModal(false);
      toast.add({ type: 'success', description: `Nama admin diubah menjadi "${data.username}".` });
    } catch (err) {
      toast.add({
        type: 'error',
        description: err.response?.data?.error || 'Gagal mengganti nama admin.',
        priority: 'high',
      });
    } finally {
      setRenaming(false);
    }
  };

  if (checkingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FCF5EB]">
        <Loader2 size={28} className="animate-spin text-emerald-700" />
      </div>
    );
  }

  if (!adminUser) {
    return <LoginModal onSuccess={(user) => setAdminUser(user)} />;
  }

  const statusInfo = STATUS_BADGE[status] || STATUS_BADGE.idle;
  const StatusIcon = statusInfo.icon;
  const selectedCount = targetMode === 'contacts' ? contacts.length : selected.length;

  return (
    <div className={`flex min-h-screen flex-col text-slate-800 antialiased ${status !== 'ready' ? 'bg-[#FCF5EB]' : 'bg-slate-50'}`}>
      {/* Clean Single Header */}
      <header className="sticky top-0 z-30 border-b border-emerald-800/20 bg-emerald-700 text-white shadow-sm">
        <div className="flex w-full items-center justify-between gap-2 px-4 py-2.5 sm:gap-3 sm:px-6 sm:py-3 lg:px-8">
          {/* Brand */}
          <div className="flex min-w-0 items-center">
            <img
              src="/logo-stbhinneka.png"
              alt="Universitas Satya Terra Bhinneka"
              className="h-8 w-auto shrink-0 object-contain brightness-0 invert sm:h-9"
            />
          </div>

          {/* Status & Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <Badge
              variant={
                status === 'disconnected'
                  ? 'destructive'
                  : status === 'ready'
                  ? 'success'
                  : 'secondary'
              }
              className="px-3 py-1"
            >
              {statusInfo.spin ? (
                <Spinner />
              ) : (
                <StatusIcon size={12} aria-hidden="true" />
              )}
              <span className="hidden lg:inline">
                {me?.name ? `${me.name} · ` : ''}
                {statusInfo.label}
              </span>
              <span className="lg:hidden">{statusInfo.label}</span>
            </Badge>

            <button
              type="button"
              onClick={() => setShowApiKeyModal(true)}
              title="API Key Integrasi"
              className="inline-flex h-8 items-center gap-1 rounded-lg bg-white/15 px-2 text-xs font-medium text-white hover:bg-white/25 sm:h-9 sm:px-2.5"
            >
              <Key size={13} />
              <span className="hidden xl:inline">API Key</span>
            </button>

            {status !== 'ready' && (
              <button
                type="button"
                onClick={handleResetSession}
                disabled={sessionBusy}
                title="Reset Sesi WA"
                className="inline-flex h-8 items-center gap-1 rounded-lg bg-amber-500/90 px-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-50 sm:h-9 sm:px-2.5"
              >
                <RotateCcw size={13} />
                <span className="hidden sm:inline">Reset Sesi</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Body Wrapper (Sidebar kiri + Konten) */}
      <div className="flex w-full flex-1">
        {status === 'ready' && (
          <aside
            aria-label="Menu navigasi kiri"
            onWheel={handleSidebarWheel}
            className="hidden w-56 shrink-0 flex-col border-r border-slate-200 bg-white md:flex"
          >
            <div className="sticky top-[61px] flex h-[calc(100vh-61px)] flex-col justify-between overflow-y-auto p-3">
              <div className="flex flex-col gap-1.5">
                <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Menu Utama
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('broadcast')}
                  className={`flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold transition-colors ${
                    activeTab === 'broadcast'
                      ? 'bg-emerald-700 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Megaphone size={16} />
                  Pesan Massal
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('otp')}
                  className={`flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold transition-colors ${
                    activeTab === 'otp'
                      ? 'bg-emerald-700 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <KeyRound size={16} />
                  Kirim OTP
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('history')}
                  className={`flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold transition-colors ${
                    activeTab === 'history'
                      ? 'bg-emerald-700 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <History size={16} />
                  Riwayat
                </button>
              </div>

              {/* Profil Admin dengan Avatar (klik untuk Ganti Nama, Logout, dll) */}
              <div className="mt-4 border-t border-slate-100 pt-3">
                <DropdownMenu>
                  <DropdownMenuTrigger className="w-full">
                    <button
                      type="button"
                      className="flex w-full items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-left transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                    >
                      <Avatar size="sm">
                        <AvatarFallback>
                          {String(adminUser || 'AD').slice(0, 2)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold capitalize text-slate-900">
                          {adminUser}
                        </p>
                        <p className="text-[11px] text-slate-500">Administrator</p>
                      </div>
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" side="top" className="w-48">
                    <DropdownMenuGroup>
                      <DropdownMenuLabel>Profil Admin</DropdownMenuLabel>
                      <DropdownMenuItem
                        onClick={() => {
                          setRenameInput(adminUser || '');
                          setShowRenameModal(true);
                        }}
                      >
                        <Shield />
                        Profil
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => setShowApiKeyModal(true)}>
                        <Key />
                        API Key Integrasi
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={handleLogout}>
                        <RefreshCcw />
                        Ganti Nomor WA
                      </DropdownMenuItem>
                    </DropdownMenuGroup>
                    <DropdownMenuSeparator />
                    <DropdownMenuGroup>
                      <DropdownMenuItem variant="destructive" onClick={handleAdminLogout}>
                        <LogOut />
                        Logout
                      </DropdownMenuItem>
                    </DropdownMenuGroup>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
          </aside>
        )}

        {/* Main Content */}
        <main className="flex min-w-0 flex-1 flex-col px-4 py-4 pb-20 sm:px-6 sm:py-5 md:pb-6 lg:px-8">
        {error && (
          <Alert variant="destructive" className="mb-4 max-w-2xl">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Terjadi Kesalahan</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        {notice && (
          <Alert variant="success" className="mb-4 max-w-2xl">
            <CheckCircle2 className="h-4 w-4" />
            <AlertTitle>Berhasil</AlertTitle>
            <AlertDescription>{notice}</AlertDescription>
          </Alert>
        )}

        {status !== 'ready' ? (
          <QRPanel
            qrImage={qrImage}
            pairingCode={pairingCode}
            pairingPhone={pairingPhone}
            status={status}
            loading={loadingInfo}
            onRequestPairingCode={handleRequestPairingCode}
          />
        ) : activeTab === 'otp' ? (
          <OTPPanel me={me} />
        ) : activeTab === 'history' ? (
          <BroadcastHistory />
        ) : (
          <div className="flex flex-1 flex-col gap-4">
            {/* Target Mode ButtonGroup */}
            <ButtonGroup className="self-start">
              <Button
                variant={targetMode === 'groups' ? 'default' : 'outline'}
                onClick={() => setTargetMode('groups')}
              >
                <Users size={14} />
                Grup &amp; Komunitas
              </Button>
              <Button
                variant={targetMode === 'contacts' ? 'default' : 'outline'}
                onClick={() => setTargetMode('contacts')}
              >
                <UserCheck size={14} />
                Kontak CSV (Personal)
              </Button>
            </ButtonGroup>

            <div className="grid flex-1 grid-cols-1 gap-5 lg:grid-cols-12 lg:items-stretch">
              <div className="flex flex-col lg:col-span-4">
                {targetMode === 'groups' ? (
                  <GroupList
                    groups={groups}
                    loading={loadingGroups}
                    selected={selected}
                    onToggle={toggleGroup}
                    onToggleAll={toggleAll}
                    onRefresh={fetchGroups}
                  />
                ) : (
                  <ContactImport contacts={contacts} setContacts={setContacts} />
                )}
              </div>

              <div className="flex flex-col gap-5 lg:col-span-8">
                <MessageComposer
                  message={message}
                  setMessage={setMessage}
                  delaySeconds={delaySeconds}
                  setDelaySeconds={setDelaySeconds}
                  media={media}
                  setMedia={setMedia}
                  scheduledAt={scheduledAt}
                  setScheduledAt={setScheduledAt}
                  onSend={handleSend}
                  sending={sending}
                  selectedCount={selectedCount}
                  targetMode={targetMode}
                />
                <ProgressLog logs={logs} total={logTotal} />
              </div>
            </div>
          </div>
        )}
      </main>
      </div>

      <ApiKeyModal open={showApiKeyModal} onClose={() => setShowApiKeyModal(false)} />

      {showRenameModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 px-4">
          <form
            onSubmit={handleRenameSubmit}
            className="w-full max-w-sm space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xl"
          >
            <h2 className="text-sm font-bold text-slate-900">Profil Admin</h2>
            <input
              type="text"
              value={renameInput}
              onChange={(e) => setRenameInput(e.target.value)}
              placeholder="Masukkan nama admin baru"
              autoFocus
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-700 focus:bg-white focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowRenameModal(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={renaming}>
                {renaming ? 'Menyimpan...' : 'Simpan'}
              </Button>
            </div>
          </form>
        </div>
      )}

      <Toaster />

      {/* Mobile Bottom Navigation */}
      {status === 'ready' && (
        <nav
          aria-label="Navigasi mobile"
          className="fixed inset-x-0 bottom-0 z-30 flex h-14 items-center justify-around border-t border-slate-200 bg-white/95 px-2 shadow-lg backdrop-blur md:hidden"
        >
          <button
            type="button"
            onClick={() => setActiveTab('broadcast')}
            className={`flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl text-xs font-semibold transition-colors ${
              activeTab === 'broadcast'
                ? 'bg-emerald-700 text-white shadow-sm'
                : 'text-slate-600'
            }`}
          >
            <Megaphone size={15} />
            Massal
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('otp')}
            className={`flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl text-xs font-semibold transition-colors ${
              activeTab === 'otp'
                ? 'bg-emerald-700 text-white shadow-sm'
                : 'text-slate-600'
            }`}
          >
            <KeyRound size={15} />
            OTP
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl text-xs font-semibold transition-colors ${
              activeTab === 'history'
                ? 'bg-emerald-700 text-white shadow-sm'
                : 'text-slate-600'
            }`}
          >
            <History size={15} />
            Riwayat
          </button>
        </nav>
      )}
    </div>
  );
}
