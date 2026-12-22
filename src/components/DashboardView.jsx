import { useState } from 'react';
import {
  CalendarDays,
  AlertTriangle,
  Users,
  DoorOpen,
  ArrowRight,
  CheckCircle2,
  FlaskConical,
  Clock,
  Sparkles,
  Bell,
  XCircle,
  RefreshCw,
  Send,
  Loader2,
  ShieldCheck,
  ShieldAlert,
  Copy,
  Check,
  Trash2,
  HelpCircle,
  History,
  Info,
} from 'lucide-react';
import {
  INITIAL_TIMETABLE,
  TEACHERS,
  TEACHER_AVAILABILITY,
  ROOMS,
  ROOM_AVAILABILITY,
  SUBJECTS,
  STUDENT_CLASSES,
  TIME_SLOTS,
  DAY_INFO,
  SAMPLE_PROMPTS,
  getTeacherById,
  getRoomById,
  getSubjectById,
} from '../data/sampleData.js';
import { analyzeDisruptionMessage } from '../services/disruptionParser.js';
import { solveDisruption } from '../engine/solver.js';

function StatCard({ label, value, subtext, icon: Icon, tone = 'blue', onClick }) {
  const toneClasses = {
    blue: 'bg-brand-50 text-brand-700 ring-brand-100',
    amber: 'bg-amber-50 text-amber-700 ring-amber-100',
    emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-100',
    indigo: 'bg-indigo-50 text-indigo-700 ring-indigo-100',
    rose: 'bg-rose-50 text-rose-700 ring-rose-100',
  };

  return (
    <button
      type="button"
      onClick={onClick}
      className="cr-card group flex flex-col justify-between p-5 text-left transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-elevated"
    >
      <div className="flex w-full items-start justify-between gap-3">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          {label}
        </span>
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 ${toneClasses[tone]}`}
        >
          <Icon className="h-5 w-5" />
        </div>
      </div>
      <div className="mt-3">
        <div className="text-3xl font-extrabold tracking-tight text-slate-900">
          {value}
        </div>
        <div className="mt-1 flex items-center justify-between gap-2 text-xs text-slate-500">
          <span className="truncate">{subtext}</span>
          <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-brand-600" />
        </div>
      </div>
    </button>
  );
}

export default function DashboardView({
  timetable,
  disruptions,
  activeConstraints,
  modifiedClassIds,
  unsolvedClassIds,
  notices,
  onNavigate,
  onSelectExample,
  onInspectEntry,
  onParserModeDetected,
  onApplySolution,
  onClearNotice,
  onCopySuccess,
}) {
  const [quickMessage, setQuickMessage] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [inputError, setInputError] = useState('');
  const [analysisResult, setAnalysisResult] = useState(null);
  const [proposal, setProposal] = useState(null);
  const [copiedId, setCopiedId] = useState(null);

  const totalClasses = timetable.length;
  const affectedCount = modifiedClassIds.size + unsolvedClassIds.size;

  const unavailableTeacherIds = new Set(
    activeConstraints
      .filter((c) => c.resourceType === 'teacher' && c.start <= DAY_INFO.startTime && c.end >= DAY_INFO.endTime)
      .map((c) => c.resourceId)
  );
  const partialTeacherIds = new Set(
    activeConstraints
      .filter((c) => c.resourceType === 'teacher' && !unavailableTeacherIds.has(c.resourceId))
      .map((c) => c.resourceId)
  );
  const availableTeachers = TEACHERS.length - unavailableTeacherIds.size;

  const unavailableRoomIds = new Set(
    activeConstraints
      .filter((c) => c.resourceType === 'room' && c.start <= DAY_INFO.startTime && c.end >= DAY_INFO.endTime)
      .map((c) => c.resourceId)
  );
  const partialRoomIds = new Set(
    activeConstraints
      .filter((c) => c.resourceType === 'room' && !unavailableRoomIds.has(c.resourceId))
      .map((c) => c.resourceId)
  );
  const availableRooms = ROOMS.length - unavailableRoomIds.size;

  const todayPreview = TIME_SLOTS.map((slot) => ({
    slot,
    entries: timetable.filter((c) => c.slotId === slot.id),
  }));

  const recentDisruptions = [...disruptions].reverse().slice(0, 4);
  const recentNotices = [...notices].reverse().slice(0, 3);

  const runQuickAnalyze = async (rawText) => {
    const text = (rawText ?? quickMessage).trim();
    if (!text) {
      setInputError('Please enter a disruption message (e.g., "Patil sir is on leave after 11").');
      return;
    }

    setInputError('');
    setIsAnalyzing(true);
    setProposal(null);
    setAnalysisResult(null);

    try {
      const parsedRes = await analyzeDisruptionMessage(text, {
        teachers: TEACHERS,
        rooms: ROOMS,
      });

      onParserModeDetected?.(parsedRes.parserSource === 'gemini' ? 'gemini' : 'fallback');
      setAnalysisResult(parsedRes);

      if (!parsedRes.needsClarification && parsedRes.parsed) {
        const constraint = {
          id: `D-${Date.now()}`,
          resourceType: parsedRes.parsed.resourceType,
          resourceId: parsedRes.parsed.resourceId,
          resourceName: parsedRes.parsed.resourceName,
          start: parsedRes.parsed.start,
          end: parsedRes.parsed.end,
          disruptionType: parsedRes.parsed.disruptionType,
          message: text,
        };

        const solved = solveDisruption({
          currentTimetable: timetable,
          existingConstraints: activeConstraints,
          newConstraint: constraint,
          previouslyModifiedIds: modifiedClassIds,
          context: {
            teachers: TEACHERS,
            rooms: ROOMS,
            subjects: SUBJECTS,
            classes: STUDENT_CLASSES,
            timeSlots: TIME_SLOTS,
            teacherAvailability: TEACHER_AVAILABILITY,
            roomAvailability: ROOM_AVAILABILITY,
            originalTimetable: INITIAL_TIMETABLE,
          },
        });
        setProposal(solved);
      }
    } catch {
      setInputError('An unexpected error occurred while analyzing the disruption. Please retry.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleApplyQuickProposal = () => {
    if (!proposal?.canApply) return;
    onApplySolution({
      message: proposal.newConstraint.message,
      parsed: analysisResult.parsed,
      parserSource: analysisResult.parserSource,
      proposal,
    });
    setQuickMessage('');
    setAnalysisResult(null);
    setProposal(null);
  };

  const handleCopyNotice = async (notice) => {
    try {
      await navigator.clipboard.writeText(notice.shortMessage);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = notice.shortMessage;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedId(notice.id);
    onCopySuccess?.(`Notice for ${notice.classId} ${notice.subjectId} copied.`);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-navy-900 via-navy-800 to-brand-800 p-6 text-white shadow-elevated sm:p-7">
        <div className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full bg-blue-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-16 left-1/3 h-44 w-44 rounded-full bg-indigo-400/15 blur-3xl" />

        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-blue-100">
              <Sparkles className="h-3.5 w-3.5 text-blue-300" />
              Gemini AI Understanding + Deterministic Validation
            </div>
            <h2 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-[28px]">
              Recover from timetable disruptions in seconds.
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
              Report teacher absences or laboratory outages in plain English. ClassRescue
              extracts exact constraints, computes clash-free replacements, explains every
              decision, and generates ready-to-send student notices.
            </p>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row lg:min-w-[215px] lg:flex-col">
            <button
              type="button"
              onClick={() => onNavigate('report')}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-navy-900 shadow-sm transition hover:bg-blue-50"
            >
              <AlertTriangle className="h-4 w-4 text-brand-600" />
              Open Full Reporter
            </button>
            <button
              type="button"
              onClick={() => onNavigate('timetable')}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/15"
            >
              <CalendarDays className="h-4 w-4" />
              Updated Timetable
            </button>
          </div>
        </div>
      </div>

      {/* Overview KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Classes Today"
          value={totalClasses}
          subtext={`${timetable.filter((c) => c.isLab).length} laboratory • ${timetable.filter((c) => !c.isLab).length} lectures`}
          icon={CalendarDays}
          tone="blue"
          onClick={() => onNavigate('timetable')}
        />
        <StatCard
          label="Affected Classes"
          value={affectedCount}
          subtext={
            unsolvedClassIds.size > 0
              ? `${modifiedClassIds.size} rescued • ${unsolvedClassIds.size} unresolved`
              : modifiedClassIds.size > 0
                ? `${modifiedClassIds.size} updated safely`
                : 'No active disruptions'
          }
          icon={AlertTriangle}
          tone={unsolvedClassIds.size > 0 ? 'rose' : modifiedClassIds.size > 0 ? 'amber' : 'emerald'}
          onClick={() => onNavigate(affectedCount > 0 ? 'activity' : 'report')}
        />
        <StatCard
          label="Available Teachers"
          value={`${availableTeachers}/${TEACHERS.length}`}
          subtext={
            partialTeacherIds.size > 0
              ? `${partialTeacherIds.size} with partial leave`
              : unavailableTeacherIds.size > 0
                ? `${unavailableTeacherIds.size} on leave today`
                : 'All listed faculty active'
          }
          icon={Users}
          tone="indigo"
          onClick={() => onNavigate('resources')}
        />
        <StatCard
          label="Rooms & Laboratories"
          value={`${availableRooms}/${ROOMS.length}`}
          subtext={
            unavailableRoomIds.size > 0
              ? `${unavailableRoomIds.size} offline today`
              : partialRoomIds.size > 0
                ? `${partialRoomIds.size} partially restricted`
                : 'All classrooms & labs operational'
          }
          icon={DoorOpen}
          tone={unavailableRoomIds.size > 0 ? 'amber' : 'emerald'}
          onClick={() => onNavigate('resources')}
        />
      </div>

      {/* Inline Disruption Reporting Section + AI Solution Panel */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* Disruption Reporter */}
        <section className="cr-card flex flex-col justify-between p-5 sm:p-6">
          <div>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
                  <AlertTriangle className="h-4 w-4 text-brand-600" />
                  Quick Disruption Report
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Type a disruption in plain English to analyze and solve immediately
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('report')}
                className="text-xs font-semibold text-brand-600 hover:text-brand-700 whitespace-nowrap"
              >
                Full View
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                runQuickAnalyze(quickMessage);
              }}
              className="mt-4 space-y-3"
            >
              <textarea
                rows={3}
                value={quickMessage}
                onChange={(e) => {
                  setQuickMessage(e.target.value);
                  if (inputError) setInputError('');
                }}
                placeholder='e.g. "Patil sir is on leave after 11" or "Lab 2 PCs are down today"'
                className="cr-input resize-none text-sm"
              />

              {inputError && (
                <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                  <ShieldAlert className="h-4 w-4 shrink-0" />
                  <span>{inputError}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap gap-1.5">
                  {SAMPLE_PROMPTS.slice(0, 3).map((sp) => (
                    <button
                      key={sp.text}
                      type="button"
                      disabled={isAnalyzing}
                      onClick={() => {
                        setQuickMessage(sp.text);
                        runQuickAnalyze(sp.text);
                      }}
                      className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 disabled:opacity-50"
                    >
                      {sp.label}
                    </button>
                  ))}
                </div>

                <button
                  type="submit"
                  disabled={isAnalyzing}
                  className="cr-btn-primary py-2 px-4 text-xs"
                >
                  {isAnalyzing ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Analyzing...
                    </>
                  ) : (
                    <>
                      <Send className="h-3.5 w-3.5" />
                      Analyze & Solve
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </section>

        {/* AI Solution Panel */}
        <section className="cr-card flex flex-col overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-5 py-3.5">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-brand-600" />
              <h3 className="text-sm font-bold text-slate-900">AI Solution Panel</h3>
            </div>
            {proposal && (
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                  !proposal.validation.valid
                    ? 'bg-rose-100 text-rose-700'
                    : proposal.unsolvedCount > 0
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-emerald-100 text-emerald-800'
                }`}
              >
                {proposal.validation.valid ? (
                  <ShieldCheck className="h-3 w-3" />
                ) : (
                  <ShieldAlert className="h-3 w-3" />
                )}
                {proposal.validation.valid ? '0 Active Clashes' : 'Blocked'}
              </span>
            )}
          </div>

          <div className="flex flex-1 flex-col justify-center p-5">
            {isAnalyzing ? (
              <div className="flex flex-col items-center justify-center py-6 text-center">
                <Loader2 className="h-7 w-7 animate-spin text-brand-600" />
                <p className="mt-3 text-xs font-semibold text-slate-700">
                  Understanding disruption & checking clashes...
                </p>
              </div>
            ) : analysisResult?.needsClarification ? (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900">
                <div className="flex items-center gap-2 font-bold">
                  <HelpCircle className="h-4 w-4 text-amber-600" />
                  Clarification Required
                </div>
                <p className="mt-1.5 leading-relaxed">{analysisResult.clarificationQuestion}</p>
                <button
                  type="button"
                  onClick={() => onSelectExample(quickMessage)}
                  className="cr-btn-secondary mt-3 py-1.5 px-3 text-xs"
                >
                  Resolve in Full Reporter
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : proposal ? (
              <div className="space-y-3">
                {analysisResult?.apiWarning && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
                    <strong>API Notice:</strong> {analysisResult.apiWarning.message} Used safe local
                    fallback parser.
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-slate-900">
                    {analysisResult.parsed.resourceName} ({analysisResult.parsed.start}–
                    {analysisResult.parsed.end})
                  </span>
                  <span className="text-slate-500">
                    {proposal.resolvedCount} rescued • {proposal.unsolvedCount} unresolved
                  </span>
                </div>

                {proposal.changes.length === 0 ? (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-800">
                    No scheduled classes overlap this window.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {proposal.changes.slice(0, 2).map((chg) => (
                      <div
                        key={chg.entryId}
                        className={`rounded-xl border p-3 text-xs ${
                          chg.changeType === 'unresolvable'
                            ? 'border-rose-200 bg-rose-50 text-rose-800'
                            : 'border-emerald-200 bg-emerald-50/70 text-slate-800'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 font-bold">
                          <span>
                            {chg.original.classId} {chg.original.subjectId}
                          </span>
                          {chg.changeType === 'unresolvable' ? (
                            <span className="text-rose-700">Unresolved</span>
                          ) : (
                            <span className="text-emerald-700">
                              {chg.proposed.start}–{chg.proposed.end} • {chg.proposedTeacherName} •{' '}
                              {chg.proposedRoomName}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 line-clamp-2 text-[11px] opacity-80">{chg.reason}</p>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setProposal(null);
                      setAnalysisResult(null);
                    }}
                    className="cr-btn-secondary py-1.5 px-3 text-xs"
                  >
                    Discard
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectExample(quickMessage)}
                    className="cr-btn-secondary py-1.5 px-3 text-xs"
                  >
                    7-Section Report
                  </button>
                  <button
                    type="button"
                    onClick={handleApplyQuickProposal}
                    disabled={!proposal.canApply}
                    className="cr-btn-primary py-1.5 px-3 text-xs"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Apply
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-5 py-7 text-center">
                <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-brand-50 text-brand-600">
                  <Info className="h-5 w-5" />
                </div>
                <p className="mt-2.5 text-xs font-bold text-slate-800">
                  Ready to analyze your next disruption
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  Submit a message on the left to preview the extracted constraint, clash-free
                  replacement, and validation status right here.
                </p>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Main Grid: Today's Timetable + Activity & Student Notices */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Today's Timetable (2 cols) */}
        <section className="cr-card overflow-hidden xl:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Today’s Timetable {modifiedClassIds.size > 0 ? '(Updated)' : ''}
              </h3>
              <p className="text-xs text-slate-500">
                Click any session card to inspect change history or edit directly
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('timetable')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-600 transition hover:text-brand-700"
            >
              Open Full Grid
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="divide-y divide-slate-100">
            {todayPreview.map(({ slot, entries }) => (
              <div key={slot.id} className="p-4 sm:px-5">
                <div className="mb-2.5 flex items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700">
                    <Clock className="h-3.5 w-3.5 text-slate-500" />
                    {slot.label}
                  </span>
                  <span className="text-[11px] font-medium text-slate-400">
                    {entries.length} session{entries.length === 1 ? '' : 's'}
                  </span>
                </div>

                {entries.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-4 py-3 text-xs text-slate-400">
                    No classes currently scheduled in this slot.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {entries.map((entry) => {
                      const teacher = getTeacherById(entry.teacherId);
                      const room = getRoomById(entry.roomId);
                      const subject = getSubjectById(entry.subjectId);
                      const isModified = modifiedClassIds.has(entry.id);
                      const isUnsolved = unsolvedClassIds.has(entry.id);

                      return (
                        <button
                          key={entry.id}
                          type="button"
                          onClick={() => onInspectEntry?.(entry)}
                          className={`rounded-xl border p-3.5 text-left transition ${
                            isUnsolved
                              ? 'border-rose-300 bg-rose-50/80 hover:border-rose-400'
                              : isModified
                                ? 'border-emerald-300 bg-emerald-50/75 ring-1 ring-emerald-200 hover:border-emerald-400'
                                : 'border-slate-200/80 bg-slate-50/60 hover:border-brand-300 hover:bg-white'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-1.5">
                            <span className="text-[11px] font-bold text-slate-500">
                              {entry.classId}
                            </span>
                            {isUnsolved ? (
                              <span className="inline-flex items-center gap-0.5 rounded-md bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-700">
                                <XCircle className="h-2.5 w-2.5" />
                                Unresolved
                              </span>
                            ) : isModified ? (
                              <span className="inline-flex items-center gap-0.5 rounded-md bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                                <RefreshCw className="h-2.5 w-2.5" />
                                Updated
                              </span>
                            ) : entry.isLab ? (
                              <span className="inline-flex items-center gap-0.5 rounded-md bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700">
                                <FlaskConical className="h-2.5 w-2.5" />
                                Lab
                              </span>
                            ) : null}
                          </div>

                          <div className="mt-1 truncate text-sm font-bold text-slate-900">
                            {subject?.id || entry.subjectId}
                          </div>
                          <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-slate-600">
                            <span className="truncate font-medium">
                              {teacher?.name || 'Unassigned'}
                            </span>
                            <span className="shrink-0 text-slate-500">
                              {room?.name || 'TBD'}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* Right Column: Recent Activity History */}
        <section className="cr-card overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-slate-500" />
              <div>
                <h3 className="text-base font-bold text-slate-900">Recent Activity</h3>
                <p className="text-xs text-slate-500">
                  {disruptions.length} disruption{disruptions.length === 1 ? '' : 's'} logged
                </p>
              </div>
            </div>
            {disruptions.length > 0 && (
              <button
                type="button"
                onClick={() => onNavigate('activity')}
                className="text-xs font-semibold text-brand-600 hover:text-brand-700"
              >
                View all
              </button>
            )}
          </div>

          <div className="p-5">
            {recentDisruptions.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
                <p className="mt-3 text-sm font-semibold text-slate-800">
                  All classes running on schedule
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  No disruptions applied yet. Use the Quick Disruption Report above to test live
                  rescheduling.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {recentDisruptions.map((d) => (
                  <div
                    key={d.id}
                    className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900">
                        {d.parsed.resourceName}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          d.unsolvedCount > 0
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-emerald-100 text-emerald-700'
                        }`}
                      >
                        {d.unsolvedCount > 0
                          ? `${d.unsolvedCount} unresolved`
                          : `${d.resolvedCount} rescued`}
                      </span>
                    </div>
                    <p className="mt-1 text-xs italic text-slate-600">“{d.message}”</p>
                    <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
                      <span>
                        {d.parsed.start} – {d.parsed.end}
                      </span>
                      <span>{d.timestamp}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Student Notices Section */}
      <section className="cr-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
              <Bell className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Student Notices ({notices.length})
              </h3>
              <p className="text-xs text-slate-500">
                Ready-to-send notices synced with the final validated timetable
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('notifications')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-600 hover:text-brand-700"
          >
            {notices.length > 0 ? 'Manage All Notices' : 'Open Notice Center'}
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="p-5">
          {recentNotices.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center">
              <p className="text-sm font-semibold text-slate-700">No student notices yet</p>
              <p className="mt-1 text-xs text-slate-500">
                Separate notice cards with Copy and Clear buttons are automatically generated when
                you apply a validated schedule update.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              {recentNotices.map((notice) => {
                const isUnsolved = notice.changeType === 'unresolvable';
                const isCopied = copiedId === notice.id;
                return (
                  <article
                    key={notice.id}
                    className={`flex flex-col justify-between rounded-xl border p-4 ${
                      isUnsolved
                        ? 'border-rose-300 bg-rose-50/70'
                        : 'border-emerald-200 bg-emerald-50/40'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-md bg-navy-900 px-2 py-0.5 text-[10px] font-bold text-white">
                          {notice.classId} • {notice.subjectId}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            isUnsolved
                              ? 'bg-rose-100 text-rose-700'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {isUnsolved ? 'Unresolved' : 'Validated'}
                        </span>
                      </div>
                      <p className="mt-2.5 text-xs font-medium leading-relaxed text-slate-800 whitespace-pre-line">
                        {notice.shortMessage}
                      </p>
                    </div>

                    <div className="mt-3 flex items-center justify-end gap-2 border-t border-black/5 pt-2.5">
                      <button
                        type="button"
                        onClick={() => onClearNotice?.(notice.id)}
                        className="cr-btn-secondary py-1 px-2.5 text-[11px] text-rose-700 hover:border-rose-300 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3 w-3" />
                        Clear
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopyNotice(notice)}
                        className={
                          isCopied
                            ? 'cr-btn-primary py-1 px-2.5 text-[11px]'
                            : 'cr-btn-secondary py-1 px-2.5 text-[11px]'
                        }
                      >
                        {isCopied ? (
                          <>
                            <Check className="h-3 w-3" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            Copy
                          </>
                        )}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
