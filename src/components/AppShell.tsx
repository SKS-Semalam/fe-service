import React, { useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Bell,
  ClipboardList,
  FileSpreadsheet,
  LayoutGrid,
  LogOut,
  Menu,
  Package,
  Search,
  Settings,
  ShieldAlert,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { fetchHealth, fetchItems } from '@/services/api';

const NAV_ITEMS = [
  { to: '/', label: 'Ringkasan', icon: LayoutGrid, exact: true },
  { to: '/barang', label: 'Data Barang', icon: Package, exact: false },
  { to: '/orders', label: 'Order', icon: ClipboardList, exact: true },
  { to: '/ekspor', label: 'Laporan & Ekspor', icon: FileSpreadsheet, exact: true },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const { data: health } = useQuery({
    queryKey: ['health'],
    queryFn: fetchHealth,
    refetchInterval: 60000,
    retry: 1,
  });

  const { data: alertData } = useQuery({
    queryKey: ['items', 'topbar-alerts'],
    queryFn: () => fetchItems({ risk: 'high', status: 'pending', limit: 5, page: 1 }),
    refetchInterval: 30000,
  });

  const highRiskAlerts = alertData?.data ?? [];

  const currentTitle = location.pathname.startsWith('/ekspor')
    ? 'Laporan & Ekspor'
    : location.pathname.startsWith('/orders')
    ? 'Daftar Order'
    : location.pathname.startsWith('/barang')
    ? 'Data Barang'
    : 'Ringkasan';

  const handleGlobalSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = globalSearch.trim();
    if (!trimmed) {
      navigate('/barang');
      return;
    }
    navigate(`/barang/masuk?q=${encodeURIComponent(trimmed)}`);
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#0E3E81] px-4 py-6 text-white">
      <div className="flex flex-col">
        {/* Brand lockup */}
        <div className="flex items-center gap-3 px-2">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-white p-1">
            <img
              src="/logo.webp"
              alt="Logo GO Saudagar"
              className="h-full w-full object-contain"
            />
          </div>
          <div>
            <div className="text-[18px] font-semibold leading-none tracking-[-0.01em]">
              <span>GO </span>
              <span className="text-[#F4B400]">SAUDAGAR</span>
            </div>
            <p className="mt-1 text-[12px] font-normal leading-4 text-white/75">
              Manajemen sistem
            </p>
          </div>
        </div>

        {/* Main navigation */}
        <nav aria-label="Menu Utama" className="mt-8 flex flex-col gap-1">
          <p className="mb-2 px-3 text-[12px] font-normal leading-4 text-white/60">
            Menu utama
          </p>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.exact}
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  `relative flex h-9 items-center gap-2.5 rounded-[8px] px-3 text-[14px] font-medium leading-5 transition-colors duration-150 ease-unslop focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
                    isActive
                      ? 'bg-[#28538F] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]'
                      : 'bg-transparent text-[#CAD6E8] hover:bg-[#28538F]/50 hover:text-white'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute left-0 top-2 h-5 w-[2px] rounded-r bg-[#F4B400]"
                      />
                    )}
                    <Icon className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                    <span>{item.label}</span>
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Sidebar utilities */}
      <div className="flex flex-col gap-3">
        <button
          type="button"
          onClick={() => {
            setSettingsOpen(true);
            setMobileMenuOpen(false);
          }}
          className="flex h-9 items-center gap-2.5 rounded-[8px] px-3 text-[13px] font-medium text-[#D7E3F4] transition-colors duration-150 ease-unslop hover:bg-[#28538F]/50 hover:text-white"
        >
          <Settings className="h-4 w-4 shrink-0" strokeWidth={1.5} />
          <span>Pengaturan</span>
        </button>

        <div className="flex items-center gap-2.5 px-3 py-1">
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${
              health?.status === 'ok'
                ? 'bg-[#22C55E]'
                : health
                ? 'bg-[#F4B400]'
                : 'bg-white/40'
            }`}
          />
          <span className="text-[12px] font-normal leading-4 text-white/75">
            {health?.status === 'ok'
              ? 'Semua sistem normal'
              : health
              ? 'Layanan sebagian terganggu'
              : 'Memeriksa status sistem…'}
          </span>
        </div>

        <div className="h-px w-full bg-white/15" />

        <div className="flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#28538F] text-[#F4B400]">
              <User className="h-4 w-4" strokeWidth={1.5} />
            </div>
            <div className="min-w-0">
              <p className="truncate text-[13px] font-medium leading-5 text-white">
                {user?.username || 'Administrator'}
              </p>
              <p className="truncate text-[12px] leading-4 text-white/70">
                Akses penuh
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Keluar"
            aria-label="Keluar"
            className="rounded-[8px] p-2 text-white/75 transition-colors duration-150 ease-unslop hover:bg-[#28538F] hover:text-white"
          >
            <LogOut className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F5F7FA] text-[#111827]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block lg:w-[256px] lg:shrink-0 lg:sticky lg:top-0 lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#111827]/45"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-[264px] max-w-[80vw] h-full shadow-[0_8px_24px_rgba(0,0,0,0.12)]">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Tutup menu"
              className="absolute right-3 top-3 rounded-[8px] p-1.5 text-white/80 hover:bg-[#28538F]"
            >
              <X className="h-4 w-4" strokeWidth={1.5} />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Global Topbar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[#111827]/[0.08] bg-white px-4 md:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka menu navigasi"
              className="rounded-[8px] p-2 text-[#111827] hover:bg-[#ECEFF4] lg:hidden"
            >
              <Menu className="h-4 w-4" strokeWidth={1.5} />
            </button>

            <div className="flex items-center gap-2 text-[13px] whitespace-nowrap min-w-0">
              <span className="font-semibold text-[#0E3E81] sm:font-normal sm:text-[#6B7487]">
                GO <span className="text-[#9A6A00]">SAUDAGAR</span>
              </span>
              <span className="text-[#6B7487]">/</span>
              <span className="truncate font-medium text-[#111827]">{currentTitle}</span>
            </div>
          </div>

          <form
            onSubmit={handleGlobalSearch}
            className="hidden md:flex h-9 w-[320px] items-center gap-2 rounded-[8px] border border-[#111827]/[0.10] bg-[#F5F7FA] px-3 transition-colors duration-150 ease-unslop focus-within:border-[#0E3E81] focus-within:bg-white"
          >
            <Search className="h-4 w-4 shrink-0 text-[#6B7487]" strokeWidth={1.5} />
            <input
              type="search"
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              placeholder="Cari barang atau kategori"
              className="w-full bg-transparent text-[13px] text-[#111827] placeholder:text-[#6B7487] focus:outline-none"
            />
          </form>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Mobile Search Toggle */}
            <button
              type="button"
              onClick={() => setMobileSearchOpen((v) => !v)}
              aria-label="Cari barang"
              className="rounded-[8px] p-2 text-[#6B7487] transition-colors duration-150 ease-unslop hover:bg-[#ECEFF4] hover:text-[#111827] md:hidden"
            >
              <Search className="h-4 w-4" strokeWidth={1.5} />
            </button>

            {/* Notification Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label="Notifikasi prioritas"
                className="relative rounded-[8px] p-2 text-[#6B7487] transition-colors duration-150 ease-unslop hover:bg-[#ECEFF4] hover:text-[#111827]"
              >
                <Bell className="h-4 w-4" strokeWidth={1.5} />
                {highRiskAlerts.length > 0 && (
                  <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#DC2626]" />
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 z-40 mt-2 w-80 rounded-[12px] border border-[#111827]/[0.08] bg-white p-3 shadow-[0_8px_24px_rgba(0,0,0,0.06)]">
                  <div className="flex items-center justify-between border-b border-[#111827]/[0.08] pb-2">
                    <span className="text-[13px] font-medium text-[#111827]">
                      Notifikasi Risiko Tinggi
                    </span>
                    <span className="rounded-[6px] bg-[#FEF0F0] px-2 py-0.5 font-mono text-[12px] font-medium tabular-nums text-[#DC2626]">
                      {highRiskAlerts.length}
                    </span>
                  </div>
                  <div className="mt-2 max-h-60 space-y-1 overflow-y-auto">
                    {highRiskAlerts.length === 0 ? (
                      <p className="py-3 text-center text-[12px] text-[#6B7487]">
                        Tidak ada barang risiko tinggi yang menunggu
                      </p>
                    ) : (
                      highRiskAlerts.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setNotifOpen(false);
                            navigate('/barang/validasi');
                          }}
                          className="flex w-full items-start gap-2.5 rounded-[8px] p-2 text-left transition-colors duration-150 ease-unslop hover:bg-[#F5F7FA]"
                        >
                          <ShieldAlert className="h-4 w-4 shrink-0 text-[#DC2626] mt-0.5" strokeWidth={1.5} />
                          <div className="min-w-0">
                            <p className="truncate text-[13px] font-medium text-[#111827]">
                              {item.nama_barang}
                            </p>
                            <p className="font-mono text-[12px] tabular-nums text-[#6B7487]">
                              Skor {item.risk_score?.toFixed(2) ?? '-'} · Menunggu validasi
                            </p>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="hidden sm:block h-6 w-px bg-[#111827]/[0.08]" />

            <div className="hidden sm:flex flex-col items-end">
              <span className="text-[13px] font-medium leading-5 text-[#111827]">
                {user?.username || 'Administrator'}
              </span>
              <span className="text-[12px] leading-4 text-[#6B7487]">
                Manajer Operasional
              </span>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="Keluar"
              className="inline-flex items-center gap-1.5 rounded-[8px] border border-[#111827]/[0.10] bg-white px-3 py-1.5 text-[12px] font-medium text-[#111827] transition-colors duration-150 ease-unslop hover:bg-[#ECEFF4] lg:hidden"
            >
              <LogOut className="h-3.5 w-3.5" strokeWidth={1.5} />
              Keluar
            </button>
          </div>
        </header>

        {/* Page Content */}
        {mobileSearchOpen && (
          <div className="border-b border-[#111827]/[0.08] bg-white px-4 py-3 md:hidden">
            <form
              onSubmit={(e) => {
                handleGlobalSearch(e);
                setMobileSearchOpen(false);
              }}
              className="flex h-10 items-center gap-2 rounded-[8px] border border-[#111827]/[0.10] bg-[#F5F7FA] px-3 focus-within:border-[#0E3E81] focus-within:bg-white"
            >
              <Search className="h-4 w-4 shrink-0 text-[#6B7487]" strokeWidth={1.5} />
              <input
                type="search"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Cari barang atau kategori"
                className="w-full bg-transparent text-[14px] text-[#111827] placeholder:text-[#6B7487] focus:outline-none"
              />
            </form>
          </div>
        )}

        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 md:p-8">
          {children}
        </main>

        {/* Workspace Footer */}
        <footer className="mx-auto flex w-full max-w-[1440px] flex-col gap-1 border-t border-[#111827]/[0.08] px-4 py-4 text-[12px] text-[#6B7487] sm:flex-row sm:items-center sm:justify-between md:px-8">
          <span>GO SAUDAGAR · Manajemen sistem</span>
          <span className="font-mono">Semua waktu dalam WIB (UTC+7)</span>
        </footer>
      </div>

      {/* Settings / System Info Modal */}
      {settingsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#111827]/45 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-[14px] border border-[#111827]/[0.08] bg-white p-6 shadow-[0_8px_24px_rgba(0,0,0,0.08)]">
            <div className="flex items-center justify-between border-b border-[#111827]/[0.08] pb-3">
              <h3 className="text-[16px] font-medium text-[#111827]">
                Pengaturan &amp; Status Sistem
              </h3>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="rounded-[6px] p-1 text-[#6B7487] hover:bg-[#ECEFF4]"
              >
                <X className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-[13px]">
              <div className="flex justify-between">
                <span className="text-[#6B7487]">Mode API</span>
                <span className="font-medium text-[#111827]">
                  {import.meta.env.VITE_MOCK_API === 'true'
                    ? 'Mock API (Development)'
                    : 'Live Backend (be-service)'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6B7487]">Backend URL</span>
                <span className="font-mono text-[12px] text-[#111827]">
                  {import.meta.env.VITE_API_URL ||
                    import.meta.env.VITE_API_BASE_URL ||
                    'http://localhost:3000'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6B7487]">Status Kesehatan</span>
                <span className="font-mono text-[12px] font-medium text-[#0F6B34]">
                  {health?.status?.toUpperCase() || 'OK'}
                </span>
              </div>
            </div>
            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="h-9 rounded-[8px] bg-[#0E3E81] px-4 text-[13px] font-medium text-white transition-colors duration-150 ease-unslop hover:bg-[#0A2E61] active:scale-[0.98]"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
