import { useEffect, useState, useCallback, useRef } from 'react';
import { Loader2, Users, UserCheck } from 'lucide-react';
import {
  socket,
  ADMIN_TOKEN_KEY,
  getAdminMe,
  getAdminProfile,
  putAdminProfile,
  getContacts,
  getStatus,
  getSavedSessions,
  postSwitchSession,
  postNewSession,
  getGroups,
  getBroadcastHistory,
  postBroadcast,
  postBroadcastContacts,
  postSchedule,
  postPairingCode,
  postRestart,
} from './api';
import Header from './components/Header';
import MobileNav from './components/MobileNav';
import LoginModal from './components/LoginModal';
import ApiKeyModal from './components/ApiKeyModal';
import QRPanel from './components/QRPanel';
import GroupList from './components/GroupList';
import ContactImport from './components/ContactImport';
import MessageComposer from './components/MessageComposer';
import ProgressLog from './components/ProgressLog';
import OTPPanel from './components/OTPPanel';
import BroadcastHistory from './components/BroadcastHistory';
import AdminProfile from './components/AdminProfile';
import EditInfoModal from './components/EditInfoModal';
import SwitchWaNumber from './components/SwitchWaNumber';
import Sidebar from './components/Sidebar';
import { Toaster, toast } from './components/ui/toast';
import { Button } from './components/ui/button';
import { ButtonGroup } from './components/ui/button-group';

export default function App() {
  const [adminUser, setAdminUser] = useState(null);
  const [adminInfo, setAdminInfo] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('wa_admin_info') || 'null');
      if (saved && typeof saved === 'object') return saved;
    } catch {
      // ignore
    }
    return {
      role: localStorage.getItem('wa_admin_role') || 'Super Admin',
      email: 'admin@stbhinneka.ac.id',
      institution: 'Universitas Satya Terra Bhinneka',
      bio: 'Administrator Broadcast & OTP WhatsApp Kampus',
    };
  });
  const [showEditInfoModal, setShowEditInfoModal] = useState(false);
  const [adminAvatar, setAdminAvatar] = useState(
    () => localStorage.getItem('wa_admin_avatar') || '/admin-avatar.jpg'
  );
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [showApiKeyModal, setShowApiKeyModal] = useState(false);

  const [activeTab, setActiveTab] = useState('broadcast'); // broadcast | otp | history
  const [targetMode, setTargetMode] = useState('groups'); // groups | contacts

  const [status, setStatus] = useState('idle');
  const [me, setMe] = useState(null);
  const [qrImage, setQrImage] = useState(null);
  const [pairingCode, setPairingCode] = useState(null);
  const [pairingPhone, setPairingPhone] = useState(null);
  const [loadingInfo, setLoadingInfo] = useState(null);

  const [groups, setGroups] = useState([]);
  const [savedSessions, setSavedSessions] = useState([]);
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

  // Muat profil admin & kontak tersimpan dari database
  useEffect(() => {
    if (!adminUser) return;
    getAdminProfile()
      .then(({ data }) => {
        const p = data?.profile;
        if (!p) return;
        const nextInfo = {
          role: p.role || 'Super Admin',
          email: p.email || 'admin@stbhinneka.ac.id',
          institution: p.institution || 'Universitas Satya Terra Bhinneka',
          bio: p.bio || 'Administrator Broadcast & OTP WhatsApp Kampus',
        };
        setAdminInfo(nextInfo);
        localStorage.setItem('wa_admin_info', JSON.stringify(nextInfo));
        if (p.avatarUrl) {
          setAdminAvatar(p.avatarUrl);
          localStorage.setItem('wa_admin_avatar', p.avatarUrl);
        }
      })
      .catch(() => {});

    getContacts()
      .then(({ data }) => {
        if (Array.isArray(data?.contacts)) {
          setContacts(data.contacts);
        }
      })
      .catch(() => {});
  }, [adminUser]);

  const fetchGroups = useCallback(async () => {
    setLoadingGroups(true);
    try {
      const { data } = await getGroups();
      const nextGroups = Array.isArray(data.groups) ? data.groups : [];
      const validIds = new Set(nextGroups.map((g) => g.id));
      setGroups(nextGroups);
      setSelected((prev) => prev.filter((id) => validIds.has(id)));
    } catch (err) {
      toast.add({ type: 'error', description: err.response?.data?.error || 'Gagal memuat daftar grup.', priority: 'high' });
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

  const fetchSavedSessions = useCallback(async () => {
    try {
      const { data } = await getSavedSessions();
      setSavedSessions(Array.isArray(data.sessions) ? data.sessions : []);
    } catch {
      // abaikan
    }
  }, []);

  useEffect(() => {
    if (!adminUser) return;

    fetchBroadcastHistory();
    fetchSavedSessions();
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
        toast.add({ type: 'error', description: 'Tidak dapat terhubung ke backend.', priority: 'high' });
      });

    const onStatus = (payload) => {
      setStatus(payload.status);
      if (payload.me) setMe(payload.me);
      if (payload.loading !== undefined) {
        setLoadingInfo(payload.loading);
      }
      if (payload.status === 'qr') {
        setLoadingInfo(null);
      }
      if (payload.status === 'loading' || payload.status === 'authenticated') {
        setQrImage(null);
      }
      if (payload.status === 'ready') {
        setQrImage(null);
        setPairingCode(null);
        setPairingPhone(null);
        setLoadingInfo(null);
        fetchGroups();
        fetchSavedSessions();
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
          toast.add({ type: 'error', description: `WhatsApp terputus: ${payload.reason}`, priority: 'high' });
        }
      }
    };

    const onQr = (payload) => {
      setQrImage(payload.qrImage);
      setLoadingInfo(null);
    };

    const onPairingCode = (payload) => {
      setPairingCode(payload.code);
      setPairingPhone(payload.phone || null);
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
      toast.add({ type: 'success', title: 'Berhasil', description: 'Broadcast selesai diproses.' });
    };
    const onBroadcastError = (payload) => {
      setSending(false);
      toast.add({ type: 'error', title: 'Terjadi Kesalahan', description: payload.error, priority: 'high' });
    };

    const onGroupsUpdated = (payload) => {
      const nextGroups = Array.isArray(payload?.groups) ? payload.groups : [];
      const validIds = new Set(nextGroups.map((g) => g.id));
      setGroups(nextGroups);
      setSelected((prev) => prev.filter((id) => validIds.has(id)));
    };

    const onProfileUpdated = (payload) => {
      if (payload?.me) {
        setMe(payload.me);
      }
      fetchSavedSessions();
    };

    socket.on('wa:status', onStatus);
    socket.on('wa:qr', onQr);
    socket.on('wa:pairing-code', onPairingCode);
    socket.on('wa:groups-updated', onGroupsUpdated);
    socket.on('wa:profile-updated', onProfileUpdated);
    socket.on('wa:broadcast-progress', onProgress);
    socket.on('wa:broadcast-done', onDone);
    socket.on('wa:broadcast-error', onBroadcastError);

    return () => {
      socket.off('wa:status', onStatus);
      socket.off('wa:qr', onQr);
      socket.off('wa:pairing-code', onPairingCode);
      socket.off('wa:groups-updated', onGroupsUpdated);
      socket.off('wa:profile-updated', onProfileUpdated);
      socket.off('wa:broadcast-progress', onProgress);
      socket.off('wa:broadcast-done', onDone);
      socket.off('wa:broadcast-error', onBroadcastError);
    };
  }, [adminUser, fetchGroups, fetchBroadcastHistory, fetchSavedSessions]);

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
      toast.add({
        type: 'warning',
        description:
          targetMode === 'contacts'
            ? 'Tambahkan minimal 1 kontak tujuan terlebih dahulu.'
            : 'Pilih minimal 1 grup tujuan terlebih dahulu.',
      });
      return;
    }
    if (!message.trim() && !media) {
      toast.add({
        type: 'warning',
        description: 'Tulis pesan atau pilih lampiran media terlebih dahulu.',
      });
      document.getElementById('broadcast-message')?.focus();
      return;
    }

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
        toast.add({ type: 'success', title: 'Berhasil', description: `${msg} Cek di tab Riwayat.` });
      } catch (err) {
        const msg = err.response?.data?.error || 'Gagal menjadwalkan broadcast.';
        toast.add({ type: 'error', title: 'Terjadi Kesalahan', description: msg, priority: 'high' });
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
      toast.add({ type: 'error', description: err.response?.data?.error || 'Gagal memulai broadcast.', priority: 'high' });
    }
  };

  const handleReconnectPrevious = async () => {
    if (sessionBusy) return;
    setSessionBusy(true);
    try {
      setQrImage(null);
      setPairingCode(null);
      setPairingPhone(null);
      setLoadingInfo(null);
      await postRestart();
    } catch (err) {
      toast.add({ type: 'error', description: err.response?.data?.error || 'Gagal menyambung ulang nomor sebelumnya.', priority: 'high' });
    } finally {
      setSessionBusy(false);
    }
  };

  const handleSwitchSavedSession = async (clientId) => {
    if (sessionBusy) return;
    setSessionBusy(true);
    try {
      setQrImage(null);
      setPairingCode(null);
      setPairingPhone(null);
      setLoadingInfo(null);
      await postSwitchSession(clientId);
      toast.add({ type: 'info', description: 'Menyambungkan ke nomor tersimpan tanpa scan QR...' });
    } catch (err) {
      toast.add({ type: 'error', description: err.response?.data?.error || 'Gagal menyambungkan ke nomor tersimpan.', priority: 'high' });
    } finally {
      setSessionBusy(false);
    }
  };

  const handleSwitchWaStart = async () => {
    if (sessionBusy) return;
    setSessionBusy(true);
    try {
      setQrImage(null);
      setPairingCode(null);
      setPairingPhone(null);
      setLoadingInfo(null);
      await postNewSession();
      toast.add({ type: 'info', description: 'Menyiapkan tautan untuk nomor baru (nomor lama tetap tersimpan).' });
    } catch (err) {
      toast.add({ type: 'error', description: err.response?.data?.error || 'Gagal menyiapkan nomor baru.', priority: 'high' });
    } finally {
      setSessionBusy(false);
    }
  };

  const handleRequestPairingCode = async (phone) => {
    const { data } = await postPairingCode(phone);
    setPairingCode(data.code);
    setPairingPhone(data.phone);
    return data;
  };

  const handleSaveAdminInfo = async (nextInfo) => {
    localStorage.setItem('wa_admin_info', JSON.stringify(nextInfo));
    setAdminInfo(nextInfo);
    try {
      await putAdminProfile({
        institution: nextInfo.institution,
        bio: nextInfo.bio,
      });
    } catch {
      // tetap tersimpan lokal jika sementara gagal
    }
  };

  const handleAdminAvatarChange = async (nextAvatar) => {
    if (nextAvatar) {
      localStorage.setItem('wa_admin_avatar', nextAvatar);
      setAdminAvatar(nextAvatar);
    } else {
      localStorage.removeItem('wa_admin_avatar');
      setAdminAvatar('/admin-avatar.jpg');
    }
    try {
      await putAdminProfile({ avatarUrl: nextAvatar || null });
    } catch {
      // tetap tersimpan lokal jika sementara gagal
    }
  };

  const handleAdminLogout = () => {
    localStorage.removeItem(ADMIN_TOKEN_KEY);
    setAdminUser(null);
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

  const selectedCount = targetMode === 'contacts' ? contacts.length : selected.length;

  return (
    <div className={`flex min-h-screen flex-col text-slate-800 antialiased ${status !== 'ready' ? 'bg-[#FCF5EB]' : 'bg-slate-50'}`}>
      <Header />

      {/* Body Wrapper (Sidebar kiri + Konten) */}
      <div className="flex w-full flex-1">
        {status === 'ready' && (
          <Sidebar
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            adminUser={adminUser}
            adminAvatar={adminAvatar}
            me={me}
            onOpenProfile={() => setActiveTab('profile')}
            onOpenApiKey={() => setShowApiKeyModal(true)}
            onLogoutAdmin={handleAdminLogout}
            onWheelSwitch={handleSidebarWheel}
          />
        )}

        {/* Main Content */}
        <main className="flex min-w-0 flex-1 flex-col px-4 py-4 pb-20 sm:px-6 sm:py-5 md:pb-6 lg:px-8">

        {activeTab === 'switch-wa' ? (
          <SwitchWaNumber
            me={me}
            status={status}
            qrImage={qrImage}
            pairingCode={pairingCode}
            pairingPhone={pairingPhone}
            loadingInfo={loadingInfo}
            savedSessions={savedSessions}
            onSwitchSaved={handleSwitchSavedSession}
            onStartNew={handleSwitchWaStart}
            onRequestPairingCode={handleRequestPairingCode}
            onReconnectPrevious={handleReconnectPrevious}
            onBack={() => setActiveTab('broadcast')}
            switching={sessionBusy}
          />
        ) : status !== 'ready' ? (
          <QRPanel
            qrImage={qrImage}
            pairingCode={pairingCode}
            pairingPhone={pairingPhone}
            status={status}
            loading={loadingInfo}
            savedSessions={savedSessions}
            onSwitchSaved={handleSwitchSavedSession}
            onRequestPairingCode={handleRequestPairingCode}
            onReconnectPrevious={handleReconnectPrevious}
            onStartNewNumber={handleSwitchWaStart}
            sessionBusy={sessionBusy}
          />
        ) : activeTab === 'otp' ? (
          <OTPPanel me={me} />
        ) : activeTab === 'history' ? (
          <BroadcastHistory />
        ) : activeTab === 'profile' ? (
          <AdminProfile
            adminUser={adminUser}
            adminInfo={adminInfo}
            adminAvatar={adminAvatar}
            onAdminAvatarChange={handleAdminAvatarChange}
            onEditInfo={() => setShowEditInfoModal(true)}
            me={me}
            waStatus={status}
            onLogoutWa={() => setActiveTab('switch-wa')}
          />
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
      <EditInfoModal
        open={showEditInfoModal}
        onClose={() => setShowEditInfoModal(false)}
        adminInfo={adminInfo}
        onSave={handleSaveAdminInfo}
        me={me}
      />
      <Toaster />

      {status === 'ready' && <MobileNav activeTab={activeTab} setActiveTab={setActiveTab} />}
    </div>
  );
}
