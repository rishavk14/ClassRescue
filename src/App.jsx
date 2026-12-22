import { useMemo, useState, useCallback, useEffect } from 'react';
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
} from './data/sampleData.js';
import { validateTimetable } from './engine/validator.js';
import { generateNoticesForDisruption } from './engine/noticeGenerator.js';
import Sidebar from './components/Sidebar.jsx';
import Header from './components/Header.jsx';
import DashboardView from './components/DashboardView.jsx';
import TimetableView from './components/TimetableView.jsx';
import ReportDisruptionView from './components/ReportDisruptionView.jsx';
import ActivityLogView from './components/ActivityLogView.jsx';
import NotificationsView from './components/NotificationsView.jsx';
import ResourcesView from './components/ResourcesView.jsx';
import SolutionModal from './components/SolutionModal.jsx';
import Toast from './components/Toast.jsx';

const STORAGE_KEY = 'classrescue_state_v3';

function createInitialState() {
  return {
    timetable: INITIAL_TIMETABLE.map((e) => ({ ...e })),
    disruptions: [],
    activeConstraints: [],
    notices: [],
    modifiedClassIds: [],
    unsolvedClassIds: [],
  };
}

function loadSavedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed?.timetable) || parsed.timetable.length === 0) {
      return createInitialState();
    }
    return parsed;
  } catch {
    return createInitialState();
  }
}

export default function App() {
  const [state, setState] = useState(loadSavedState);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [prefillMessage, setPrefillMessage] = useState('');
  const [parserMode, setParserMode] = useState('fallback');
  const [inspectedEntry, setInspectedEntry] = useState(null);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  const modifiedClassIdSet = useMemo(
    () => new Set(state.modifiedClassIds),
    [state.modifiedClassIds]
  );

  const unsolvedClassIdSet = useMemo(
    () => new Set(state.unsolvedClassIds),
    [state.unsolvedClassIds]
  );

  const validation = useMemo(
    () =>
      validateTimetable(state.timetable, {
        teachers: TEACHERS,
        rooms: ROOMS,
        subjects: SUBJECTS,
        classes: STUDENT_CLASSES,
        constraints: state.activeConstraints,
        teacherAvailability: TEACHER_AVAILABILITY,
        roomAvailability: ROOM_AVAILABILITY,
        originalTimetable: INITIAL_TIMETABLE,
      }),
    [state.timetable, state.activeConstraints]
  );

  const changeHistoryByEntry = useMemo(() => {
    const map = {};
    for (const d of state.disruptions) {
      for (const chg of d.changes) {
        if (!map[chg.entryId]) map[chg.entryId] = [];
        map[chg.entryId].push({
          ...chg,
          disruptionId: d.id,
          disruptionMessage: d.message,
          disruptionTime: d.timestamp,
        });
      }
    }
    return map;
  }, [state.disruptions]);

  const showToast = useCallback((type, title, message) => {
    setToast({ type, title, message, key: Date.now() });
  }, []);

  const handleSelectExample = useCallback((text) => {
    setPrefillMessage(text);
    setActiveTab('report');
  }, []);

  const handleApplySolution = useCallback(
    ({ message, parsed, parserSource, proposal }) => {
      if (!proposal?.canApply || !proposal.validation?.valid) {
        showToast('error', 'Cannot Apply', 'Solution failed deterministic conflict validation.');
        return;
      }

      const timestamp = new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });

      const snapshotBefore = state.timetable.map((e) => ({ ...e }));

      const disruptionRecord = {
        id: proposal.newConstraint.id,
        message,
        parsed,
        parserSource,
        timestamp,
        affectedCount: proposal.affectedCount,
        resolvedCount: proposal.resolvedCount,
        unsolvedCount: proposal.unsolvedCount,
        changes: proposal.changes,
        preservedChanges: proposal.preservedChanges,
        previousState: {
          timetable: snapshotBefore,
          activeConstraints: state.activeConstraints,
          modifiedClassIds: state.modifiedClassIds,
          unsolvedClassIds: state.unsolvedClassIds,
          notices: state.notices,
        },
      };

      const nextModified = new Set(state.modifiedClassIds);
      const nextUnsolved = new Set(state.unsolvedClassIds);

      for (const chg of proposal.changes) {
        if (chg.changeType === 'unresolvable') {
          nextUnsolved.add(chg.entryId);
          nextModified.delete(chg.entryId);
        } else {
          nextModified.add(chg.entryId);
          nextUnsolved.delete(chg.entryId);
        }
      }

      const generatedNotices = generateNoticesForDisruption(
        disruptionRecord,
        proposal.proposedTimetable,
        { teachers: TEACHERS, rooms: ROOMS }
      );

      setState((prev) => {
        // Keep only the latest validated notice per affected class entry
        const updatedEntryIds = new Set(generatedNotices.map((n) => n.entryId));
        const keptNotices = prev.notices.filter((n) => !updatedEntryIds.has(n.entryId));
        return {
          timetable: proposal.proposedTimetable,
          disruptions: [...prev.disruptions, disruptionRecord],
          activeConstraints: [...prev.activeConstraints, proposal.newConstraint],
          notices: [...keptNotices, ...generatedNotices],
          modifiedClassIds: Array.from(nextModified),
          unsolvedClassIds: Array.from(nextUnsolved),
        };
      });

      setActiveTab('timetable');

      if (proposal.unsolvedCount > 0) {
        showToast(
          'warning',
          'Applied With Unresolvable Alert',
          `${proposal.resolvedCount} rescued, ${proposal.unsolvedCount} could not be rescheduled. Notices generated.`
        );
      } else {
        showToast(
          'success',
          'Timetable Updated Safely',
          `${proposal.resolvedCount} class(es) rescheduled with zero conflicts. ${generatedNotices.length} student notice(s) ready.`
        );
      }
    },
    [state, showToast]
  );

  const handleUndoLast = useCallback(() => {
    setState((prev) => {
      if (prev.disruptions.length === 0) return prev;
      const last = prev.disruptions[prev.disruptions.length - 1];
      if (!last.previousState) return createInitialState();
      return {
        timetable: last.previousState.timetable,
        activeConstraints: last.previousState.activeConstraints,
        modifiedClassIds: last.previousState.modifiedClassIds,
        unsolvedClassIds: last.previousState.unsolvedClassIds,
        notices: last.previousState.notices,
        disruptions: prev.disruptions.slice(0, -1),
      };
    });
    showToast('info', 'Disruption Undone', 'Restored timetable state prior to the last disruption.');
  }, [showToast]);

  const handleUpdateEntry = useCallback(
    (entryId, patch) => {
      const targetSlot = TIME_SLOTS.find((s) => s.id === patch.slotId);
      if (!targetSlot) return { ok: false, error: 'Invalid time slot selected.' };

      const existing = state.timetable.find((e) => e.id === entryId);
      if (!existing) return { ok: false, error: 'Class not found.' };

      const updatedEntry = {
        ...existing,
        slotId: targetSlot.id,
        start: targetSlot.start,
        end: targetSlot.end,
        teacherId: patch.teacherId,
        roomId: patch.roomId,
        unresolvable: false,
        unresolvableReason: null,
      };

      const candidateTimetable = state.timetable.map((e) =>
        e.id === entryId ? updatedEntry : e
      );

      const check = validateTimetable(candidateTimetable, {
        teachers: TEACHERS,
        rooms: ROOMS,
        subjects: SUBJECTS,
        classes: STUDENT_CLASSES,
        constraints: state.activeConstraints,
        teacherAvailability: TEACHER_AVAILABILITY,
        roomAvailability: ROOM_AVAILABILITY,
        originalTimetable: INITIAL_TIMETABLE,
      });

      if (!check.valid) {
        return { ok: false, violations: check.violations };
      }

      const nextModified = new Set(state.modifiedClassIds);
      nextModified.add(entryId);
      const nextUnsolved = new Set(state.unsolvedClassIds);
      nextUnsolved.delete(entryId);

      setState((prev) => {
        // Regenerate notice for this manually edited class so notices always reflect final validated state
        const editNotice = generateNoticesForDisruption(
          {
            id: `EDIT-${Date.now()}`,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            changes: [
              {
                entryId,
                changeType:
                  updatedEntry.slotId !== existing.slotId
                    ? updatedEntry.roomId !== existing.roomId
                      ? 'slot_and_room_swap'
                      : 'slot_and_teacher_swap'
                    : updatedEntry.teacherId !== existing.teacherId
                      ? 'teacher_swap'
                      : 'room_swap',
                original: existing,
                proposed: updatedEntry,
                originalTeacherName: getTeacherById(existing.teacherId)?.name || existing.teacherId,
                proposedTeacherName: getTeacherById(updatedEntry.teacherId)?.name || updatedEntry.teacherId,
                originalRoomName: getRoomById(existing.roomId)?.name || existing.roomId,
                proposedRoomName: getRoomById(updatedEntry.roomId)?.name || updatedEntry.roomId,
              },
            ],
          },
          candidateTimetable,
          { teachers: TEACHERS, rooms: ROOMS }
        );
        const kept = prev.notices.filter((n) => n.entryId !== entryId);
        return {
          ...prev,
          timetable: candidateTimetable,
          notices: [...kept, ...editNotice],
          modifiedClassIds: Array.from(nextModified),
          unsolvedClassIds: Array.from(nextUnsolved),
        };
      });

      setInspectedEntry(updatedEntry);
      showToast(
        'success',
        'Class Updated',
        `${updatedEntry.classId} ${updatedEntry.subjectId} updated to ${targetSlot.short} • ${
          getTeacherById(updatedEntry.teacherId)?.name || updatedEntry.teacherId
        } • ${getRoomById(updatedEntry.roomId)?.name || updatedEntry.roomId}.`
      );
      return { ok: true };
    },
    [state, showToast]
  );

  const handleClearNotice = useCallback(
    (noticeId) => {
      setState((prev) => ({
        ...prev,
        notices: prev.notices.filter((n) => n.id !== noticeId),
      }));
      showToast('info', 'Notice Cleared', 'Removed the student notice card.');
    },
    [showToast]
  );

  const handleClearAllNotices = useCallback(() => {
    setState((prev) => ({
      ...prev,
      notices: [],
    }));
    showToast('info', 'All Notices Cleared', 'Cleared all generated student notices.');
  }, [showToast]);

  const handleResetDemo = useCallback(() => {
    setState(createInitialState());
    setInspectedEntry(null);
    setActiveTab('dashboard');
    showToast('info', 'Timetable Reset', 'Restored to the original clash-free timetable.');
  }, [showToast]);

  const clearPrefill = useCallback(() => setPrefillMessage(''), []);

  return (
    <div className="flex min-h-screen bg-[#f4f6fa] text-slate-900">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        modifiedCount={modifiedClassIdSet.size}
        unsolvedCount={unsolvedClassIdSet.size}
        noticeCount={state.notices.length}
        validationOk={validation.valid}
        onResetDemo={handleResetDemo}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          activeTab={activeTab}
          onOpenSidebar={() => setSidebarOpen(true)}
          onQuickReport={() => setActiveTab('report')}
          validationOk={validation.valid}
          conflictCount={validation.violations.length}
          parserMode={parserMode}
        />

        <main className="mx-auto w-full max-w-[1400px] flex-1 p-4 sm:p-6 lg:p-8">
          {activeTab === 'dashboard' && (
            <DashboardView
              timetable={state.timetable}
              disruptions={state.disruptions}
              activeConstraints={state.activeConstraints}
              modifiedClassIds={modifiedClassIdSet}
              unsolvedClassIds={unsolvedClassIdSet}
              notices={state.notices}
              onNavigate={setActiveTab}
              onSelectExample={handleSelectExample}
              onInspectEntry={setInspectedEntry}
              onParserModeDetected={setParserMode}
              onApplySolution={handleApplySolution}
              onClearNotice={handleClearNotice}
              onCopySuccess={(msg) => showToast('success', 'Copied to Clipboard', msg)}
            />
          )}

          {activeTab === 'timetable' && (
            <TimetableView
              timetable={state.timetable}
              modifiedClassIds={modifiedClassIdSet}
              unsolvedClassIds={unsolvedClassIdSet}
              changeHistoryByEntry={changeHistoryByEntry}
              onInspectEntry={setInspectedEntry}
              onResetOriginal={handleResetDemo}
              validation={validation}
            />
          )}

          {activeTab === 'report' && (
            <ReportDisruptionView
              timetable={state.timetable}
              activeConstraints={state.activeConstraints}
              modifiedClassIds={modifiedClassIdSet}
              initialMessage={prefillMessage}
              onClearInitialMessage={clearPrefill}
              onParserModeDetected={setParserMode}
              onApplySolution={handleApplySolution}
            />
          )}

          {activeTab === 'activity' && (
            <ActivityLogView
              disruptions={state.disruptions}
              onUndoLast={handleUndoLast}
              onOpenNotices={() => setActiveTab('notifications')}
              onOpenTimetable={() => setActiveTab('timetable')}
              onReportNew={() => setActiveTab('report')}
            />
          )}

          {activeTab === 'notifications' && (
            <NotificationsView
              notices={state.notices}
              onCopySuccess={(msg) => showToast('success', 'Copied to Clipboard', msg)}
              onClearNotice={handleClearNotice}
              onClearAll={handleClearAllNotices}
              onReportNew={() => setActiveTab('report')}
            />
          )}

          {activeTab === 'resources' && (
            <ResourcesView
              timetable={state.timetable}
              activeConstraints={state.activeConstraints}
            />
          )}
        </main>
      </div>

      <SolutionModal
        entry={inspectedEntry}
        timetable={state.timetable}
        activeConstraints={state.activeConstraints}
        history={inspectedEntry ? changeHistoryByEntry[inspectedEntry.id] || [] : []}
        onSaveEdit={handleUpdateEntry}
        onClose={() => setInspectedEntry(null)}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
