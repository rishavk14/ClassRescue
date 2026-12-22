import {
  History,
  Undo2,
  ArrowRight,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Bell,
  CalendarDays,
  AlertTriangle,
} from 'lucide-react';

export default function ActivityLogView({
  disruptions,
  onUndoLast,
  onOpenNotices,
  onOpenTimetable,
  onReportNew,
}) {
  if (disruptions.length === 0) {
    return (
      <div className="cr-card p-10 text-center animate-fade-in">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
          <History className="h-7 w-7" />
        </div>
        <h3 className="mt-4 text-lg font-bold text-slate-900">No Disruption History Yet</h3>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500">
          Every disruption report you apply—including chained second disruptions, preserved
          changes, and unresolvable alerts—will be logged here with full reasoning.
        </p>
        <button type="button" onClick={onReportNew} className="cr-btn-primary mt-5">
          <AlertTriangle className="h-4 w-4" />
          Report First Disruption
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Header Controls */}
      <div className="cr-card flex flex-wrap items-center justify-between gap-3 p-4 sm:px-5">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Recovery Timeline ({disruptions.length} Disruption
            {disruptions.length === 1 ? '' : 's'})
          </h2>
          <p className="text-xs text-slate-500">
            Each event operated on the live updated timetable from previous steps
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={onOpenTimetable} className="cr-btn-secondary py-2 text-xs">
            <CalendarDays className="h-3.5 w-3.5" />
            View Timetable
          </button>
          <button type="button" onClick={onOpenNotices} className="cr-btn-secondary py-2 text-xs">
            <Bell className="h-3.5 w-3.5" />
            View Notices
          </button>
          <button type="button" onClick={onUndoLast} className="cr-btn-danger py-2 text-xs">
            <Undo2 className="h-3.5 w-3.5" />
            Undo Last Disruption
          </button>
        </div>
      </div>

      {/* Disruption Cards (newest first) */}
      <div className="space-y-4">
        {[...disruptions].reverse().map((d, revIdx) => {
          const stepNumber = disruptions.length - revIdx;
          return (
            <article key={d.id} className="cr-card overflow-hidden">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-navy-900 px-2.5 py-0.5 text-[11px] font-bold text-white">
                      Step #{stepNumber}
                    </span>
                    <span className="text-sm font-bold text-slate-900">
                      {d.parsed.resourceName} ({d.parsed.start} – {d.parsed.end})
                    </span>
                    <span className="rounded-md bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-500 ring-1 ring-slate-200">
                      {d.parserSource === 'gemini' ? 'Gemini AI' : 'Smart Parser'}
                    </span>
                  </div>
                  <p className="mt-1 text-xs italic text-slate-600">“{d.message}”</p>
                </div>

                <div className="flex flex-col items-end gap-1">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                      d.unsolvedCount > 0
                        ? 'bg-rose-100 text-rose-700'
                        : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {d.unsolvedCount > 0 ? (
                      <>
                        <XCircle className="h-3.5 w-3.5" />
                        {d.resolvedCount} rescued, {d.unsolvedCount} unresolvable
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {d.resolvedCount} class{d.resolvedCount === 1 ? '' : 'es'} rescued
                      </>
                    )}
                  </span>
                  <span className="text-[11px] text-slate-400">Applied at {d.timestamp}</span>
                </div>
              </div>

              <div className="space-y-3 p-5">
                {d.preservedChanges?.length > 0 && (
                  <div className="rounded-xl border border-brand-100 bg-brand-50/60 px-3.5 py-2.5 text-xs text-brand-900">
                    <strong>Preserved earlier valid changes:</strong>{' '}
                    {d.preservedChanges
                      .map((p) => `${p.classId} ${p.subjectId} (${p.teacherName})`)
                      .join(', ')}
                  </div>
                )}

                {d.changes.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No classes were scheduled for {d.parsed.resourceName} during this window;
                    constraint saved for future scheduling.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {d.changes.map((chg) => (
                      <div
                        key={`${d.id}-${chg.entryId}`}
                        className={`rounded-xl border p-3.5 ${
                          chg.changeType === 'unresolvable'
                            ? 'border-rose-200 bg-rose-50/60'
                            : 'border-slate-200/80 bg-white'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="flex flex-wrap items-center gap-2 font-semibold text-slate-900">
                            <span className="rounded bg-slate-100 px-2 py-0.5 font-bold">
                              {chg.original.classId}
                            </span>
                            <span>{chg.original.subjectId}</span>
                            <span className="text-slate-500">
                              ({chg.original.start} – {chg.original.end})
                            </span>
                            {chg.isRepair && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                                <RefreshCw className="h-2.5 w-2.5" />
                                Repaired
                              </span>
                            )}
                          </div>

                          {chg.changeType !== 'unresolvable' ? (
                            <div className="flex items-center gap-1.5 text-xs">
                              <span className="text-slate-500 line-through">
                                {chg.changeType === 'slot_and_room_swap' ||
                                chg.changeType === 'slot_and_teacher_swap'
                                  ? `${chg.original.start}–${chg.original.end} • ${chg.originalRoomName}`
                                  : `${chg.originalTeacherName} • ${chg.originalRoomName}`}
                              </span>
                              <ArrowRight className="h-3 w-3 text-brand-600" />
                              <span className="font-bold text-brand-700">
                                {chg.changeType === 'slot_and_room_swap' ||
                                chg.changeType === 'slot_and_teacher_swap'
                                  ? `${chg.proposed.start}–${chg.proposed.end} • ${chg.proposedRoomName}`
                                  : `${chg.proposedTeacherName} • ${chg.proposedRoomName}`}
                              </span>
                            </div>
                          ) : (
                            <span className="font-bold text-rose-700">Cannot Be Rescheduled</span>
                          )}
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                          {chg.reason}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
