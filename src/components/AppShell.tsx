import React, { useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Bell,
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
    <div className="flex h-full flex-col justify-between bg-[#0E3E81] px-4 pb-6 pt-8 text-white">
      <div className="flex flex-col gap-9">
        {/* Brand lockup */}
        <div className="flex items-center gap-3 px-2">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-white p-1 shadow-sm">
            <img
              src="/logo.webp"
              alt="Logo GO Saudagar"
              className="h-full w-full object-contain"
            />
          </div>
          <div>
            <div className="text-[20px] font-semibold leading-6 tracking-tight">
              <span>GO </span>
              <span className="text-[#F4B400]">SAUDAGAR</span>
            </div>
            <p className="mt-0.5 text-[11px] font-medium leading-4 text-white/80">
              Manajemen Sistem
            </p>
          </div>
        </div>

        {/* Main navigation */}
        <nav aria-label="Menu Utama" className="flex flex-col gap-2">
          <p className="px-3 text-[12px] font-medium uppercase leading-4 tracking-wider text-white/65">
            MENU UTAMA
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
                  `relative flex h-[44px] items-center gap-2.5 rounded-[8px] px-3.5 text-[14px] font-medium leading-5 transition-colors ${
                    isActive
                      ? 'bg-[#28538F] text-white'
                      : 'bg-transparent text-[#CAD6E8] hover:bg-[#28538F]/50 hover:text-white'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute left-0 top-2.5 h-6 w-[3px] rounded-[1.5px] bg-[#F4B400]"
                      />
                    )}
                    <Icon className="h-5 w-5 shrink-0" />
                    <span>{item.label}</span>
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Sidebar utilities */}
      <div className="flex flex-col gap-4">
        <button
          type="button"
          onClick={() => {
            setSettingsOpen(true);
            setMobileMenuOpen(false);
          }}
          className="flex h-[32px] items-center gap-2.5 rounded-[6px] px-3 text-[13px] font-medium text-[#D7E3F4] hover:bg-[#28538F]/50 hover:text-white"
        >
          <Settings className="h-4 w-4 shrink-0" />
          <span>Pengaturan</span>
        </button>

        <div className="flex items-center gap-3 px-3 py-1">
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${
              health?.status === 'ok'
                ? 'bg-[#22C55E]'
                : health
                ? 'bg-[#F4B400]'
                : 'bg-white/40'
            }`}
          />
          <span className="text-[12px] font-medium leading-4 text-white/75">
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
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#28538F] text-[#F4B400]">
              <User className="h-5 w-5" />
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
            className="rounded-lg p-2 text-white/75 hover:bg-[#28538F] hover:text-white"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F7F9FC] text-[#0F172A]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block lg:w-[250px] lg:shrink-0 lg:sticky lg:top-0 lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#0F172A]/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-[260px] max-w-[80vw] h-full shadow-xl">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Tutup menu"
              className="absolute right-3 top-3 rounded-lg p-1.5 text-white/80 hover:bg-[#28538F]"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Global Topbar */}
        <header className="sticky top-0 z-30 flex h-[76px] items-center justify-between gap-4 border-b border-[#E2E8F0] bg-white px-4 md:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka menu navigasi"
              className="rounded-lg p-2 text-[#0F172A] hover:bg-[#F5F7FA] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-2 text-[13px] whitespace-nowrap min-w-0">
              <span className="font-semibold text-[#0E3E81] sm:font-normal sm:text-[#64748B]">
                GO <span className="text-[#9A6A00]">SAUDAGAR</span>
              </span>
              <span className="text-[#64748B]">/</span>
              <span className="truncate font-medium text-[#0F172A]">{currentTitle}</span>
            </div>
          </div>

          <form
            onSubmit={handleGlobalSearch}
            className="hidden md:flex h-[42px] w-[320px] items-center gap-2 rounded-[8px] border border-[#E2E8F0] bg-white px-3.5 focus-within:border-[#0E3E81]"
          >
            <Search className="h-4 w-4 shrink-0 text-[#64748B]" />
            <input
              type="search"
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              placeholder="Cari nama barang atau kategori..."
              className="w-full bg-transparent text-[13px] text-[#0F172A] placeholder:text-[#64748B] focus:outline-none"
            />
          </form>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Mobile Search Toggle */}
            <button
              type="button"
              onClick={() => setMobileSearchOpen((v) => !v)}
              aria-label="Cari barang"
              className="rounded-lg p-2 text-[#64748B] hover:bg-[#F5F7FA] hover:text-[#0F172A] md:hidden"
            >
              <Search className="h-5 w-5" />
            </button>

            {/* Notification Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label="Notifikasi prioritas"
                className="relative rounded-lg p-2 text-[#64748B] hover:bg-[#F5F7FA] hover:text-[#0F172A]"
              >
                <Bell className="h-5 w-5" />
                {highRiskAlerts.length > 0 && (
                  <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#B91C1C]" />
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 z-40 mt-2 w-80 rounded-[10px] border border-[#E2E8F0] bg-white p-3 shadow-xl">
                  <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2">
                    <span className="text-[13px] font-semibold text-[#0F172A]">
                      Notifikasi Risiko Tinggi
                    </span>
                    <span className="rounded-full bg-[#FEF0F0] px-2 py-0.5 text-[11px] font-semibold text-[#B91C1C]">
                      {highRiskAlerts.length}
                    </span>
                  </div>
                  <div className="mt-2 max-h-60 space-y-2 overflow-y-auto">
                    {highRiskAlerts.length === 0 ? (
                      <p className="py-3 text-center text-[12px] text-[#64748B]">
                        Tidak ada barang risiko tinggi yang menunggu.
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
                          className="flex w-full items-start gap-2.5 rounded-[8px] p-2 text-left hover:bg-[#F7F9FC]"
                        >
                          <ShieldAlert className="h-4 w-4 shrink-0 text-[#B91C1C] mt-0.5" />
                          <div className="min-w-0">
                            <p className="truncate text-[12px] font-medium text-[#0F172A]">
                              {item.nama_barang}
                            </p>
                            <p className="text-[11px] text-[#64748B]">
                              Skor risiko: {item.risk_score?.toFixed(2) ?? '-'} · Menunggu validasi
                            </p>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="hidden sm:block h-7 w-px bg-[#E2E8F0]" />

            <div className="hidden sm:flex flex-col items-end">
              <span className="text-[13px] font-medium leading-5 text-[#0F172A]">
                {user?.username || 'Administrator'}
              </span>
              <span className="text-[12px] leading-4 text-[#64748B]">
                Manajer Operasional
              </span>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="Keluar"
              className="inline-flex items-center gap-1.5 rounded-[8px] border border-[#E2E8F0] bg-white px-3 py-1.5 text-[12px] font-medium text-[#0F172A] hover:bg-[#F5F7FA] lg:hidden"
            >
              <LogOut className="h-3.5 w-3.5" />
              Keluar
            </button>
          </div>
        </header>

        {/* Page Content */}
        {mobileSearchOpen && (
          <div className="border-b border-[#E2E8F0] bg-white px-4 py-3 md:hidden">
            <form
              onSubmit={(e) => {
                handleGlobalSearch(e);
                setMobileSearchOpen(false);
              }}
              className="flex h-[40px] items-center gap-2 rounded-[8px] border border-[#E2E8F0] bg-[#F7F9FC] px-3 focus-within:border-[#0E3E81] focus-within:bg-white"
            >
              <Search className="h-4 w-4 shrink-0 text-[#64748B]" />
              <input
                type="search"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Cari nama barang atau kategori..."
                className="w-full bg-transparent text-[14px] text-[#0F172A] placeholder:text-[#64748B] focus:outline-none"
              />
            </form>
          </div>
        )}

        <main className="mx-auto w-full max-w-[1280px] flex-1 p-4 md:p-6">
          {children}
        </main>

        {/* Workspace Footer */}
        <footer className="mx-auto flex w-full max-w-[1280px] flex-col gap-1 border-t border-[#E2E8F0]/70 px-4 py-4 text-[12px] font-medium text-[#64748B] sm:flex-row sm:items-center sm:justify-between md:px-6">
          <span>GO SAUDAGAR · MANAJEMEN SISTEM</span>
          <span>Semua waktu dalam WIB (UTC+7)</span>
        </footer>
      </div>

      {/* Settings / System Info Modal */}
      {settingsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-[12px] border border-[#E2E8F0] bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <h3 className="text-[16px] font-semibold text-[#0F172A]">
                Pengaturan &amp; Status Sistem
              </h3>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="rounded-md p-1 text-[#64748B] hover:bg-[#F5F7FA]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-[13px]">
              <div className="flex justify-between">
                <span className="text-[#64748B]">Mode API</span>
                <span className="font-medium text-[#0F172A]">
                  {import.meta.env.VITE_MOCK_API === 'true'
                    ? 'Mock API (Development)'
                    : 'Live Backend (be-service)'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748B]">Backend URL</span>
                <span className="font-mono text-[12px] text-[#0F172A]">
                  {import.meta.env.VITE_API_URL ||
                    import.meta.env.VITE_API_BASE_URL ||
                    'http://localhost:3000'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748B]">Status Kesehatan</span>
                <span className="font-medium text-[#0F6B34]">
                  {health?.status?.toUpperCase() || 'OK'}
                </span>
              </div>
            </div>
            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="rounded-[8px] bg-[#0E3E81] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#0A2E61]"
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
