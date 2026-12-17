import React, { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  LayoutDashboard,
  FileSearch,
  Sparkles,
  Binary,
  SlidersHorizontal,
  CheckCircle2,
  Database,
  Settings as SettingsIcon,
  Menu,
  X,
  Cpu,
  MessageSquare,
} from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import { ChatDrawer } from '../chat/ChatDrawer';

const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/explorer', label: 'Document Explorer', icon: FileSearch },
  { to: '/extraction', label: 'Metadata Extraction', icon: Sparkles },
  { to: '/tokenization', label: 'Tokenization Lab', icon: Binary },
  { to: '/preprocessing', label: 'Preprocessing', icon: SlidersHorizontal },
  { to: '/evaluation', label: 'Evaluation', icon: CheckCircle2 },
  { to: '/dataset', label: 'Dataset Manager', icon: Database },
  { to: '/settings', label: 'Settings', icon: SettingsIcon },
];

export const AppShell: React.FC = () => {
  const {
    records,
    loadingDataset,
    tokenizerMeta,
    isTokenizing,
    tokenizationProgress,
    providerConfig,
  } = useAppContext();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#0E1014] border-r border-[#22252C]">
      <div className="flex items-center gap-3 px-5 py-5 border-b border-[#22252C]">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/15 border border-indigo-500/30 text-indigo-400">
          <Cpu className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <div className="text-sm font-semibold tracking-tight text-[#F3F4F6]">METAINTEL</div>
          <div className="text-[11px] text-[#6B7280] truncate">Research Workbench</div>
        </div>
      </div>

      <nav className="flex-1 space-y-1 px-3 py-4 overflow-y-auto">
        {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-md px-3 py-2 text-[13px] font-medium transition-colors ${
                isActive
                  ? 'bg-[#1A1D24] text-[#F3F4F6] border border-[#2B2F3A]'
                  : 'text-[#9CA3AF] hover:bg-[#15181E] hover:text-[#E5E7EB] border border-transparent'
              }`
            }
          >
            <Icon className="h-4 w-4 shrink-0 text-[#9CA3AF]" />
            <span className="truncate">{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-[#22252C] p-4 space-y-2 text-[11px] text-[#6B7280]">
        <div className="font-medium text-[#9CA3AF]">Corpus: Synthetic v4</div>
        <div>Understand documents. Extract intelligence. Measure every token.</div>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#0B0C0E] text-[#F3F4F6]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-60 shrink-0">{sidebarContent}</aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-64 max-w-[80vw] h-full">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 rounded-md p-1 text-[#9CA3AF] hover:text-white"
              aria-label="Close navigation"
            >
              <X className="h-4 w-4" />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col min-w-0 overflow-hidden">
        {/* Top Status Bar */}
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-[#22252C] bg-[#0E1014]/80 px-4 lg:px-6 backdrop-blur-sm">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden rounded-md p-1.5 text-[#9CA3AF] hover:bg-[#1A1D24] hover:text-white"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-xs font-medium text-[#9CA3AF] hidden sm:inline">
              Intelligent Document Metadata Extraction &amp; Tokenization Analysis
            </span>
          </div>

          <div className="flex items-center gap-2.5 text-xs">
            {/* Dataset Status Pill */}
            <div className="flex items-center gap-1.5 rounded-full border border-[#22252C] bg-[#14161B] px-2.5 py-1">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  loadingDataset ? 'bg-amber-400 animate-pulse' : 'bg-emerald-400'
                }`}
              />
              <span className="text-[#9CA3AF]">
                {loadingDataset ? 'Loading dataset…' : `${records.length.toLocaleString()} docs (Synthetic)`}
              </span>
            </div>

            {/* Tokenization Status Pill */}
            <div className="hidden md:flex items-center gap-1.5 rounded-full border border-[#22252C] bg-[#14161B] px-2.5 py-1">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isTokenizing
                    ? 'bg-indigo-400 animate-pulse'
                    : tokenizerMeta.status === 'Completed'
                    ? 'bg-emerald-400'
                    : tokenizerMeta.status === 'Partial'
                    ? 'bg-amber-400'
                    : 'bg-[#6B7280]'
                }`}
              />
              <span className="text-[#9CA3AF]">
                {isTokenizing && tokenizationProgress
                  ? `Tokenizing ${tokenizationProgress.completed}/${tokenizationProgress.total}`
                  : `Tokens: ${tokenizerMeta.status} (${tokenizerMeta.measuredCount}/${tokenizerMeta.totalCount})`}
              </span>
            </div>

            {/* Provider Status Pill */}
            <div className="hidden sm:flex items-center gap-1.5 rounded-full border border-[#22252C] bg-[#14161B] px-2.5 py-1">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  providerConfig.enabled && providerConfig.providerId !== 'demo-heuristic'
                    ? 'bg-indigo-400'
                    : 'bg-amber-400'
                }`}
              />
              <span className="text-[#9CA3AF]">
                {providerConfig.enabled && providerConfig.providerId !== 'demo-heuristic'
                  ? providerConfig.modelName
                  : 'Demo Mode (No API)'}
              </span>
            </div>

            {/* Ask AI Drawer Trigger */}
            <button
              onClick={() => setChatOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/40 bg-indigo-500/15 px-3 py-1 text-xs font-medium text-indigo-300 hover:bg-indigo-500/25 transition-colors"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              <span>Ask AI</span>
            </button>
          </div>
        </header>

        {/* Scrollable Page Outlet */}
        <main className="flex-1 overflow-y-auto p-4 lg:p-6">
          <div className="mx-auto max-w-7xl">
            <Outlet />
          </div>
        </main>
      </div>

      <ChatDrawer open={chatOpen} onClose={() => setChatOpen(false)} />
    </div>
  );
};
