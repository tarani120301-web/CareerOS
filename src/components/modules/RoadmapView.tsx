import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  FolderGit2,
  GitBranch,
  ListChecks,
  Loader2,
  Lock,
  Map,
  RefreshCw,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { api } from '../../lib/api';
import { formatFriendlyError } from '../../lib/callGemini';
import { defaultRoleForBranch } from '../../lib/profileDefaults';
import type {
  CareerProfileGraphSnapshot,
  ModuleViewId,
  RoadmapMilestone,
} from '../../types/career';
import { AiBusyBanner } from '../AiBusyBanner';
import { EmptyStateCard } from '../EmptyStateCard';
import { MilestoneInspectorDrawer } from './roadmap/MilestoneInspectorDrawer';
import { computeMilestoneFlowStates, RoadmapFlowchart } from './roadmap/RoadmapFlowchart';

type RoadmapViewMode = 'flowchart' | 'timeline' | 'checklist';

interface RoadmapViewProps {
  graph: CareerProfileGraphSnapshot;
  onReplaceRoadmap: (
    targetRole: string,
    milestones: Array<{
      weekStart: number;
      weekEnd: number;
      title: string;
      moduleTag: string;
      linkedSkills: string[];
      estimatedHours: number;
      whyThisNow: string;
      status?: 'todo' | 'in_progress' | 'done';
    }>
  ) => Promise<void>;
  onToggleMilestone: (
    milestoneId: string,
    nextStatus: 'todo' | 'in_progress' | 'done'
  ) => Promise<void>;
  onEditMilestoneTitle: (milestone: RoadmapMilestone, newTitle: string) => Promise<void>;
  onNavigate?: (view: ModuleViewId) => void;
}

const CONFETTI_COLORS = ['#2563EB', '#10B981', '#6366F1', '#0D9488', '#F59E0B'];

export function RoadmapView({
  graph,
  onReplaceRoadmap,
  onToggleMilestone,
  onEditMilestoneTitle,
  onNavigate,
}: RoadmapViewProps) {
  const storageKey = `careeros_roadmap_view_${graph.profile.uid}`;
  const [viewMode, setViewMode] = useState<RoadmapViewMode>(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved === 'flowchart' || saved === 'timeline' || saved === 'checklist') {
        return saved;
      }
    } catch {
      // ignore storage failure
    }
    return 'flowchart';
  });

  const fallbackRole = graph.profile.targetRole || defaultRoleForBranch(graph.profile.branch);
  const [roleInput, setRoleInput] = useState(fallbackRole);
  const [horizonWeeks, setHorizonWeeks] = useState(8);
  const [loading, setLoading] = useState(false);
  const [replanning, setReplanning] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [lastAiAction, setLastAiAction] = useState<'generate' | 'replan' | null>(null);
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);
  const [adaptationNote, setAdaptationNote] = useState('');
  const [replanHighlights, setReplanHighlights] = useState<string[]>([]);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [celebrationMilestone, setCelebrationMilestone] = useState<RoadmapMilestone | null>(null);

  useEffect(() => {
    setRoleInput(graph.profile.targetRole || defaultRoleForBranch(graph.profile.branch));
  }, [graph.profile.targetRole, graph.profile.branch]);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, viewMode);
    } catch {
      // ignore storage failure
    }
  }, [storageKey, viewMode]);

  const sorted = useMemo(
    () => [...graph.milestones].sort((a, b) => a.order - b.order),
    [graph.milestones]
  );

  const flowNodes = useMemo(() => computeMilestoneFlowStates(sorted), [sorted]);
  const selectedNode = useMemo(
    () => flowNodes.find((n) => n.milestone.id === selectedNodeId) || null,
    [flowNodes, selectedNodeId]
  );

  const doneCount = sorted.filter((m) => m.status === 'done').length;
  const progressPct = sorted.length > 0 ? Math.round((doneCount / sorted.length) * 100) : 0;

  // Days left to target deadline
  const daysLeftInfo = useMemo(() => {
    if (!graph.profile.targetDeadline) {
      return {
        days: horizonWeeks * 7,
        label: `${horizonWeeks * 7} days (${horizonWeeks}w horizon)`,
        isBehind: false,
      };
    }
    const targetMs = new Date(graph.profile.targetDeadline).getTime();
    if (Number.isNaN(targetMs)) {
      return { days: null, label: graph.profile.targetDeadline, isBehind: false };
    }
    const diffDays = Math.ceil((targetMs - Date.now()) / (1000 * 60 * 60 * 24));
    if (diffDays < 0) {
      return {
        days: diffDays,
        label: `${Math.abs(diffDays)} days overdue`,
        isBehind: true,
      };
    }
    return {
      days: diffDays,
      label: `${diffDays} days left`,
      isBehind: diffDays < 21 && progressPct < 50,
    };
  }, [graph.profile.targetDeadline, horizonWeeks, progressPct]);

  const nextBestNode =
    flowNodes.find((n) => n.state === 'current') ||
    flowNodes.find((n) => n.state === 'upcoming') ||
    null;

  const maxWeek = Math.max(
    horizonWeeks,
    ...sorted.map((m) => m.weekEnd || 1)
  );

  async function generateRoadmap(bypassCache = false) {
    if (loading || replanning) return;
    setLoading(true);
    setError(null);
    setAiBusy(false);
    setLastAiAction('generate');
    setReplanHighlights([]);
    const resolvedRole = roleInput.trim() || fallbackRole;
    try {
      const res = await api.roadmap(
        {
          graph,
          targetRole: resolvedRole,
          hoursPerWeek: graph.profile.hoursPerWeek,
          horizonWeeks,
          previousRole: graph.profile.targetRole,
        },
        { bypassCache }
      );
      setAiBusy(Boolean(res._isSampleFallback));
      setAdaptationNote(res.adaptationSummary);
      await onReplaceRoadmap(resolvedRole, res.milestones);
    } catch (err) {
      setError(formatFriendlyError(err, 'Failed to generate roadmap. Please try again.'));
    } finally {
      setLoading(false);
    }
  }

  async function handleReplanWithAI(bypassCache = false) {
    if (loading || replanning) return;
    setReplanning(true);
    setError(null);
    setAiBusy(false);
    setLastAiAction('replan');
    const resolvedRole = roleInput.trim() || fallbackRole;
    try {
      const res = await api.roadmapReplan(
        {
          graph,
          targetRole: resolvedRole,
          hoursPerWeek: graph.profile.hoursPerWeek,
          horizonWeeks,
          daysLeft: daysLeftInfo.days,
          reason: daysLeftInfo.isBehind
            ? 'Target deadline is close or passed; compress and prioritize high-impact proof.'
            : 'Rebalance remaining milestones to match current pace and verified skills.',
        },
        { bypassCache }
      );
      setAiBusy(Boolean(res._isSampleFallback));
      setAdaptationNote(res.adaptationSummary);
      setReplanHighlights(res.changeHighlights || []);
      await onReplaceRoadmap(resolvedRole, res.milestones);
    } catch (err) {
      setError(formatFriendlyError(err, 'Failed to re-plan roadmap with AI. Please try again.'));
    } finally {
      setReplanning(false);
    }
  }

  async function handleStatusChange(
    milestoneId: string,
    nextStatus: 'todo' | 'in_progress' | 'done'
  ) {
    if (updatingStatusId) return;
    setUpdatingStatusId(milestoneId);
    try {
      await onToggleMilestone(milestoneId, nextStatus);
      if (nextStatus === 'done') {
        const completed = sorted.find((m) => m.id === milestoneId) || null;
        if (completed) {
          setCelebrationMilestone(completed);
        }
      }
    } catch (err) {
      setError(formatFriendlyError(err, 'Could not update milestone status.'));
    } finally {
      setUpdatingStatusId(null);
    }
  }

  async function handleRegenerate(e: React.FormEvent) {
    e.preventDefault();
    await generateRoadmap();
  }

  // Suggested project idea when a milestone completes
  const suggestedBuildProject = useMemo(() => {
    if (!celebrationMilestone) return null;
    const match = graph.projects.find((p) =>
      celebrationMilestone.linkedSkills.some((ls) =>
        p.techStack.some((t) => t.toLowerCase().includes(ls.toLowerCase()))
      )
    );
    if (match) {
      return {
        existing: true,
        title: match.title,
        reason: `Continue your active "${match.title}" build using ${celebrationMilestone.linkedSkills.join(', ') || 'this milestone'}.`,
      };
    }
    return {
      existing: false,
      title: `${celebrationMilestone.linkedSkills[0] || graph.profile.targetRole || 'Portfolio'} Mini-Project`,
      reason: `Turn "${celebrationMilestone.title}" into verified proof in 04. Build & Showcase.`,
    };
  }, [celebrationMilestone, graph.projects, graph.profile.targetRole]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">Module 02 · What&apos;s next?</p>
          <h1 className="text-2xl font-bold text-slate-900">Interactive Career Roadmap</h1>
        </div>

        {/* View Toggle: Flowchart / Timeline / Checklist */}
        <div
          className="inline-flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-xl"
          role="tablist"
          aria-label="Roadmap view switcher"
        >
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'flowchart'}
            onClick={() => setViewMode('flowchart')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
              viewMode === 'flowchart'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <GitBranch className="w-3.5 h-3.5" />
            <span>Flowchart</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'timeline'}
            onClick={() => setViewMode('timeline')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
              viewMode === 'timeline'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Timeline</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'checklist'}
            onClick={() => setViewMode('checklist')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
              viewMode === 'checklist'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ListChecks className="w-3.5 h-3.5" />
            <span>Checklist</span>
          </button>
        </div>
      </div>

      {/* Progress Bar + Days Left + Re-plan with AI */}
      {sorted.length > 0 && (
        <section className="grid lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs text-slate-500">Overall Roadmap Progress</p>
                <p className="text-lg font-bold font-mono tabular-nums text-slate-900">
                  {doneCount} / {sorted.length} milestones ({progressPct}%)
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-slate-500">Target Horizon</p>
                <p
                  className={`text-sm font-bold font-mono tabular-nums ${
                    daysLeftInfo.isBehind ? 'text-amber-700' : 'text-slate-900'
                  }`}
                >
                  {daysLeftInfo.label}
                </p>
              </div>
            </div>

            <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-indigo-600 via-blue-600 to-emerald-500 transition-all duration-500"
                style={{ width: `${Math.max(4, progressPct)}%` }}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <span className="text-xs text-slate-500">
                Paced for {graph.profile.hoursPerWeek} hrs/week
              </span>
              <button
                type="button"
                onClick={() => void handleReplanWithAI()}
                disabled={replanning || loading}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                {replanning ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Wand2 className="w-3.5 h-3.5" />
                )}
                <span>Re-plan with AI</span>
              </button>
            </div>
          </div>

          {/* What's Next Highlight Card */}
          <div className="lg:col-span-5 bg-white border border-blue-200 rounded-2xl p-5 flex flex-col justify-between gap-3">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-blue-700 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>What&apos;s Next</span>
              </p>
              {nextBestNode ? (
                <>
                  <h2 className="text-sm font-bold text-slate-900 leading-snug">
                    Step {nextBestNode.index + 1}: {nextBestNode.milestone.title}
                  </h2>
                  <p className="text-xs text-slate-600 line-clamp-2">
                    {nextBestNode.milestone.whyThisNow}
                  </p>
                </>
              ) : (
                <>
                  <h2 className="text-sm font-bold text-emerald-700">
                    All roadmap milestones completed!
                  </h2>
                  <p className="text-xs text-slate-600">
                    Compile your resume in 06. Identity or apply to grounded roles in 07. Jobs.
                  </p>
                </>
              )}
            </div>

            {nextBestNode && (
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setSelectedNodeId(nextBestNode.milestone.id)}
                  className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                >
                  Inspect Step
                </button>
                <button
                  type="button"
                  disabled={Boolean(updatingStatusId)}
                  onClick={() => void handleStatusChange(nextBestNode.milestone.id, 'done')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-60 rounded-lg transition-colors"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Mark Complete</span>
                </button>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Confetti Celebration + Build & Showcase Suggestion */}
      {celebrationMilestone && (
        <motion.div
          initial={{ opacity: 0, scale: 0.97, y: -6 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          className="relative overflow-hidden bg-emerald-50 border border-emerald-200 rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
        >
          {/* Animated celebratory particles */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            {Array.from({ length: 14 }).map((_, i) => (
              <motion.span
                key={i}
                initial={{
                  opacity: 1,
                  x: 40 + i * 55,
                  y: 60,
                  rotate: 0,
                  scale: 1,
                }}
                animate={{
                  opacity: 0,
                  y: -20 - (i % 4) * 18,
                  x: 30 + i * 55 + ((i % 2 === 0 ? 1 : -1) * 24),
                  rotate: (i % 2 === 0 ? 1 : -1) * 140,
                  scale: 0.6,
                }}
                transition={{ duration: 1.3, ease: 'easeOut', delay: (i % 5) * 0.04 }}
                style={{ backgroundColor: CONFETTI_COLORS[i % CONFETTI_COLORS.length] }}
                className="absolute w-2.5 h-2.5 rounded-sm"
              />
            ))}
          </div>

          <div className="relative z-10 space-y-1">
            <p className="text-xs font-semibold text-emerald-800 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Milestone Completed: {celebrationMilestone.title}</span>
            </p>
            {suggestedBuildProject && (
              <p className="text-xs text-emerald-900/90 flex items-center gap-1.5">
                <FolderGit2 className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                <span>
                  <span className="font-semibold">Next in 04. Build &amp; Showcase: </span>
                  {suggestedBuildProject.reason}
                </span>
              </p>
            )}
          </div>

          <div className="relative z-10 flex items-center gap-2 shrink-0">
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('build')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 transition-colors whitespace-nowrap"
              >
                <span>Open Build &amp; Showcase</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setCelebrationMilestone(null)}
              className="px-2.5 py-2 text-xs text-emerald-800 hover:text-emerald-950"
            >
              Dismiss
            </button>
          </div>
        </motion.div>
      )}

      {/* Goal Pivot & Horizon Controls */}
      <form
        onSubmit={handleRegenerate}
        className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-wrap items-end gap-4"
      >
        <label className="flex-1 min-w-[200px] space-y-1">
          <span className="text-xs font-medium text-slate-700">
            Target Role (change here to test Goal Pivot adaptation)
          </span>
          <input
            type="text"
            value={roleInput}
            onChange={(e) => setRoleInput(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </label>

        <label className="w-36 space-y-1">
          <span className="text-xs font-medium text-slate-700">Weeks Horizon</span>
          <select
            value={horizonWeeks}
            onChange={(e) => setHorizonWeeks(Number(e.target.value))}
            className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-200 rounded-lg"
          >
            <option value={4}>4 weeks</option>
            <option value={8}>8 weeks</option>
            <option value={12}>12 weeks</option>
          </select>
        </label>

        <button
          type="submit"
          disabled={loading || replanning}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
          <span>{graph.milestones.length ? 'Adapt / Regenerate Roadmap' : 'Generate Roadmap'}</span>
        </button>
      </form>

      <AiBusyBanner
        visible={aiBusy}
        loading={loading || replanning}
        onRetry={() => {
          if (lastAiAction === 'replan') {
            void handleReplanWithAI(true);
          } else {
            void generateRoadmap(true);
          }
        }}
      />

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
        </div>
      )}

      {adaptationNote && (
        <div className="bg-white border border-indigo-200 rounded-2xl p-4 space-y-2 text-sm text-slate-700">
          <p>
            <span className="font-semibold text-slate-900">Profile Graph Adaptation: </span>
            {adaptationNote}
          </p>
          {replanHighlights.length > 0 && (
            <ul className="list-disc pl-5 text-xs text-slate-600 space-y-1">
              {replanHighlights.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {sorted.length === 0 ? (
        <EmptyStateCard
          variant="roadmap"
          title={`No ${fallbackRole} milestones in your roadmap yet`}
          description={`Generate a time-boxed ${horizonWeeks}-week roadmap calibrated to your B.Tech ${graph.profile.branch} Year ${graph.profile.year} schedule (${graph.profile.hoursPerWeek} hrs/week) and auto-sync Identity.`}
          actionLabel={loading ? 'Generating Roadmap...' : `Generate ${fallbackRole} Roadmap`}
          onAction={() => {
            if (!loading && !replanning) void generateRoadmap();
          }}
          icon={Map}
        />
      ) : viewMode === 'flowchart' ? (
        <RoadmapFlowchart
          nodes={flowNodes}
          skills={graph.skills}
          targetRole={graph.profile.targetRole || roleInput}
          branch={graph.profile.branch}
          year={graph.profile.year}
          selectedId={selectedNodeId}
          onSelectMilestone={(id) => setSelectedNodeId(id)}
        />
      ) : viewMode === 'timeline' ? (
        /* Gantt-style Weekly Timeline View */
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              Weekly Gantt Timeline (Weeks 1–{maxWeek})
            </h2>
            <span className="text-xs text-slate-500">Click any bar to inspect details</span>
          </div>

          <div className="overflow-x-auto p-5">
            <div className="min-w-[680px] space-y-3">
              {/* Week Header Row */}
              <div
                className="grid gap-1 text-[11px] font-mono tabular-nums text-slate-500 pb-2 border-b border-slate-100"
                style={{
                  gridTemplateColumns: `210px repeat(${maxWeek}, minmax(0, 1fr))`,
                }}
              >
                <span className="font-sans font-semibold text-slate-700">Milestone</span>
                {Array.from({ length: maxWeek }).map((_, wIdx) => (
                  <span key={wIdx} className="text-center">
                    W{wIdx + 1}
                  </span>
                ))}
              </div>

              {flowNodes.map(({ milestone: m, index, state }) => {
                const startCol = Math.max(1, Math.min(maxWeek, m.weekStart));
                const endCol = Math.max(startCol, Math.min(maxWeek, m.weekEnd));
                const span = endCol - startCol + 1;

                const barColor =
                  state === 'completed'
                    ? 'bg-emerald-500 text-white'
                    : state === 'current'
                      ? 'bg-blue-600 text-white'
                      : state === 'locked'
                        ? 'bg-slate-200 text-slate-600 border border-dashed border-slate-400'
                        : 'bg-slate-700 text-white';

                return (
                  <div
                    key={m.id}
                    className="grid gap-1 items-center py-1"
                    style={{
                      gridTemplateColumns: `210px repeat(${maxWeek}, minmax(0, 1fr))`,
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedNodeId(m.id)}
                      className="text-left pr-3 truncate text-xs font-medium text-slate-800 hover:text-blue-700"
                    >
                      {index + 1}. {m.title}
                    </button>

                    <div
                      style={{
                        gridColumn: `${startCol + 1} / span ${span}`,
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedNodeId(m.id)}
                        title={`W${m.weekStart}–W${m.weekEnd} · ${m.estimatedHours}h · ${state}`}
                        className={`w-full px-2.5 py-1.5 rounded-lg text-[11px] font-semibold truncate text-left transition-opacity hover:opacity-90 ${barColor}`}
                      >
                        {m.moduleTag} · {m.estimatedHours}h
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        /* Classic Checklist View with Cross-Module Chips */
        <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
          {flowNodes.map(({ milestone: m, index, state }) => {
            const nextStatus: 'todo' | 'in_progress' | 'done' =
              m.status === 'todo' ? 'in_progress' : m.status === 'in_progress' ? 'done' : 'todo';
            return (
              <div key={m.id} className="p-5 flex flex-col sm:flex-row sm:items-start gap-4">
                <button
                  type="button"
                  onClick={() => void handleStatusChange(m.id, nextStatus)}
                  disabled={state === 'locked' || Boolean(updatingStatusId)}
                  title={state === 'locked' ? 'Complete prerequisite first' : 'Cycle milestone status'}
                  className="mt-0.5 text-slate-400 hover:text-blue-600 shrink-0 disabled:opacity-50"
                >
                  {state === 'completed' ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                  ) : state === 'current' ? (
                    <Clock className="w-5 h-5 text-blue-600" />
                  ) : state === 'locked' ? (
                    <Lock className="w-5 h-5 text-slate-400" />
                  ) : (
                    <Circle className="w-5 h-5" />
                  )}
                </button>

                <div className="flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono tabular-nums">
                      Step {index + 1} · Week {m.weekStart}–{m.weekEnd}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">{m.moduleTag}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{m.estimatedHours} hrs</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        state === 'completed'
                          ? 'text-emerald-700 font-medium'
                          : state === 'current'
                            ? 'text-blue-700 font-medium'
                            : state === 'locked'
                              ? 'text-slate-500 font-medium'
                              : 'text-slate-500'
                      }
                    >
                      {state === 'completed'
                        ? 'Completed'
                        : state === 'current'
                          ? 'Current'
                          : state === 'locked'
                            ? 'Locked'
                            : 'Upcoming'}
                    </span>
                  </div>

                  {editingId === m.id ? (
                    <div className="flex items-center gap-2 pt-1">
                      <input
                        type="text"
                        value={editDraft}
                        onChange={(e) => setEditDraft(e.target.value)}
                        className="flex-1 px-2.5 py-1 text-sm border border-slate-300 rounded-md"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          await onEditMilestoneTitle(m, editDraft);
                          setEditingId(null);
                        }}
                        className="px-2.5 py-1 text-xs font-semibold bg-blue-600 text-white rounded-md"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="px-2.5 py-1 text-xs text-slate-600"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-start justify-between gap-4">
                      <button
                        type="button"
                        onClick={() => setSelectedNodeId(m.id)}
                        className={`text-left text-sm font-semibold hover:text-blue-700 ${
                          m.status === 'done' ? 'line-through text-slate-400' : 'text-slate-900'
                        }`}
                      >
                        {m.title}
                      </button>
                      <div className="flex items-center gap-3 shrink-0">
                        <button
                          type="button"
                          onClick={() => setSelectedNodeId(m.id)}
                          className="text-xs font-medium text-blue-600 hover:underline whitespace-nowrap"
                        >
                          Inspect
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(m.id);
                            setEditDraft(m.title);
                          }}
                          className="text-xs text-slate-400 hover:text-slate-700 whitespace-nowrap"
                        >
                          Edit
                        </button>
                      </div>
                    </div>
                  )}

                  <p className="text-xs text-slate-600">
                    <span className="font-medium text-slate-800">Why now: </span>
                    {m.whyThisNow}
                  </p>
                  {m.linkedSkills.length > 0 && (
                    <p className="text-xs text-indigo-700">
                      Linked to Learn: {m.linkedSkills.join(' · ')}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Milestone Inspector Side Panel */}
      <MilestoneInspectorDrawer
        node={selectedNode}
        allNodes={flowNodes}
        skills={graph.skills}
        projects={graph.projects}
        onClose={() => setSelectedNodeId(null)}
        onSelectNodeId={(id) => setSelectedNodeId(id)}
        onToggleStatus={handleStatusChange}
        onEditTitle={onEditMilestoneTitle}
        onNavigate={(view) => {
          if (onNavigate) onNavigate(view);
        }}
      />
    </div>
  );
}
