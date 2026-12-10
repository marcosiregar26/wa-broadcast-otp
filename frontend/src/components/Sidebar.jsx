import { useMemo, useRef, useState } from 'react';
import {
  LayoutGrid,
  Megaphone,
  KeyRound,
  History,
  Key,
  User,
  LogOut,
  ChevronUp,
  ChevronDown,
} from 'lucide-react';
import { Avatar, AvatarImage, AvatarFallback } from './ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './ui/dropdown-menu';

export default function Sidebar({
  activeTab,
  setActiveTab,
  adminUser,
  adminAvatar = '/admin-avatar.jpg',
  me,
  onOpenProfile,
  onOpenApiKey,
  onLogoutAdmin,
  onWheelSwitch,
}) {
  const [isHovered, setIsHovered] = useState(false);
  const [groupOpen, setGroupOpen] = useState(true);
  const hoverTimeout = useRef(null);

  const isExpanded = isHovered;
  const collapsed = !isExpanded;

  const handleMouseEnter = () => {
    clearTimeout(hoverTimeout.current);
    hoverTimeout.current = setTimeout(() => {
      setIsHovered(true);
    }, 150);
  };

  const handleMouseLeave = () => {
    clearTimeout(hoverTimeout.current);
    setIsHovered(false);
  };

  const subItems = useMemo(
    () => [
      {
        id: 'groups',
        label: 'Pesan Massal',
        icon: Megaphone,
        active: activeTab === 'broadcast',
        onClick: () => setActiveTab('broadcast'),
      },
      {
        id: 'otp',
        label: 'Kirim OTP',
        icon: KeyRound,
        active: activeTab === 'otp',
        onClick: () => setActiveTab('otp'),
      },
      {
        id: 'history',
        label: 'Riwayat',
        icon: History,
        active: activeTab === 'history',
        onClick: () => setActiveTab('history'),
      },
    ],
    [activeTab, setActiveTab]
  );

  const isMainGroupActive = ['broadcast', 'otp', 'history'].includes(activeTab);

  return (
    <aside
      aria-label="Menu navigasi kiri"
      onWheel={onWheelSwitch}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className={`relative hidden shrink-0 py-3 pl-3 transition-all duration-300 ease-out md:flex ${
        isExpanded ? 'w-64' : 'w-[84px]'
      }`}
    >
      <div className="sticky top-[72px] flex h-[calc(100vh-88px)] w-full flex-col justify-between rounded-3xl border border-slate-200/90 bg-white p-3 shadow-sm">
        {/* Top Section */}
        <div className="flex min-h-0 flex-1 flex-col gap-3">
          {/* MAIN Section */}
          <div className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto pr-0.5">
            <p
              className={`px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 ${
                collapsed ? 'text-center' : ''
              }`}
            >
              Main
            </p>

            {/* Expandable Dashboard / Broadcast Group */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  if (isExpanded) {
                    setGroupOpen((v) => !v);
                  }
                }}
                title={collapsed ? 'Dashboard' : undefined}
                className={`flex w-full items-center rounded-xl px-2.5 py-2.5 text-xs font-semibold transition-colors ${
                  collapsed ? 'justify-center' : 'justify-between'
                } ${
                  isMainGroupActive
                    ? 'bg-slate-100 text-slate-900'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <LayoutGrid size={16} className={isMainGroupActive ? 'text-emerald-700' : ''} />
                  {isExpanded && <span className="whitespace-nowrap">Dashboard</span>}
                </span>
                {isExpanded &&
                  (groupOpen ? (
                    <ChevronUp size={14} className="text-slate-400" />
                  ) : (
                    <ChevronDown size={14} className="text-slate-400" />
                  ))}
              </button>

              {/* Tree-connected Sub-items (Expanded Mode) */}
              {isExpanded && groupOpen && subItems.length > 0 && (
                <div className="relative ml-4 mt-1 space-y-0.5 border-l border-slate-200 pl-3">
                  {subItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={item.onClick}
                      className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium whitespace-nowrap transition-colors ${
                        item.active
                          ? 'bg-slate-100 font-semibold text-slate-900'
                          : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'
                      }`}
                    >
                      <span>{item.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Bottom Admin Profile + Dropdown */}
        <div className="mt-2 border-t border-slate-100 pt-2.5">
          <DropdownMenu className="w-full">
            <DropdownMenuTrigger className="w-full">
              <button
                type="button"
                title={collapsed ? me?.name || adminUser || 'Admin' : undefined}
                aria-label="Profil Admin"
                className={`flex w-full items-center rounded-2xl border border-slate-200/80 bg-slate-50/70 p-2 text-left transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                  collapsed ? 'justify-center' : 'gap-2.5'
                }`}
              >
                <Avatar size={collapsed ? 'default' : 'sm'}>
                  <AvatarImage src={adminAvatar} alt={me?.name || adminUser || 'Admin'} />
                  <AvatarFallback>{String(adminUser || 'AD').slice(0, 2)}</AvatarFallback>
                </Avatar>
                {isExpanded && (
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-bold text-slate-900">
                      {me?.name || adminUser}
                    </p>
                    <p className="truncate text-[11px] tabular-nums text-slate-500">
                      {me?.number ? `+${me.number}` : 'Administrator'}
                    </p>
                  </div>
                )}
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" side="top" className="w-48">
              <DropdownMenuGroup>
                <DropdownMenuLabel>Profil</DropdownMenuLabel>
                <DropdownMenuItem onClick={onOpenProfile || (() => setActiveTab('profile'))}>
                  <User />
                  Profil
                </DropdownMenuItem>
                <DropdownMenuItem onClick={onOpenApiKey}>
                  <Key />
                  API Key Integrasi
                </DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuItem variant="destructive" onClick={onLogoutAdmin}>
                  <LogOut />
                  Logout
                </DropdownMenuItem>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </aside>
  );
}
