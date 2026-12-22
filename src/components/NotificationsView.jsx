import { useMemo, useState } from 'react';
import {
  Bell,
  Copy,
  Check,
  AlertTriangle,
  RefreshCw,
  XCircle,
  Trash2,
  ShieldCheck,
} from 'lucide-react';
import { STUDENT_CLASSES } from '../data/sampleData.js';
import { formatBulkNotices } from '../engine/noticeGenerator.js';

export default function NotificationsView({
  notices,
  onCopySuccess,
  onClearNotice,
  onClearAll,
  onReportNew,
}) {
  const [classFilter, setClassFilter] = useState('ALL');
  const [copiedId, setCopiedId] = useState(null);

  const filteredNotices = useMemo(() => {
    if (classFilter === 'ALL') return notices;
    return notices.filter((n) => n.classId === classFilter);
  }, [notices, classFilter]);

  const copyText = async (text, id, label) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedId(id);
    onCopySuccess?.(label);
    setTimeout(() => setCopiedId(null), 2000);
  };

  if (notices.length === 0) {
    return (
      <div className="cr-card p-10 text-center animate-fade-in">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-500">
          <Bell className="h-7 w-7" />
        </div>
        <h3 className="mt-4 text-lg font-bold text-slate-900">No Student Notices Yet</h3>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500">
          Once you apply a validated timetable change, a separate copy-ready notice card is
          generated automatically for each affected class.
        </p>
        <button type="button" onClick={onReportNew} className="cr-btn-primary mt-5">
          <AlertTriangle className="h-4 w-4" />
          Report a Disruption
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Toolbar */}
      <div className="cr-card flex flex-wrap items-center justify-between gap-3 p-4 sm:px-5">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Student Notices ({filteredNotices.length})
            </h2>
            <p className="text-xs text-slate-500">
              Synced with the latest validated timetable • One card per affected class
            </p>
          </div>
          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="cr-input w-auto py-1.5 pr-8 text-xs font-semibold"
            aria-label="Filter notices by class"
          >
            <option value="ALL">All Batches</option>
            {STUDENT_CLASSES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onClearAll}
            className="cr-btn-secondary py-2 text-xs text-rose-700 hover:border-rose-300 hover:bg-rose-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear All
          </button>
          <button
            type="button"
            onClick={() =>
              copyText(
                formatBulkNotices(filteredNotices),
                'BULK',
                `Copied ${filteredNotices.length} student notice(s) to clipboard.`
              )
            }
            className="cr-btn-primary py-2 text-xs"
          >
            {copiedId === 'BULK' ? (
              <>
                <Check className="h-4 w-4" />
                Copied All
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" />
                Copy All ({filteredNotices.length})
              </>
            )}
          </button>
        </div>
      </div>

      {/* Separate Notice Cards (one per affected class) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {[...filteredNotices].reverse().map((notice) => {
          const isUnsolved = notice.changeType === 'unresolvable';
          const isCopied = copiedId === notice.id;

          return (
            <article
              key={notice.id}
              className={`cr-card flex flex-col justify-between overflow-hidden ${
                isUnsolved ? 'border-rose-300' : 'border-emerald-200/90'
              }`}
            >
              <div>
                <div
                  className={`flex flex-wrap items-center justify-between gap-2 border-b px-5 py-3.5 ${
                    isUnsolved
                      ? 'border-rose-100 bg-rose-50/80'
                      : 'border-emerald-100 bg-emerald-50/60'
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-lg bg-navy-900 px-2.5 py-0.5 text-xs font-bold text-white">
                      {notice.classId}
                    </span>
                    <span className="text-xs font-bold text-slate-800">{notice.subjectId}</span>
                    <span className="text-xs text-slate-500">• {notice.timeLabel}</span>
                  </div>

                  {isUnsolved ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-[10px] font-bold text-rose-700">
                      <XCircle className="h-3 w-3" />
                      Unresolved Alert
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                      <RefreshCw className="h-3 w-3" />
                      Validated Update
                    </span>
                  )}
                </div>

                <div className="p-5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-slate-900">{notice.headline}</h3>
                  </div>

                  <div
                    className={`mt-3 rounded-xl border p-4 text-[13px] font-medium leading-relaxed whitespace-pre-line ${
                      isUnsolved
                        ? 'border-rose-200 bg-rose-50/60 text-rose-900'
                        : 'border-slate-200 bg-slate-50 text-slate-800'
                    }`}
                  >
                    {notice.shortMessage}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-white px-5 py-3">
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Final validated timetable • {notice.createdAt}
                </span>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onClearNotice?.(notice.id)}
                    className="cr-btn-secondary py-1.5 px-3 text-xs text-rose-700 hover:border-rose-300 hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Clear notice
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      copyText(
                        notice.shortMessage,
                        notice.id,
                        `Notice for ${notice.classId} ${notice.subjectId} copied.`
                      )
                    }
                    className={
                      isCopied
                        ? 'cr-btn-primary py-1.5 px-3 text-xs'
                        : 'cr-btn-secondary py-1.5 px-3 text-xs'
                    }
                  >
                    {isCopied ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy notice
                      </>
                    )}
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
