import { useState } from 'react';
import { Users, DoorOpen, FlaskConical, CheckCircle2, AlertTriangle, XCircle } from 'lucide-react';
import {
  TEACHERS,
  ROOMS,
  TIME_SLOTS,
  DAY_INFO,
  getTeacherFreeSlots,
  getRoomFreeSlots,
} from '../data/sampleData.js';
import { intervalsOverlap, isLaboratoryRoom } from '../engine/validator.js';

export default function ResourcesView({ timetable, activeConstraints }) {
  const [tab, setTab] = useState('teachers');

  const getResourceConstraints = (type, id) =>
    activeConstraints.filter((c) => c.resourceType === type && c.resourceId === id);

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Sub-navigation */}
      <div className="cr-card flex flex-wrap items-center justify-between gap-3 p-4 sm:px-5">
        <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
          <button
            type="button"
            onClick={() => setTab('teachers')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition ${
              tab === 'teachers'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            <Users className="h-4 w-4" />
            Faculty ({TEACHERS.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('rooms')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition ${
              tab === 'rooms'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            <DoorOpen className="h-4 w-4" />
            Classrooms & Labs ({ROOMS.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-[11px] font-medium text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded bg-emerald-100 ring-1 ring-emerald-300" />
            Explicitly Free
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded bg-brand-100 ring-1 ring-brand-300" />
            Scheduled
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded bg-slate-100 ring-1 ring-slate-300" />
            Not Listed Free
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded bg-rose-100 ring-1 ring-rose-300" />
            Disrupted
          </span>
        </div>
      </div>

      {tab === 'teachers' ? (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {TEACHERS.map((teacher) => {
            const assigned = timetable.filter(
              (e) => !e.unresolvable && e.teacherId === teacher.id
            );
            const freeSlots = getTeacherFreeSlots(teacher.id);
            const constraints = getResourceConstraints('teacher', teacher.id);
            const fullDayOff = constraints.some(
              (c) => c.start <= DAY_INFO.startTime && c.end >= DAY_INFO.endTime
            );
            const loadPct = Math.min(100, Math.round((assigned.length / teacher.maxDailyClasses) * 100));

            return (
              <div key={teacher.id} className="cr-card p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-bold text-slate-900">{teacher.name}</h3>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-500">
                        {teacher.id}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      {freeSlots.length > 0
                        ? `Explicitly free: ${TIME_SLOTS.filter((s) => freeSlots.includes(s.id))
                            .map((s) => s.short)
                            .join(', ')}`
                        : 'No extra free slots listed'}
                    </p>
                  </div>

                  {fullDayOff ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-bold text-rose-700">
                      <XCircle className="h-3.5 w-3.5" />
                      On Leave Today
                    </span>
                  ) : constraints.length > 0 ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      Partial Leave
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Active
                    </span>
                  )}
                </div>

                {/* Subjects */}
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {teacher.subjects.map((sub) => (
                    <span
                      key={sub}
                      className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                        sub.includes('Lab')
                          ? 'bg-indigo-50 text-indigo-700'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {sub}
                    </span>
                  ))}
                </div>

                {/* Daily Load Bar */}
                <div className="mt-4">
                  <div className="mb-1 flex items-center justify-between text-[11px] font-medium text-slate-500">
                    <span>Scheduled Load</span>
                    <span className="font-bold text-slate-800">
                      {assigned.length} / {teacher.maxDailyClasses} classes
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full transition-all ${
                        loadPct >= 100 ? 'bg-rose-500' : loadPct >= 80 ? 'bg-amber-500' : 'bg-brand-600'
                      }`}
                      style={{ width: `${loadPct}%` }}
                    />
                  </div>
                </div>

                {/* Slot Strip (strict separation of free vs scheduled vs unstated) */}
                <div className="mt-4 grid grid-cols-3 gap-2">
                  {TIME_SLOTS.map((slot) => {
                    const disrupted = constraints.some((c) =>
                      intervalsOverlap(slot.start, slot.end, c.start, c.end)
                    );
                    const busy = assigned.find((e) => e.slotId === slot.id);
                    const explicitlyFree = freeSlots.includes(slot.id);

                    const style = disrupted
                      ? 'bg-rose-50 text-rose-700 ring-rose-200'
                      : busy
                        ? 'bg-brand-50 text-brand-800 ring-brand-200'
                        : explicitlyFree
                          ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                          : 'bg-slate-50 text-slate-400 ring-slate-200';

                    const label = disrupted
                      ? 'UNAVAILABLE'
                      : busy
                        ? `${busy.classId} ${busy.subjectId}`
                        : explicitlyFree
                          ? 'FREE'
                          : 'NOT LISTED';

                    return (
                      <div
                        key={slot.id}
                        className={`rounded-lg px-2 py-2.5 text-center text-[11px] font-semibold ring-1 ${style}`}
                      >
                        <div>{slot.short}</div>
                        <div className="mt-0.5 truncate text-[10px] font-bold">{label}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {ROOMS.map((room) => {
            const booked = timetable.filter((e) => !e.unresolvable && e.roomId === room.id);
            const freeSlots = getRoomFreeSlots(room.id);
            const constraints = getResourceConstraints('room', room.id);
            const fullDayDown = constraints.some(
              (c) => c.start <= DAY_INFO.startTime && c.end >= DAY_INFO.endTime
            );
            const isLab = isLaboratoryRoom(room);

            return (
              <div key={room.id} className="cr-card p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-bold text-slate-900">{room.name}</h3>
                      {isLab ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                          <FlaskConical className="h-3 w-3" />
                          Laboratory
                        </span>
                      ) : (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                          Classroom
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {freeSlots.length > 0
                        ? `Explicitly free: ${TIME_SLOTS.filter((s) => freeSlots.includes(s.id))
                            .map((s) => s.short)
                            .join(', ')}`
                        : 'No extra free slots listed'}{' '}
                      • {room.capacity} seats
                    </p>
                  </div>

                  {fullDayDown ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-bold text-rose-700">
                      <XCircle className="h-3.5 w-3.5" />
                      Offline Today
                    </span>
                  ) : constraints.length > 0 ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      Restricted
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Operational
                    </span>
                  )}
                </div>

                {room.software?.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {room.software.map((sw) => (
                      <span
                        key={sw}
                        className="rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700"
                      >
                        {sw}
                      </span>
                    ))}
                  </div>
                )}

                <div className="mt-4 grid grid-cols-3 gap-2">
                  {TIME_SLOTS.map((slot) => {
                    const disrupted = constraints.some((c) =>
                      intervalsOverlap(slot.start, slot.end, c.start, c.end)
                    );
                    const busy = booked.find((e) => e.slotId === slot.id);
                    const explicitlyFree = freeSlots.includes(slot.id);

                    const style = disrupted
                      ? 'bg-rose-50 text-rose-700 ring-rose-200'
                      : busy
                        ? 'bg-brand-50 text-brand-800 ring-brand-200'
                        : explicitlyFree
                          ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                          : 'bg-slate-50 text-slate-400 ring-slate-200';

                    const label = disrupted
                      ? 'DOWN'
                      : busy
                        ? `${busy.classId} ${busy.subjectId}`
                        : explicitlyFree
                          ? 'FREE'
                          : 'NOT LISTED';

                    return (
                      <div
                        key={slot.id}
                        className={`rounded-lg px-2 py-2.5 text-center text-[11px] font-semibold ring-1 ${style}`}
                      >
                        <div>{slot.short}</div>
                        <div className="mt-0.5 truncate text-[10px] font-bold">{label}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
