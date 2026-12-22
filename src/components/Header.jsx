import { Menu, AlertTriangle, CheckCircle2, Sparkles, ShieldAlert } from 'lucide-react';
import { DAY_INFO } from '../data/sampleData.js';

const PAGE_TITLES = {
  dashboard: {
    title: 'Operations Dashboard',
    subtitle: `${DAY_INFO.label} • ${DAY_INFO.dateLabel}`,
  },
  timetable: {
    title: 'Master Timetable',
    subtitle: `${DAY_INFO.academicYear} • Live validated schedule`,
  },
  report: {
    title: 'Report Disruption',
    subtitle: 'Natural-language AI parsing with deterministic validation',
  },
  activity: {
    title: 'Disruption & Recovery Log',
    subtitle: 'Full audit trail of original vs. rescheduled classes',
  },
  notifications: {
    title: 'Student Notifications',
    subtitle: 'Ready-to-send notices for affected student batches',
  },
  resources: {
    title: 'Teachers & Rooms',
    subtitle: 'Live availability, qualifications, and lab status',
  },
};

export default function Header({
  activeTab,
  onOpenSidebar,
  onQuickReport,
  validationOk,
  conflictCount,
  parserMode,
}) {
  const page = PAGE_TITLES[activeTab] || PAGE_TITLES.dashboard;

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-md sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenSidebar}
          className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition hover:bg-slate-50 lg:hidden"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="min-w-0">
          <h1 className="truncate text-base font-bold tracking-tight text-slate-900 sm:text-lg">
            {page.title}
          </h1>
          <p className="hidden truncate text-xs text-slate-500 sm:block">
            {page.subtitle}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        {/* Parser Mode Badge */}
        <div
          className="hidden items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600 md:flex"
          title="Serverless Gemini API is used when GEMINI_API_KEY is configured; otherwise safe deterministic parser runs locally."
        >
          <Sparkles className="h-3.5 w-3.5 text-brand-600" />
          <span>{parserMode === 'gemini' ? 'Gemini AI Active' : 'Smart Parser Ready'}</span>
        </div>

        {/* Conflict Status */}
        <div
          className={`hidden items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold sm:flex ${
            validationOk
              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
              : 'border-rose-200 bg-rose-50 text-rose-700'
          }`}
        >
          {validationOk ? (
            <>
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Conflict-Free</span>
            </>
          ) : (
            <>
              <ShieldAlert className="h-3.5 w-3.5" />
              <span>{conflictCount} Clash{conflictCount > 1 ? 'es' : ''}</span>
            </>
          )}
        </div>

        {/* Primary CTA */}
        {activeTab !== 'report' && (
          <button type="button" onClick={onQuickReport} className="cr-btn-primary py-2 px-3.5 text-xs sm:text-sm">
            <AlertTriangle className="h-4 w-4" />
            <span className="hidden sm:inline">Report Disruption</span>
            <span className="sm:hidden">Report</span>
          </button>
        )}
      </div>
    </header>
  );
}
