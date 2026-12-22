import { Fragment, useMemo, useState } from 'react';
import {
  LayoutGrid,
  List,
  FlaskConical,
  RefreshCw,
  XCircle,
  Search,
  CheckCircle2,
  Clock,
  Info,
  RotateCcw,
  Pencil,
} from 'lucide-react';
import {
  TIME_SLOTS,
  STUDENT_CLASSES,
  getTeacherById,
  getRoomById,
  getSubjectById,
  DAY_INFO,
} from '../data/sampleData.js';

export default function TimetableView({
  timetable,
  modifiedClassIds,
  unsolvedClassIds,
  changeHistoryByEntry,
  onInspectEntry,
  onResetOriginal,
  validation,
}) {
  const [viewMode, setViewMode] = useState('grid');
  const [classFilter, setClassFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return timetable.filter((entry) => {
      if (classFilter !== 'ALL' && entry.classId !== classFilter) return false;
      if (statusFilter === 'MODIFIED' && !modifiedClassIds.has(entry.id)) return false;
      if (statusFilter === 'UNSOLVED' && !unsolvedClassIds.has(entry.id)) return false;
      if (statusFilter === 'LAB' && !entry.isLab) return false;

      if (q) {
        const teacher = getTeacherById(entry.teacherId)?.name || '';
        const room = getRoomById(entry.roomId)?.name || '';
        const subject = getSubjectById(entry.subjectId)?.name || '';
        const hay = `${entry.classId} ${entry.subjectId} ${subject} ${teacher} ${room} ${entry.start} ${entry.end}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [timetable, classFilter, statusFilter, searchQuery, modifiedClassIds, unsolvedClassIds]);

  const visibleClasses =
    classFilter === 'ALL' ? STUDENT_CLASSES : STUDENT_CLASSES.filter((c) => c.id === classFilter);

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Toolbar */}
      <div className="cr-card flex flex-col gap-4 p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search subject, teacher, room..."
              className="cr-input py-2 pl-9"
            />
          </div>

          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="cr-input w-auto py-2 pr-8 font-medium"
            aria-label="Filter by student class"
          >
            <option value="ALL">All Classes</option>
            {STUDENT_CLASSES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="cr-input w-auto py-2 pr-8 font-medium"
            aria-label="Filter by status"
          >
            <option value="ALL">All Sessions</option>
            <option value="MODIFIED">Modified Only ({modifiedClassIds.size})</option>
            <option value="UNSOLVED">Unresolvable ({unsolvedClassIds.size})</option>
            <option value="LAB">Labs Only</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={onResetOriginal}
            className="cr-btn-secondary py-1.5 px-3 text-xs"
            title="Reset all manual edits and disruptions back to the original clash-free timetable"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset to Original
          </button>

          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                viewMode === 'grid'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Grid
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                viewMode === 'table'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              Table
            </button>
          </div>
        </div>
      </div>

      {/* Legend + Validation strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1 text-xs">
        <div className="flex flex-wrap items-center gap-4 text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
            Regular Lecture
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-indigo-500" />
            Practical Lab
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
            Modified / Rescheduled ({modifiedClassIds.size})
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
            No Solution ({unsolvedClassIds.size})
          </span>
        </div>

        <div
          className={`inline-flex items-center gap-1.5 font-semibold ${
            validation.valid ? 'text-emerald-700' : 'text-rose-700'
          }`}
        >
          <CheckCircle2 className="h-3.5 w-3.5" />
          {validation.valid
            ? 'Deterministic check passed: 0 teacher, room, or class clashes'
            : `${validation.violations.length} active violation(s)`}
        </div>
      </div>

      {/* Grid View */}
      {viewMode === 'grid' ? (
        <div className="cr-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse">
              <thead>
                <tr className="bg-navy-900 text-white">
                  <th className="w-36 border-r border-white/10 px-4 py-3.5 text-left text-xs font-semibold uppercase tracking-wider">
                    Time Slot
                  </th>
                  {visibleClasses.map((cls) => (
                    <th
                      key={cls.id}
                      className="border-r border-white/10 px-4 py-3.5 text-left last:border-r-0"
                    >
                      <div className="text-sm font-bold">{cls.name}</div>
                      <div className="text-[11px] font-normal text-slate-300">
                        {cls.year} • {cls.size} students
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80">
                {TIME_SLOTS.map((slot, idx) => (
                  <Fragment key={slot.id}>
                    {DAY_INFO.lunchBreak && idx === 4 && (
                      <tr className="bg-slate-100/80">
                        <td
                          colSpan={visibleClasses.length + 1}
                          className="px-4 py-2 text-center text-xs font-semibold uppercase tracking-widest text-slate-500"
                        >
                          {DAY_INFO.lunchBreak.start} – {DAY_INFO.lunchBreak.end} • {DAY_INFO.lunchBreak.label}
                        </td>
                      </tr>
                    )}
                    <tr className="align-top">
                      <td className="border-r border-slate-200/80 bg-slate-50/70 px-4 py-4">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                          <Clock className="h-3.5 w-3.5 text-brand-600" />
                          {slot.label}
                        </div>
                        <div className="mt-1 text-[11px] font-medium text-slate-400">
                          Period {idx + 1}
                        </div>
                      </td>

                      {visibleClasses.map((cls) => {
                        const entry = filteredEntries.find(
                          (e) => e.slotId === slot.id && e.classId === cls.id
                        );

                        if (!entry) {
                          return (
                            <td
                              key={cls.id}
                              className="border-r border-slate-100 px-3 py-4 text-center text-xs text-slate-300 last:border-r-0"
                            >
                              —
                            </td>
                          );
                        }

                        const teacher = getTeacherById(entry.teacherId);
                        const room = getRoomById(entry.roomId);
                        const subject = getSubjectById(entry.subjectId);
                        const isModified = modifiedClassIds.has(entry.id);
                        const isUnsolved = unsolvedClassIds.has(entry.id);
                        const hasHistory = Boolean(changeHistoryByEntry[entry.id]?.length);

                        return (
                          <td
                            key={cls.id}
                            className="border-r border-slate-100 p-2.5 last:border-r-0"
                          >
                            <button
                              type="button"
                              onClick={() => onInspectEntry(entry)}
                              className={`group flex h-full w-full flex-col rounded-xl border p-3 text-left transition ${
                                isUnsolved
                                  ? 'border-rose-300 bg-rose-50 hover:border-rose-400'
                                  : isModified
                                    ? 'border-amber-300 bg-amber-50/90 ring-1 ring-amber-200 hover:border-amber-400'
                                    : entry.isLab
                                      ? 'border-indigo-200/80 bg-indigo-50/45 hover:border-indigo-300 hover:bg-indigo-50/70'
                                      : 'border-slate-200/80 bg-white hover:border-brand-300 hover:shadow-sm'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <span className="text-[11px] font-semibold text-slate-400">
                                  {subject?.code || entry.subjectId}
                                </span>
                                {isUnsolved ? (
                                  <span className="inline-flex items-center gap-0.5 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                                    <XCircle className="h-3 w-3" />
                                    No Solution
                                  </span>
                                ) : isModified ? (
                                  <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                                    <RefreshCw className="h-2.5 w-2.5" />
                                    Updated
                                  </span>
                                ) : entry.isLab ? (
                                  <span className="inline-flex items-center gap-0.5 rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                                    <FlaskConical className="h-2.5 w-2.5" />
                                    Lab
                                  </span>
                                ) : null}
                              </div>

                              <div className="mt-1 text-sm font-bold text-slate-900">
                                {entry.subjectId}
                              </div>

                              <div className="mt-2 space-y-0.5 text-xs text-slate-600">
                                <div className="font-medium text-slate-800">
                                  {teacher?.name || entry.teacherId}
                                </div>
                                <div className="text-slate-500">{room?.name || entry.roomId}</div>
                              </div>

                              {hasHistory ? (
                                <div className="mt-2 flex items-center gap-1 border-t border-black/5 pt-1.5 text-[10px] font-semibold text-amber-800">
                                  <Info className="h-3 w-3" />
                                  View reason / Edit
                                </div>
                              ) : (
                                <div className="mt-2 flex items-center gap-1 border-t border-slate-100 pt-1.5 text-[10px] font-medium text-slate-400 group-hover:text-brand-600">
                                  <Pencil className="h-2.5 w-2.5" />
                                  Click to edit class
                                </div>
                              )}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Table View */
        <div className="cr-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3.5">Time</th>
                  <th className="px-4 py-3.5">Class</th>
                  <th className="px-4 py-3.5">Subject</th>
                  <th className="px-4 py-3.5">Teacher</th>
                  <th className="px-4 py-3.5">Room / Lab</th>
                  <th className="px-4 py-3.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredEntries.map((entry) => {
                  const teacher = getTeacherById(entry.teacherId);
                  const room = getRoomById(entry.roomId);
                  const subject = getSubjectById(entry.subjectId);
                  const isModified = modifiedClassIds.has(entry.id);
                  const isUnsolved = unsolvedClassIds.has(entry.id);

                  return (
                    <tr
                      key={entry.id}
                      onClick={() => onInspectEntry(entry)}
                      className={`cursor-pointer transition ${
                        isUnsolved
                          ? 'bg-rose-50/70 hover:bg-rose-50'
                          : isModified
                            ? 'bg-amber-50/60 hover:bg-amber-50'
                            : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="px-4 py-3 font-semibold text-slate-800 whitespace-nowrap">
                        {entry.start} – {entry.end}
                      </td>
                      <td className="px-4 py-3 font-bold text-slate-900 whitespace-nowrap">
                        {entry.classId}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{entry.subjectId}</div>
                        <div className="text-xs text-slate-500">{subject?.name}</div>
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-800 whitespace-nowrap">
                        {teacher?.name || entry.teacherId}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-xs font-semibold ${
                            entry.isLab
                              ? 'bg-indigo-50 text-indigo-700'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {entry.isLab && <FlaskConical className="h-3 w-3" />}
                          {room?.name || entry.roomId}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {isUnsolved ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-bold text-rose-700">
                            <XCircle className="h-3 w-3" />
                            Cannot Reschedule
                          </span>
                        ) : isModified ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                            <RefreshCw className="h-3 w-3" />
                            Rescheduled
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                            Scheduled
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {filteredEntries.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-sm text-slate-500">
                      No classes match your current filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
