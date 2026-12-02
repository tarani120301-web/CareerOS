import { CheckCircle2, Circle, Clock, Loader2, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { api } from '../../lib/api';
import type { CareerProfileGraphSnapshot, RoadmapMilestone } from '../../types/career';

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
    }>
  ) => Promise<void>;
  onToggleMilestone: (milestoneId: string, nextStatus: 'todo' | 'in_progress' | 'done') => Promise<void>;
  onEditMilestoneTitle: (milestone: RoadmapMilestone, newTitle: string) => Promise<void>;
}

export function RoadmapView({
  graph,
  onReplaceRoadmap,
  onToggleMilestone,
  onEditMilestoneTitle,
}: RoadmapViewProps) {
  const [roleInput, setRoleInput] = useState(graph.profile.targetRole || 'Data Analyst');
  const [horizonWeeks, setHorizonWeeks] = useState(8);
  const [loading, setLoading] = useState(false);
  const [adaptationNote, setAdaptationNote] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [error, setError] = useState<string | null>(null);

  const sorted = [...graph.milestones].sort((a, b) => a.order - b.order);

  async function handleRegenerate(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await api.roadmap({
        graph,
        targetRole: roleInput.trim() || 'Data Analyst',
        hoursPerWeek: graph.profile.hoursPerWeek,
        horizonWeeks,
        previousRole: graph.profile.targetRole,
      });
      setAdaptationNote(res.adaptationSummary);
      await onReplaceRoadmap(roleInput.trim() || 'Data Analyst', res.milestones);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate roadmap.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-slate-500">Module 02 · What&apos;s next?</p>
        <h1 className="text-2xl font-bold text-slate-900">Time-Boxed Career Roadmap</h1>
      </div>

      <form
        onSubmit={handleRegenerate}
        className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-end gap-4"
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
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
          <span>{graph.milestones.length ? 'Adapt / Regenerate Roadmap' : 'Generate Roadmap'}</span>
        </button>
      </form>

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
        </div>
      )}

      {adaptationNote && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 text-sm text-slate-700">
          <span className="font-semibold text-slate-900">Profile Graph Adaptation: </span>
          {adaptationNote}
        </div>
      )}

      {sorted.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-2">
          <p className="text-sm font-medium text-slate-900">No milestones in your roadmap yet.</p>
          <p className="text-xs text-slate-500">
            Choose a role in 01. Discover or click &quot;Generate Roadmap&quot; above.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
          {sorted.map((m) => {
            const nextStatus: 'todo' | 'in_progress' | 'done' =
              m.status === 'todo' ? 'in_progress' : m.status === 'in_progress' ? 'done' : 'todo';
            return (
              <div key={m.id} className="p-5 flex flex-col sm:flex-row sm:items-start gap-4">
                <button
                  onClick={() => onToggleMilestone(m.id, nextStatus)}
                  title="Cycle milestone status"
                  className="mt-0.5 text-slate-400 hover:text-blue-600 shrink-0"
                >
                  {m.status === 'done' ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                  ) : m.status === 'in_progress' ? (
                    <Clock className="w-5 h-5 text-amber-600" />
                  ) : (
                    <Circle className="w-5 h-5" />
                  )}
                </button>

                <div className="flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono tabular-nums">
                      Week {m.weekStart}–{m.weekEnd}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">{m.moduleTag}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{m.estimatedHours} hrs</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        m.status === 'done'
                          ? 'text-emerald-700 font-medium'
                          : m.status === 'in_progress'
                            ? 'text-amber-700 font-medium'
                            : 'text-slate-500'
                      }
                    >
                      {m.status === 'done'
                        ? 'Completed'
                        : m.status === 'in_progress'
                          ? 'In Progress'
                          : 'Planned'}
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
                        onClick={async () => {
                          await onEditMilestoneTitle(m, editDraft);
                          setEditingId(null);
                        }}
                        className="px-2.5 py-1 text-xs font-semibold bg-blue-600 text-white rounded-md"
                      >
                        Save
                      </button>
                      <button
                        onClick={() => setEditingId(null)}
                        className="px-2.5 py-1 text-xs text-slate-600"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-start justify-between gap-4">
                      <h3
                        className={`text-sm font-semibold ${
                          m.status === 'done' ? 'line-through text-slate-400' : 'text-slate-900'
                        }`}
                      >
                        {m.title}
                      </h3>
                      <button
                        onClick={() => {
                          setEditingId(m.id);
                          setEditDraft(m.title);
                        }}
                        className="text-xs text-slate-400 hover:text-slate-700 whitespace-nowrap"
                      >
                        Edit
                      </button>
                    </div>
                  )}

                  <p className="text-xs text-slate-600">
                    <span className="font-medium text-slate-800">Why now: </span>
                    {m.whyThisNow}
                  </p>
                  {m.linkedSkills.length > 0 && (
                    <p className="text-xs text-slate-500">
                      Skills: {m.linkedSkills.join(' · ')}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
