import { useEffect, useMemo, useState } from 'react';
import {
  X,
  ArrowRight,
  RefreshCw,
  XCircle,
  FlaskConical,
  CheckCircle2,
  Pencil,
  Save,
  AlertTriangle,
  History,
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
  getTeacherById,
  getRoomById,
  getSubjectById,
} from '../data/sampleData.js';
import { validateTimetable } from '../engine/validator.js';

export default function SolutionModal({
  entry,
  timetable = [],
  activeConstraints = [],
  history = [],
  onSaveEdit,
  onClose,
}) {
  const [mode, setMode] = useState('details');
  const [slotId, setSlotId] = useState('');
  const [teacherId, setTeacherId] = useState('');
  const [roomId, setRoomId] = useState('');

  useEffect(() => {
    if (!entry) return;
    setSlotId(entry.slotId);
    setTeacherId(entry.teacherId);
    setRoomId(entry.roomId);
    setMode('details');
  }, [entry]);

  const liveValidation = useMemo(() => {
    if (!entry || !slotId || !teacherId || !roomId) {
      return { valid: true, violations: [] };
    }
    const targetSlot = TIME_SLOTS.find((s) => s.id === slotId);
    if (!targetSlot) return { valid: false, violations: [{ message: 'Invalid time slot.' }] };

    const candidate = timetable.map((e) =>
      e.id === entry.id
        ? {
            ...e,
            slotId: targetSlot.id,
            start: targetSlot.start,
            end: targetSlot.end,
            teacherId,
            roomId,
            unresolvable: false,
            unresolvableReason: null,
          }
        : e
    );

    return validateTimetable(candidate, {
      teachers: TEACHERS,
      rooms: ROOMS,
      subjects: SUBJECTS,
      classes: STUDENT_CLASSES,
      constraints: activeConstraints,
      teacherAvailability: TEACHER_AVAILABILITY,
      roomAvailability: ROOM_AVAILABILITY,
      originalTimetable: INITIAL_TIMETABLE,
    });
  }, [entry, timetable, activeConstraints, slotId, teacherId, roomId]);

  if (!entry) return null;

  const teacher = getTeacherById(entry.teacherId);
  const room = getRoomById(entry.roomId);
  const subject = getSubjectById(entry.subjectId);
  const isDirty =
    slotId !== entry.slotId || teacherId !== entry.teacherId || roomId !== entry.roomId;

  const handleSave = () => {
    if (!liveValidation.valid || !onSaveEdit) return;
    const res = onSaveEdit(entry.id, { slotId, teacherId, roomId });
    if (res?.ok) {
      setMode('details');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px] animate-fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-elevated animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 bg-slate-50 px-6 py-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-lg bg-navy-900 px-2.5 py-0.5 text-xs font-bold text-white">
                {entry.classId}
              </span>
              {entry.isLab && (
                <span className="inline-flex items-center gap-1 rounded-lg bg-indigo-100 px-2 py-0.5 text-xs font-semibold text-indigo-700">
                  <FlaskConical className="h-3 w-3" />
                  Laboratory
                </span>
              )}
              {entry.unresolvable && (
                <span className="inline-flex items-center gap-1 rounded-lg bg-rose-100 px-2 py-0.5 text-xs font-bold text-rose-700">
                  <XCircle className="h-3 w-3" />
                  Cannot Reschedule
                </span>
              )}
            </div>
            <h3 className="mt-2 text-lg font-bold text-slate-900">
              {entry.subjectId} — {subject?.name}
            </h3>
            <p className="text-xs font-medium text-slate-500">
              Time: {entry.start} – {entry.end} • {room?.name} ({room?.type}) • {teacher?.name}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-slate-100 bg-white px-6">
          <button
            type="button"
            onClick={() => setMode('details')}
            className={`inline-flex items-center gap-1.5 border-b-2 px-1 py-3 mr-5 text-xs font-bold transition ${
              mode === 'details'
                ? 'border-brand-600 text-brand-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <History className="h-3.5 w-3.5" />
            Status & History
          </button>
          <button
            type="button"
            onClick={() => setMode('edit')}
            className={`inline-flex items-center gap-1.5 border-b-2 px-1 py-3 text-xs font-bold transition ${
              mode === 'edit'
                ? 'border-brand-600 text-brand-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Pencil className="h-3.5 w-3.5" />
            Edit Class
          </button>
        </div>

        {/* Body */}
        <div className="max-h-[60vh] space-y-4 overflow-y-auto p-6">
          {mode === 'details' ? (
            history.length === 0 ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-sm text-emerald-900">
                <div className="flex items-center gap-2 font-bold">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  Valid Scheduled Session
                </div>
                <p className="mt-1 text-xs leading-relaxed text-emerald-800">
                  Passes all conflict, teacher qualification, classroom/laboratory type, and
                  explicit availability checks. Switch to <strong>Edit Class</strong> to modify
                  time, faculty, or room directly.
                </p>
              </div>
            ) : (
              history.map((item, idx) => (
                <div
                  key={`${entry.id}-${idx}`}
                  className={`rounded-xl border p-4 ${
                    item.changeType === 'unresolvable'
                      ? 'border-rose-200 bg-rose-50/70'
                      : 'border-amber-200 bg-amber-50/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-bold text-slate-900">
                      {item.changeType === 'unresolvable' ? (
                        <XCircle className="h-4 w-4 text-rose-600" />
                      ) : (
                        <RefreshCw className="h-4 w-4 text-amber-600" />
                      )}
                      Disruption #{idx + 1} {item.isRepair ? '(Repaired)' : ''}
                    </span>
                    <span className="text-slate-500">{item.disruptionTime}</span>
                  </div>

                  {item.changeType === 'unresolvable' ? (
                    <p className="mt-2 text-xs font-medium leading-relaxed text-rose-800">
                      {item.reason}
                    </p>
                  ) : (
                    <>
                      <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg bg-white p-3 text-xs shadow-sm">
                        <div className="text-slate-500">
                          <span className="font-semibold text-slate-700">Original:</span>{' '}
                          {item.original.start}–{item.original.end} • {item.originalTeacherName} •{' '}
                          {item.originalRoomName}
                        </div>
                        <ArrowRight className="h-3.5 w-3.5 text-brand-600" />
                        <div className="font-bold text-brand-700">
                          {item.proposed.start}–{item.proposed.end} • {item.proposedTeacherName} •{' '}
                          {item.proposedRoomName}
                        </div>
                      </div>
                      <p className="mt-2.5 text-xs leading-relaxed text-slate-700">
                        <span className="font-bold text-slate-900">Reason: </span>
                        {item.reason}
                      </p>
                    </>
                  )}
                </div>
              ))
            )
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-700">
                    Time Slot
                  </label>
                  <select
                    value={slotId}
                    onChange={(e) => setSlotId(e.target.value)}
                    className="cr-input py-2 text-xs font-semibold"
                  >
                    {TIME_SLOTS.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-700">
                    Teacher
                  </label>
                  <select
                    value={teacherId}
                    onChange={(e) => setTeacherId(e.target.value)}
                    className="cr-input py-2 text-xs font-semibold"
                  >
                    {TEACHERS.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-700">
                    Room / Laboratory
                  </label>
                  <select
                    value={roomId}
                    onChange={(e) => setRoomId(e.target.value)}
                    className="cr-input py-2 text-xs font-semibold"
                  >
                    {ROOMS.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} ({r.type})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Live deterministic validation feedback */}
              {liveValidation.valid ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 p-3.5 text-xs text-emerald-900">
                  <div className="flex items-center gap-2 font-bold">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    Valid Change — Zero Clashes & Availability Verified
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800">
                  <div className="flex items-center gap-2 font-bold">
                    <AlertTriangle className="h-4 w-4 text-rose-600" />
                    Blocked by Deterministic Validator
                  </div>
                  <ul className="mt-1.5 list-disc space-y-1 pl-5">
                    {liveValidation.violations.map((v, idx) => (
                      <li key={idx}>{v.message}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50 px-6 py-3.5">
          <button type="button" onClick={onClose} className="cr-btn-secondary py-2 text-xs">
            Close
          </button>
          {mode === 'edit' && (
            <button
              type="button"
              onClick={handleSave}
              disabled={!isDirty || !liveValidation.valid}
              className="cr-btn-primary py-2 text-xs"
            >
              <Save className="h-3.5 w-3.5" />
              Save Changes
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
