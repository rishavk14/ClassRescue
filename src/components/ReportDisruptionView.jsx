import { useEffect, useState } from 'react';
import {
  Sparkles,
  Send,
  AlertTriangle,
  ArrowRight,
  HelpCircle,
  UserX,
  DoorClosed,
  Loader2,
  Lock,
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
  SAMPLE_PROMPTS,
} from '../data/sampleData.js';
import { analyzeDisruptionMessage } from '../services/disruptionParser.js';
import { solveDisruption } from '../engine/solver.js';
import SolutionReport from './SolutionReport.jsx';

export default function ReportDisruptionView({
  timetable,
  activeConstraints,
  modifiedClassIds,
  initialMessage = '',
  onClearInitialMessage,
  onParserModeDetected,
  onApplySolution,
}) {
  const [message, setMessage] = useState(initialMessage);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState(null);
  const [proposal, setProposal] = useState(null);
  const [clarifyResource, setClarifyResource] = useState('');
  const [clarifyTime, setClarifyTime] = useState('');

  useEffect(() => {
    if (initialMessage) {
      setMessage(initialMessage);
      onClearInitialMessage?.();
    }
  }, [initialMessage, onClearInitialMessage]);

  const runAnalysisAndSolve = async (rawText) => {
    const text = (rawText ?? message).trim();
    if (!text) return;

    setIsAnalyzing(true);
    setProposal(null);
    setClarifyResource('');
    setClarifyTime('');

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

    setIsAnalyzing(false);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    runAnalysisAndSolve(message);
  };

  const handleClarifySubmit = () => {
    const partial = analysisResult?.partial || {};
    const resourceLabel = clarifyResource || partial.resourceName || '';
    const timeLabel =
      clarifyTime || (partial.start && partial.end ? `${partial.start} to ${partial.end}` : '');
    const combined = [resourceLabel, timeLabel ? `is unavailable ${timeLabel}` : 'is unavailable'].join(' ');
    setMessage(combined);
    runAnalysisAndSolve(combined);
  };

  const handleDiscard = () => {
    setAnalysisResult(null);
    setProposal(null);
  };

  const handleApply = () => {
    if (!proposal || !proposal.canApply) return;
    onApplySolution({
      message: proposal.newConstraint.message,
      parsed: analysisResult.parsed,
      parserSource: analysisResult.parserSource,
      proposal,
    });
    setMessage('');
    setAnalysisResult(null);
    setProposal(null);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Active Constraints Banner (Chained Disruption Context) */}
      {activeConstraints.length > 0 && (
        <div className="cr-card border-brand-200 bg-brand-50/70 p-4 sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-bold text-brand-900">
              <Lock className="h-4 w-4 text-brand-600" />
              Chained Disruption Mode Active ({activeConstraints.length} applied constraint
              {activeConstraints.length > 1 ? 's' : ''})
            </div>
            <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-brand-700 ring-1 ring-brand-200">
              Using Latest Updated Timetable
            </span>
          </div>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {activeConstraints.map((c) => (
              <span
                key={c.id}
                className="inline-flex items-center gap-1.5 rounded-lg border border-brand-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700"
              >
                {c.resourceType === 'teacher' ? (
                  <UserX className="h-3.5 w-3.5 text-rose-500" />
                ) : (
                  <DoorClosed className="h-3.5 w-3.5 text-amber-600" />
                )}
                <strong>{c.resourceName}</strong> unavailable {c.start}–{c.end}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Input Card */}
      <section className="cr-card p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 sm:text-lg">
              Describe the Disruption in Plain English
            </h2>
            <p className="mt-1 text-xs text-slate-500 sm:text-sm">
              Gemini extracts structured disruption details (never inventing missing fields). The
              deterministic JavaScript solver handles all replacements and clash checks.
            </p>
          </div>
          <span className="hidden items-center gap-1 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 sm:inline-flex">
            <Sparkles className="h-3.5 w-3.5" />
            /api/understand • Gemini
          </span>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <textarea
            rows={3}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder='Example: "Patil sir is on leave after 11" or "Lab 2 PCs are down today"'
            className="cr-input resize-none text-[15px] leading-relaxed"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-slate-400">Quick tests:</span>
              {SAMPLE_PROMPTS.map((sp) => (
                <button
                  key={sp.text}
                  type="button"
                  onClick={() => {
                    setMessage(sp.text);
                    runAnalysisAndSolve(sp.text);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
                >
                  <span>{sp.label}</span>
                  <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
                    {sp.tag}
                  </span>
                </button>
              ))}
            </div>

            <button
              type="submit"
              disabled={isAnalyzing || !message.trim()}
              className="cr-btn-primary shrink-0 px-5"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Analyzing...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  Analyze & Solve
                </>
              )}
            </button>
          </div>
        </form>
      </section>

      {/* API Error Warning Banner */}
      {analysisResult?.apiWarning && (
        <div className="cr-card border-rose-200 bg-rose-50/80 p-4 text-xs text-rose-800 animate-slide-up">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <div>
              <span className="font-bold">Gemini API Notice ({analysisResult.apiWarning.code}): </span>
              {analysisResult.apiWarning.message} Fell back safely to the local deterministic parser.
            </div>
          </div>
        </div>
      )}

      {/* Ambiguity / Clarification Required (Amber) */}
      {analysisResult?.needsClarification && (
        <section className="cr-card border-amber-300 bg-amber-50/80 p-5 sm:p-6 animate-slide-up">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
              <HelpCircle className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-bold text-slate-900">Clarification Required</h3>
                <span className="rounded-full bg-amber-200/80 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                  Missing: {(analysisResult.missingFields || []).join(', ')}
                </span>
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
                {analysisResult.clarificationQuestion}
              </p>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {analysisResult.missingFields?.includes('resource') && (
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                      Select affected teacher, classroom, or lab:
                    </label>
                    <select
                      value={clarifyResource}
                      onChange={(e) => setClarifyResource(e.target.value)}
                      className="cr-input py-2"
                    >
                      <option value="">Choose resource...</option>
                      <optgroup label="Teachers">
                        {TEACHERS.map((t) => (
                          <option key={t.id} value={t.name}>
                            {t.name}
                          </option>
                        ))}
                      </optgroup>
                      <optgroup label="Classrooms & Laboratories">
                        {ROOMS.map((r) => (
                          <option key={r.id} value={r.name}>
                            {r.name} ({r.type})
                          </option>
                        ))}
                      </optgroup>
                    </select>
                  </div>
                )}

                {analysisResult.missingFields?.includes('time') && (
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                      Select exact time window:
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { label: 'Today (10–1)', value: 'today' },
                        { label: 'After 11:00', value: 'after 11' },
                        { label: 'From 12:00', value: 'from 12' },
                        { label: '10:00 – 11:00', value: '10 to 11' },
                        { label: '11:00 – 12:00', value: '11 to 12' },
                      ].map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setClarifyTime(opt.value)}
                          className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                            clarifyTime === opt.value
                              ? 'border-brand-600 bg-brand-600 text-white'
                              : 'border-slate-300 bg-white text-slate-700 hover:border-brand-400'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {(clarifyResource || clarifyTime) && (
                <div className="mt-4 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleClarifySubmit}
                    className="cr-btn-primary py-2 text-xs"
                  >
                    Re-run With Details
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleDiscard}
                    className="cr-btn-secondary py-2 text-xs"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* 7-Section Color-Coded Solution Report */}
      <SolutionReport
        analysisResult={analysisResult}
        proposal={proposal}
        currentTimetable={timetable}
        previouslyModifiedIds={modifiedClassIds}
        onApply={handleApply}
        onDiscard={handleDiscard}
      />
    </div>
  );
}
