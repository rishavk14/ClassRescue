import {
  LayoutDashboard,
  CalendarDays,
  AlertTriangle,
  History,
  Bell,
  Users,
  ShieldCheck,
  X,
  RotateCcw,
} from 'lucide-react';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'timetable', label: 'Timetable', icon: CalendarDays },
  { id: 'report', label: 'Report Disruption', icon: AlertTriangle, highlight: true },
  { id: 'activity', label: 'Disruption Log', icon: History },
  { id: 'notifications', label: 'Student Notices', icon: Bell },
  { id: 'resources', label: 'Teachers & Rooms', icon: Users },
];

export default function Sidebar({
  activeTab,
  onSelectTab,
  isOpen,
  onClose,
  modifiedCount,
  unsolvedCount,
  noticeCount,
  validationOk,
  onResetDemo,
}) {
  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-[2px] lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[264px] shrink-0 flex-col bg-navy-900 text-slate-300 transition-transform duration-200 ease-out lg:static lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand */}
        <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
          <button
            type="button"
            onClick={() => {
              onSelectTab('dashboard');
              onClose();
            }}
            className="flex items-center gap-3 text-left"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 shadow-lg shadow-brand-900/40">
              <ShieldCheck className="h-5 w-5 text-white" />
            </div>
            <div>
              <div className="text-[15px] font-bold tracking-tight text-white">
                Class<span className="text-blue-400">Rescue</span>
              </div>
              <div className="text-[11px] font-medium text-slate-400">
                CS Dept • Scheduler
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          <div className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
            Workspace
          </div>

          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;

            let badge = null;
            if (item.id === 'timetable' && modifiedCount > 0) {
              badge = (
                <span className="ml-auto rounded-full bg-amber-500/20 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
                  {modifiedCount}
                </span>
              );
            } else if (item.id === 'report' && unsolvedCount > 0) {
              badge = (
                <span className="ml-auto rounded-full bg-rose-500/25 px-2 py-0.5 text-[11px] font-semibold text-rose-300">
                  {unsolvedCount}
                </span>
              );
            } else if (item.id === 'notifications' && noticeCount > 0) {
              badge = (
                <span className="ml-auto rounded-full bg-blue-500/25 px-2 py-0.5 text-[11px] font-semibold text-blue-300">
                  {noticeCount}
                </span>
              );
            }

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectTab(item.id);
                  onClose();
                }}
                className={`group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? 'bg-brand-600 text-white shadow-md shadow-brand-950/50'
                    : item.highlight
                      ? 'text-blue-200 hover:bg-white/10 hover:text-white'
                      : 'text-slate-300 hover:bg-white/5 hover:text-white'
                }`}
              >
                <Icon
                  className={`h-[18px] w-[18px] shrink-0 transition ${
                    isActive
                      ? 'text-white'
                      : item.highlight
                        ? 'text-blue-400 group-hover:text-blue-300'
                        : 'text-slate-400 group-hover:text-slate-200'
                  }`}
                />
                <span className="truncate">{item.label}</span>
                {badge}
              </button>
            );
          })}
        </nav>

        {/* Engine Status & Reset */}
        <div className="border-t border-white/10 p-3.5 space-y-3">
          <div className="rounded-xl border border-white/10 bg-navy-800/80 p-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                Validator Status
              </span>
              <span
                className={`h-2 w-2 rounded-full ${
                  validationOk ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-rose-400 shadow-[0_0_8px_#fb7185]'
                }`}
              />
            </div>
            <p className="mt-1 text-xs font-medium text-white">
              {validationOk ? 'Zero Timetable Clashes' : 'Conflicts Detected'}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400">
              Deterministic JS rule engine
            </p>
          </div>

          <button
            type="button"
            onClick={onResetDemo}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-300 transition hover:bg-white/10 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Demo Schedule
          </button>
        </div>
      </aside>
    </>
  );
}
