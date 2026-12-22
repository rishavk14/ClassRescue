import {
  Sparkles,
  UserX,
  DoorClosed,
  Clock,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  ArrowRight,
  RefreshCw,
  ShieldCheck,
  ShieldAlert,
  FlaskConical,
  Trash2,
  CalendarDays,
  Info,
  Lock,
} from 'lucide-react';
import { getTeacherById, getRoomById } from '../data/sampleData.js';

const DISRUPTION_LABELS = {
  teacher_leave: 'Teacher Leave',
  medical_leave: 'Medical Leave',
  official_duty: 'Official Duty',
  teacher_unavailable: 'Teacher Unavailable',
  equipment_outage: 'Equipment / PC Outage',
  room_unavailable: 'Room Unavailable',
};

function SectionHeader({ number, title, subtitle, badge, tone = 'slate' }) {
  const numTone = {
    slate: 'bg-navy-900 text-white',
    emerald: 'bg-emerald-600 text-white',
    amber: 'bg-amber-500 text-white',
    rose: 'bg-rose-600 text-white',
    blue: 'bg-brand-600 text-white',
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/80 px-5 py-3.5">
      <div className="flex items-center gap-3">
        <span
          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${
            numTone[tone] || numTone.slate
          }`}
        >
          {number}
        </span>
        <div>
          <h3 className="text-sm font-bold text-slate-900">{title}</h3>
          {subtitle && <p className="text-[11px] text-slate-500">{subtitle}</p>}
        </div>
      </div>
      {badge}
    </div>
  );
}

export default function SolutionReport({
  analysisResult,
  proposal,
  currentTimetable,
  previouslyModifiedIds,
  onApply,
  onDiscard,
}) {
  if (!analysisResult?.parsed || !proposal) return null;

  const { parsed, understanding, parserSource, model } = analysisResult;
  const affectedIdSet = new Set(proposal.changes.map((c) => c.entryId));
  const changeByEntryId = new Map(proposal.changes.map((c) => [c.entryId, c]));
  const hasUnsolved = proposal.unsolvedCount > 0;
  const isInvalid = !proposal.validation.valid;

  const countViolations = (types) =>
    proposal.validation.violations.filter((v) => types.includes(v.type)).length;

  const teacherClashes = countViolations(['teacher_clash']);
  const roomClashes = countViolations(['room_clash']);
  const classClashes = countViolations(['class_clash']);
  const ruleViolations = countViolations([
    'teacher_not_available',
    'room_not_available',
    'lab_room_mismatch',
    'missing_software',
    'room_capacity',
    'unqualified_teacher',
    'disruption_violation',
    'invalid_teacher',
    'invalid_room',
  ]);

  const sortByTimeClass = (list) =>
    [...list].sort((a, b) => {
      const t = a.start.localeCompare(b.start);
      if (t !== 0) return t;
      return a.classId.localeCompare(b.classId);
    });

  const sortedOriginal = sortByTimeClass(currentTimetable);
  const sortedUpdated = sortByTimeClass(proposal.proposedTimetable);

  const summaryBannerTone = isInvalid
    ? 'from-rose-700 to-rose-900'
    : hasUnsolved
      ? 'from-amber-600 to-rose-700'
      : 'from-emerald-700 to-teal-800';

  return (
    <div className="space-y-5 animate-slide-up">
      {/* Executive Status Banner */}
      <div
        className={`rounded-2xl bg-gradient-to-r p-5 text-white shadow-elevated sm:px-6 ${summaryBannerTone}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15">
              {isInvalid ? (
                <ShieldAlert className="h-5 w-5 text-white" />
              ) : hasUnsolved ? (
                <AlertTriangle className="h-5 w-5 text-amber-100" />
              ) : (
                <CheckCircle2 className="h-5 w-5 text-emerald-100" />
              )}
            </div>
            <div>
              <h2 className="text-base font-extrabold tracking-tight sm:text-lg">
                {isInvalid
                  ? 'Solution Blocked — Conflicts Detected'
                  : proposal.affectedCount === 0
                    ? 'No Classes Impacted by This Disruption'
                    : hasUnsolved
                      ? `Partial Recovery — ${proposal.unsolvedCount} Class${proposal.unsolvedCount > 1 ? 'es' : ''} Unresolved`
                      : `Disruption Resolved — ${proposal.resolvedCount} Class${proposal.resolvedCount === 1 ? '' : 'es'} Updated Safely`}
              </h2>
              <p className="mt-0.5 text-xs text-white/85">
                {proposal.affectedCount} affected • {proposal.resolvedCount} successfully rescued •{' '}
                {proposal.unsolvedCount} unresolved • Independently validated by JavaScript rule engine
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onDiscard}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/20"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Discard
            </button>
            <button
              type="button"
              onClick={onApply}
              disabled={!proposal.canApply}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-bold text-slate-900 shadow-sm transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              {hasUnsolved ? 'Apply Status & Notices' : 'Apply Updated Timetable'}
            </button>
          </div>
        </div>
      </div>

      {/* 1. Disruption Detected */}
      <section className="cr-card overflow-hidden">
        <SectionHeader
          number="1"
          title="Disruption Detected"
          subtitle={`Reported message: “${parsed.originalMessage}”`}
          tone="blue"
          badge={
            <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-[11px] font-semibold text-indigo-700">
              <Sparkles className="h-3 w-3" />
              {parserSource === 'gemini'
                ? `Gemini (${model || 'flash'})`
                : 'Deterministic Smart Parser'}
            </span>
          }
        />
        <div className="grid grid-cols-2 gap-3 p-5 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-3.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Resource
            </div>
            <div className="mt-1 flex items-center gap-1.5 text-sm font-bold text-slate-900">
              {parsed.resourceType === 'teacher' ? (
                <UserX className="h-4 w-4 text-rose-500" />
              ) : (
                <DoorClosed className="h-4 w-4 text-amber-600" />
              )}
              {parsed.resourceName}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-3.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Resource Type
            </div>
            <div className="mt-1 text-sm font-bold capitalize text-slate-900">
              {understanding?.resourceType || parsed.resourceType}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-3.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Unavailable Window
            </div>
            <div className="mt-1 flex items-center gap-1.5 text-sm font-bold text-slate-900">
              <Clock className="h-4 w-4 text-brand-600" />
              {parsed.start} – {parsed.end}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-3.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Disruption Type
            </div>
            <div className="mt-1 text-sm font-bold text-slate-900">
              {DISRUPTION_LABELS[parsed.disruptionType] || 'Unavailable'}
            </div>
          </div>
        </div>
      </section>

      {/* 2. Affected Classes */}
      <section className="cr-card overflow-hidden">
        <SectionHeader
          number="2"
          title="Affected Classes"
          subtitle="Scheduled sessions overlapping the unavailable resource and time window"
          tone={proposal.affectedCount > 0 ? 'amber' : 'emerald'}
          badge={
            <span
              className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                proposal.affectedCount > 0
                  ? 'bg-amber-100 text-amber-800'
                  : 'bg-emerald-100 text-emerald-800'
              }`}
            >
              {proposal.affectedCount} Affected
            </span>
          }
        />
        <div className="p-5">
          {proposal.affectedCount === 0 ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs font-medium text-emerald-800">
              {parsed.resourceName} has no classes scheduled between {parsed.start} and {parsed.end}.
              You can still apply this constraint so future disruptions respect it.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {proposal.changes.map((chg) => (
                <div
                  key={chg.entryId}
                  className={`flex items-start justify-between gap-3 rounded-xl border p-3.5 ${
                    chg.changeType === 'unresolvable'
                      ? 'border-rose-300 bg-rose-50/80'
                      : 'border-amber-300 bg-amber-50/70'
                  }`}
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-navy-900 px-2 py-0.5 text-[11px] font-bold text-white">
                        {chg.original.classId}
                      </span>
                      <span className="text-sm font-bold text-slate-900">
                        {chg.original.subjectId}
                      </span>
                      {chg.original.isLab && (
                        <span className="inline-flex items-center gap-0.5 rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700">
                          <FlaskConical className="h-2.5 w-2.5" />
                          Lab
                        </span>
                      )}
                    </div>
                    <div className="mt-1.5 text-xs text-slate-700">
                      {chg.original.start} – {chg.original.end} • {chg.originalTeacherName} •{' '}
                      {chg.originalRoomName}
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      chg.changeType === 'unresolvable'
                        ? 'bg-rose-200/80 text-rose-800'
                        : 'bg-amber-200/80 text-amber-900'
                    }`}
                  >
                    {chg.changeType === 'unresolvable' ? 'Unresolved' : 'Impacted'}
                  </span>
                </div>
              ))}
            </div>
          )}

          {proposal.preservedChanges.length > 0 && (
            <div className="mt-3 flex items-start gap-2 rounded-xl border border-brand-200 bg-brand-50/70 p-3 text-xs text-brand-900">
              <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-600" />
              <div>
                <strong>Preserved earlier valid changes ({proposal.preservedChanges.length}):</strong>{' '}
                {proposal.preservedChanges
                  .map((p) => `${p.classId} ${p.subjectId} (${p.start}–${p.end} • ${p.teacherName} • ${p.roomName})`)
                  .join(' • ')}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 3. Original Timetable */}
      <section className="cr-card overflow-hidden">
        <SectionHeader
          number="3"
          title="Original Timetable"
          subtitle="State before this disruption (affected rows highlighted)"
          tone="slate"
        />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3">Time</th>
                <th className="px-4 py-3">Class</th>
                <th className="px-4 py-3">Subject</th>
                <th className="px-4 py-3">Teacher</th>
                <th className="px-4 py-3">Room / Lab</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sortedOriginal.map((entry) => {
                const isAffected = affectedIdSet.has(entry.id);
                const teacher = getTeacherById(entry.teacherId);
                const room = getRoomById(entry.roomId);

                return (
                  <tr
                    key={entry.id}
                    className={
                      isAffected
                        ? 'bg-amber-50/80 font-medium'
                        : 'bg-white text-slate-600'
                    }
                  >
                    <td className="px-5 py-3 font-semibold text-slate-800 whitespace-nowrap">
                      {entry.start} – {entry.end}
                    </td>
                    <td className="px-4 py-3 font-bold text-slate-900">{entry.classId}</td>
                    <td className="px-4 py-3 font-semibold text-slate-800">{entry.subjectId}</td>
                    <td
                      className={`px-4 py-3 ${
                        isAffected && parsed.resourceType === 'teacher'
                          ? 'font-bold text-rose-700 line-through'
                          : ''
                      }`}
                    >
                      {teacher?.name || entry.teacherId}
                    </td>
                    <td
                      className={`px-4 py-3 ${
                        isAffected && parsed.resourceType === 'room'
                          ? 'font-bold text-rose-700 line-through'
                          : ''
                      }`}
                    >
                      {room?.name || entry.roomId}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {isAffected ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-900">
                          <AlertTriangle className="h-3 w-3" />
                          Affected
                        </span>
                      ) : previouslyModifiedIds.has(entry.id) ? (
                        <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-brand-700">
                          Prior Change
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-400">Normal</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* 4. Proposed Replacement & 5. Reason for Replacement */}
      {proposal.changes.length > 0 && (
        <>
          <section className="cr-card overflow-hidden">
            <SectionHeader
              number="4"
              title="Proposed Replacement"
              subtitle="Side-by-side comparison of original vs. proposed assignments"
              tone={hasUnsolved ? 'rose' : 'emerald'}
            />
            <div className="space-y-4 p-5">
              {proposal.changes.map((chg) => {
                const isUnsolved = chg.changeType === 'unresolvable';
                const isTimeShift =
                  chg.changeType === 'slot_and_room_swap' ||
                  chg.changeType === 'slot_and_teacher_swap';

                return (
                  <div
                    key={chg.entryId}
                    className={`rounded-2xl border p-4 ${
                      isUnsolved
                        ? 'border-rose-300 bg-rose-50/70'
                        : 'border-emerald-200 bg-emerald-50/40'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-lg bg-navy-900 px-2.5 py-0.5 text-xs font-bold text-white">
                          {chg.original.classId}
                        </span>
                        <span className="text-sm font-bold text-slate-900">
                          {chg.original.subjectId}
                        </span>
                        {chg.isRepair && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                            <RefreshCw className="h-3 w-3" />
                            Repaired Earlier Change
                          </span>
                        )}
                      </div>

                      {isUnsolved ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-bold text-rose-700">
                          <XCircle className="h-3.5 w-3.5" />
                          No Valid Solution
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {chg.changeType === 'teacher_swap'
                            ? 'Teacher Replaced'
                            : chg.changeType === 'room_swap'
                              ? 'Room / Lab Replaced'
                              : chg.changeType === 'slot_and_room_swap'
                                ? 'Rescheduled Time & Lab'
                                : 'Rescheduled Time & Teacher'}
                        </span>
                      )}
                    </div>

                    <div className="mt-3.5 grid grid-cols-1 gap-3 md:grid-cols-[1fr_auto_1fr] md:items-center">
                      {/* Original */}
                      <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Original Assignment
                        </div>
                        <div className="mt-1.5 space-y-1 text-xs text-slate-600">
                          <div className={isTimeShift ? 'font-bold text-rose-700 line-through' : ''}>
                            Time: {chg.original.start} – {chg.original.end}
                          </div>
                          <div
                            className={
                              chg.proposed && chg.proposed.teacherId !== chg.original.teacherId
                                ? 'font-bold text-rose-700 line-through'
                                : isUnsolved && parsed.resourceType === 'teacher'
                                  ? 'font-bold text-rose-700 line-through'
                                  : ''
                            }
                          >
                            Teacher: {chg.originalTeacherName}
                          </div>
                          <div
                            className={
                              chg.proposed && chg.proposed.roomId !== chg.original.roomId
                                ? 'font-bold text-rose-700 line-through'
                                : isUnsolved && parsed.resourceType === 'room'
                                  ? 'font-bold text-rose-700 line-through'
                                  : ''
                            }
                          >
                            Room: {chg.originalRoomName}
                          </div>
                        </div>
                      </div>

                      <div className="flex justify-center">
                        <div
                          className={`flex h-9 w-9 items-center justify-center rounded-full ${
                            isUnsolved
                              ? 'bg-rose-100 text-rose-600'
                              : 'bg-emerald-100 text-emerald-700'
                          }`}
                        >
                          {isUnsolved ? (
                            <XCircle className="h-4 w-4" />
                          ) : (
                            <ArrowRight className="h-4 w-4" />
                          )}
                        </div>
                      </div>

                      {/* Proposed */}
                      <div
                        className={`rounded-xl border p-3.5 ${
                          isUnsolved
                            ? 'border-rose-300 bg-white'
                            : 'border-emerald-300 bg-white ring-1 ring-emerald-200'
                        }`}
                      >
                        <div
                          className={`text-[10px] font-bold uppercase tracking-wider ${
                            isUnsolved ? 'text-rose-600' : 'text-emerald-700'
                          }`}
                        >
                          {isUnsolved ? 'Unresolved (No Resource Invented)' : 'Proposed Assignment'}
                        </div>
                        {isUnsolved ? (
                          <p className="mt-1.5 text-xs font-bold text-rose-700">
                            Pending HOD action — no valid clash-free replacement exists.
                          </p>
                        ) : (
                          <div className="mt-1.5 space-y-1 text-xs text-slate-800">
                            <div
                              className={
                                isTimeShift ? 'font-bold text-emerald-700' : 'font-medium'
                              }
                            >
                              Time: {chg.proposed.start} – {chg.proposed.end}
                            </div>
                            <div
                              className={
                                chg.proposed.teacherId !== chg.original.teacherId
                                  ? 'font-bold text-emerald-700'
                                  : 'font-medium'
                              }
                            >
                              Teacher: {chg.proposedTeacherName}
                            </div>
                            <div
                              className={
                                chg.proposed.roomId !== chg.original.roomId
                                  ? 'font-bold text-emerald-700'
                                  : 'font-medium'
                              }
                            >
                              Room: {chg.proposedRoomName}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 5. Reason for Replacement */}
          <section className="cr-card overflow-hidden">
            <SectionHeader
              number="5"
              title="Reason for Replacement"
              subtitle="Deterministic justification and rejected alternatives"
              tone="blue"
            />
            <div className="space-y-3 p-5">
              {proposal.changes.map((chg) => {
                const isUnsolved = chg.changeType === 'unresolvable';
                return (
                  <div
                    key={chg.entryId}
                    className={`rounded-xl border p-4 ${
                      isUnsolved
                        ? 'border-rose-200 bg-rose-50/70'
                        : 'border-slate-200 bg-slate-50/70'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <Info
                        className={`mt-0.5 h-4 w-4 shrink-0 ${
                          isUnsolved ? 'text-rose-600' : 'text-brand-600'
                        }`}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-slate-900">
                          {chg.original.classId} • {chg.original.subjectId} ({chg.original.start}–
                          {chg.original.end})
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-slate-700">{chg.reason}</p>
                        {chg.rejectedOptions?.length > 0 && (
                          <div className="mt-2.5 flex flex-wrap gap-1.5">
                            <span className="text-[10px] font-bold uppercase tracking-wide text-slate-400 self-center mr-1">
                              Skipped:
                            </span>
                            {chg.rejectedOptions.slice(0, 6).map((opt, idx) => (
                              <span
                                key={idx}
                                className="rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-900"
                              >
                                {opt}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}

      {/* 6. Clash Validation Result */}
      <section className="cr-card overflow-hidden">
        <SectionHeader
          number="6"
          title="Clash Validation Result"
          subtitle="Verified independently by JavaScript rule engine (Gemini is never trusted for clash checks)"
          tone={proposal.validation.valid ? 'emerald' : 'rose'}
          badge={
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold ${
                proposal.validation.valid
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-rose-100 text-rose-800'
              }`}
            >
              {proposal.validation.valid ? (
                <>
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Passed
                </>
              ) : (
                <>
                  <ShieldAlert className="h-3.5 w-3.5" />
                  Failed
                </>
              )}
            </span>
          }
        />
        <div className="p-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: 'Teacher Clashes', count: teacherClashes },
              { label: 'Room / Lab Clashes', count: roomClashes },
              { label: 'Class Clashes', count: classClashes },
              { label: 'Rule / Avail Violations', count: ruleViolations },
            ].map((item) => (
              <div
                key={item.label}
                className={`rounded-xl border p-3.5 ${
                  item.count === 0
                    ? 'border-emerald-200 bg-emerald-50/70'
                    : 'border-rose-300 bg-rose-50'
                }`}
              >
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  {item.label}
                </div>
                <div
                  className={`mt-1 flex items-center gap-1.5 text-lg font-extrabold ${
                    item.count === 0 ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {item.count === 0 ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : (
                    <XCircle className="h-4 w-4" />
                  )}
                  {item.count}
                </div>
              </div>
            ))}
          </div>

          {!proposal.validation.valid && (
            <div className="mt-4 rounded-xl border border-rose-300 bg-rose-50 p-4 text-xs text-rose-800">
              <div className="font-bold">Apply Blocked — Active Violations Found:</div>
              <ul className="mt-1.5 list-disc space-y-1 pl-5">
                {proposal.validation.violations.map((v, i) => (
                  <li key={i}>{v.message}</li>
                ))}
              </ul>
            </div>
          )}

          {proposal.validation.valid && hasUnsolved && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <span>
                All active scheduled classes have <strong>zero clashes</strong>.{' '}
                <strong>{proposal.unsolvedCount}</strong> class
                {proposal.unsolvedCount > 1 ? 'es are' : ' is'} excluded from active sessions and
                flagged in red as <strong>Unresolved</strong> for HOD review.
              </span>
            </div>
          )}
        </div>
      </section>

      {/* 7. Updated Timetable */}
      <section className="cr-card overflow-hidden">
        <SectionHeader
          number="7"
          title="Updated Timetable"
          subtitle="Complete schedule after applying this disruption"
          tone={hasUnsolved ? 'amber' : 'emerald'}
          badge={
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-600">
              <CalendarDays className="h-3.5 w-3.5" />
              {sortedUpdated.length} Sessions
            </span>
          }
        />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3">Time</th>
                <th className="px-4 py-3">Class</th>
                <th className="px-4 py-3">Subject</th>
                <th className="px-4 py-3">Teacher</th>
                <th className="px-4 py-3">Room / Lab</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sortedUpdated.map((entry) => {
                const change = changeByEntryId.get(entry.id);
                const isUpdated = change && change.changeType !== 'unresolvable';
                const isUnsolved = change?.changeType === 'unresolvable' || entry.unresolvable;
                const teacher = getTeacherById(entry.teacherId);
                const room = getRoomById(entry.roomId);

                return (
                  <tr
                    key={entry.id}
                    className={
                      isUnsolved
                        ? 'bg-rose-50/90 font-medium'
                        : isUpdated
                          ? 'bg-emerald-50/85 font-medium'
                          : 'bg-white text-slate-600'
                    }
                  >
                    <td className="px-5 py-3 font-semibold text-slate-900 whitespace-nowrap">
                      {entry.start} – {entry.end}
                    </td>
                    <td className="px-4 py-3 font-bold text-slate-900">{entry.classId}</td>
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      <span className="inline-flex items-center gap-1.5">
                        {entry.subjectId}
                        {entry.isLab && (
                          <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[9px] font-bold text-indigo-700">
                            Lab
                          </span>
                        )}
                      </span>
                    </td>
                    <td
                      className={`px-4 py-3 ${
                        isUpdated && change.proposed.teacherId !== change.original.teacherId
                          ? 'font-bold text-emerald-800'
                          : ''
                      }`}
                    >
                      {isUnsolved ? (
                        <span className="font-bold text-rose-700">Unassigned</span>
                      ) : (
                        teacher?.name || entry.teacherId
                      )}
                    </td>
                    <td
                      className={`px-4 py-3 ${
                        isUpdated && change.proposed.roomId !== change.original.roomId
                          ? 'font-bold text-emerald-800'
                          : ''
                      }`}
                    >
                      {isUnsolved ? (
                        <span className="font-bold text-rose-700">Unassigned</span>
                      ) : (
                        room?.name || entry.roomId
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {isUnsolved ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-[10px] font-bold text-rose-800">
                          <XCircle className="h-3 w-3" />
                          Unresolved
                        </span>
                      ) : isUpdated ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                          <CheckCircle2 className="h-3 w-3" />
                          Updated
                        </span>
                      ) : previouslyModifiedIds.has(entry.id) ? (
                        <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-brand-700">
                          Preserved
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-400">Unchanged</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Bottom Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50 px-5 py-4">
          <p className="text-xs text-slate-500">
            Applying will save the updated timetable, keep the original schedule intact, and
            generate copy-ready student notices.
          </p>
          <div className="flex items-center gap-2.5">
            <button type="button" onClick={onDiscard} className="cr-btn-secondary py-2 text-xs">
              <Trash2 className="h-3.5 w-3.5" />
              Discard
            </button>
            <button
              type="button"
              onClick={onApply}
              disabled={!proposal.canApply}
              className="cr-btn-primary py-2 text-xs"
            >
              <CheckCircle2 className="h-4 w-4" />
              {hasUnsolved
                ? 'Apply Status & Generate Notices'
                : 'Apply Solution & Generate Notices'}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
