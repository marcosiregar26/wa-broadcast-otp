import { Megaphone, KeyRound, History } from 'lucide-react';

const NAV_ITEMS = [
  { id: 'broadcast', label: 'Massal', icon: Megaphone },
  { id: 'otp', label: 'OTP', icon: KeyRound },
  { id: 'history', label: 'Riwayat', icon: History },
];

export default function MobileNav({ activeTab, setActiveTab }) {
  return (
    <nav
      aria-label="Navigasi mobile"
      className="fixed inset-x-0 bottom-0 z-30 flex h-14 items-center justify-around border-t border-slate-200 bg-white/95 px-2 shadow-lg backdrop-blur md:hidden"
    >
      {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          type="button"
          onClick={() => setActiveTab(id)}
          className={`flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl text-xs font-semibold transition-colors ${
            activeTab === id
              ? 'bg-emerald-700 text-white shadow-sm'
              : 'text-slate-600'
          }`}
        >
          <Icon size={15} />
          {label}
        </button>
      ))}
    </nav>
  );
}
