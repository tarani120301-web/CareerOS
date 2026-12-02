import { ArrowRight, CheckCircle2, Circle, FolderGit2, Link2, Loader2, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { api } from '../../lib/api';
import { formatFriendlyError } from '../../lib/callGemini';
import { defaultRoleForBranch } from '../../lib/profileDefaults';
import type {
  CareerProfileGraphSnapshot,
  ModuleViewId,
  PortfolioProject,
} from '../../types/career';
import { AiBusyBanner } from '../AiBusyBanner';
import { EmptyStateCard } from '../EmptyStateCard';

interface BuildShowcaseViewProps {
  graph: CareerProfileGraphSnapshot;
  onAddProject: (proj: {
    title: string;
    targetRole: string;
    problemStatement: string;
    techStack: string[];
    tasks: Array<{ id: string; label: string }>;
    rubric: string[];
    whyRecommended: string;
  }) => Promise<void>;
  onUpdateProject: (
    projectId: string,
    patch: {
      tasks: Array<{ id: string; label: string; done: boolean }>;
      status: 'planned' | 'in_progress' | 'completed';
      githubUrl: string;
      writeUpSummary: string;
      writeUpBullets: string[];
    }
  ) => Promise<void>;
  onNavigate?: (view: ModuleViewId) => void;
}

export function BuildShowcaseView({
  graph,
  onAddProject,
  onUpdateProject,
  onNavigate,
}: BuildShowcaseViewProps) {
  const [difficulty, setDifficulty] = useState('beginner');
  const [weekendCount, setWeekendCount] = useState(2);
  const [loading, setLoading] = useState(false);
  const [writingId, setWritingId] = useState<string | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [retryAiAction, setRetryAiAction] = useState<(() => void) | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function proposeProject(bypassCache = false) {
    if (loading || writingId) return;
    setLoading(true);
    setError(null);
    setAiBusy(false);
    setRetryAiAction(() => () => void proposeProject(true));
    try {
      const spec = await api.proposeProject({ graph, difficulty, weekendCount }, { bypassCache });
      setAiBusy(Boolean(spec._isSampleFallback));
      await onAddProject({
        ...spec,
        targetRole: graph.profile.targetRole || defaultRoleForBranch(graph.profile.branch),
      });
    } catch (err) {
      setError(formatFriendlyError(err, 'Failed to generate project spec. Please try again.'));
    } finally {
      setLoading(false);
    }
  }

  async function handlePropose(e: React.FormEvent) {
    e.preventDefault();
    await proposeProject();
  }

  async function handleToggleTask(proj: PortfolioProject, taskId: string) {
    const nextTasks = proj.tasks.map((t) => (t.id === taskId ? { ...t, done: !t.done } : t));
    const allDone = nextTasks.length > 0 && nextTasks.every((t) => t.done);
    await onUpdateProject(proj.id, {
      tasks: nextTasks,
      status: allDone ? 'completed' : 'in_progress',
      githubUrl: proj.githubUrl,
      writeUpSummary: proj.writeUpSummary,
      writeUpBullets: proj.writeUpBullets,
    });
  }

  async function handleGenerateWriteUp(proj: PortfolioProject, bypassCache = false) {
    if (loading || writingId) return;
    setWritingId(proj.id);
    setError(null);
    setAiBusy(false);
    setRetryAiAction(() => () => void handleGenerateWriteUp(proj, true));
    try {
      const completedTasks = proj.tasks.filter((t) => t.done).map((t) => t.label);
      const res = await api.projectWriteUp(
        {
          title: proj.title,
          targetRole: proj.targetRole,
          problemStatement: proj.problemStatement,
          techStack: proj.techStack,
          completedTasks: completedTasks.length > 0 ? completedTasks : proj.tasks.map((t) => t.label),
        },
        { bypassCache }
      );
      setAiBusy(Boolean(res._isSampleFallback));
      await onUpdateProject(proj.id, {
        tasks: proj.tasks,
        status: proj.tasks.every((t) => t.done) ? 'completed' : proj.status,
        githubUrl: proj.githubUrl,
        writeUpSummary: res.summary,
        writeUpBullets: res.impactBullets,
      });
    } catch (err) {
      setError(formatFriendlyError(err, 'Failed to generate write-up. Please try again.'));
    } finally {
      setWritingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-slate-500">Module 04 · What can I create?</p>
        <h1 className="text-2xl font-bold text-slate-900">Build & Showcase Portfolio Projects</h1>
      </div>

      <form
        onSubmit={handlePropose}
        className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-end gap-4"
      >
        <label className="w-44 space-y-1">
          <span className="text-xs font-medium text-slate-700">Skill Level</span>
          <select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
          >
            <option value="beginner">Beginner (Coursework only)</option>
            <option value="intermediate">Intermediate</option>
          </select>
        </label>

        <label className="w-40 space-y-1">
          <span className="text-xs font-medium text-slate-700">Weekend Scope</span>
          <select
            value={weekendCount}
            onChange={(e) => setWeekendCount(Number(e.target.value))}
            className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
          >
            <option value={1}>1 weekend sprint</option>
            <option value={2}>2 weekend sprint</option>
            <option value={3}>3 weekend sprint</option>
          </select>
        </label>

        <button
          type="submit"
          disabled={loading || Boolean(writingId)}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <FolderGit2 className="w-4 h-4" />}
          <span>Propose Scoped Project</span>
        </button>
      </form>

      <AiBusyBanner
        visible={aiBusy}
        loading={loading || Boolean(writingId)}
        onRetry={() => retryAiAction?.()}
      />

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
        </div>
      )}

      {graph.projects.length === 0 ? (
        <EmptyStateCard
          variant="build"
          title={`No ${graph.profile.targetRole || defaultRoleForBranch(graph.profile.branch)} projects yet`}
          description={`Generate a realistic ${weekendCount}-weekend project tailored to B.Tech ${graph.profile.branch} Year ${graph.profile.year} and your verified skills, complete with milestone tasks and a grading rubric.`}
          actionLabel={loading ? 'Generating Spec...' : 'Propose Scoped Project'}
          onAction={() => {
            if (!loading && !writingId) void proposeProject();
          }}
          icon={FolderGit2}
        />
      ) : (
        <div className="space-y-5">
          {graph.projects.map((proj) => {
            const doneCount = proj.tasks.filter((t) => t.done).length;
            return (
              <div
                key={proj.id}
                className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span>{proj.targetRole}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {doneCount}/{proj.tasks.length} tasks
                      </span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          proj.status === 'completed'
                            ? 'text-emerald-700 font-semibold'
                            : 'text-amber-700 font-semibold'
                        }
                      >
                        {proj.status === 'completed' ? 'Shipped' : 'In Progress'}
                      </span>
                    </div>
                    <h2 className="text-lg font-bold text-slate-900">{proj.title}</h2>
                    <p className="text-sm text-slate-600">{proj.problemStatement}</p>
                    <p className="text-xs text-slate-500">Stack: {proj.techStack.join(' · ')}</p>
                  </div>

                  <button
                    onClick={() => void handleGenerateWriteUp(proj)}
                    disabled={loading || Boolean(writingId)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap"
                  >
                    {writingId === proj.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    <span>Generate Portfolio Write-Up</span>
                  </button>
                </div>

                <div className="space-y-2">
                  <p className="text-xs text-slate-600">
                    <span className="font-semibold text-slate-800">Why recommended: </span>
                    {proj.whyRecommended}
                  </p>
                  {(() => {
                    const sortedMs = [...graph.milestones].sort((a, b) => a.order - b.order);
                    const linkedSteps = sortedMs
                      .map((m, idx) => ({ m, stepNum: idx + 1 }))
                      .filter(({ m }) => {
                        if (m.moduleTag === 'build') return true;
                        const techLower = proj.techStack.map((t) => t.toLowerCase());
                        return m.linkedSkills.some((ls) =>
                          techLower.some(
                            (tl) => tl.includes(ls.toLowerCase()) || ls.toLowerCase().includes(tl)
                          )
                        );
                      });
                    if (linkedSteps.length === 0) return null;
                    return (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {linkedSteps.slice(0, 2).map(({ m, stepNum }) => (
                          <span
                            key={m.id}
                            className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium bg-indigo-50 text-indigo-700 border border-indigo-200 rounded-md"
                          >
                            <Link2 className="w-3 h-3" />
                            <span>
                              Linked to Roadmap Step {stepNum}: {m.title}
                            </span>
                          </span>
                        ))}
                      </div>
                    );
                  })()}
                </div>

                <div className="grid md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <h3 className="text-xs font-semibold text-slate-800">Milestone Checklist</h3>
                    <div className="space-y-2">
                      {proj.tasks.map((t) => (
                        <button
                          key={t.id}
                          onClick={() => handleToggleTask(proj, t.id)}
                          className="w-full flex items-start gap-2.5 text-left text-xs text-slate-700 hover:text-slate-900"
                        >
                          {t.done ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                          ) : (
                            <Circle className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                          )}
                          <span className={t.done ? 'line-through text-slate-400' : ''}>
                            {t.label}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <h3 className="text-xs font-semibold text-slate-800">Quality Rubric</h3>
                    <ul className="space-y-1.5 text-xs text-slate-600 list-disc pl-4">
                      {proj.rubric.map((r, idx) => (
                        <li key={idx}>{r}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                {(proj.writeUpSummary || proj.writeUpBullets.length > 0) && (
                  <div className="border-t border-slate-100 pt-4 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-xs font-semibold text-slate-900">
                        Generated Write-Up & Resume Bullets (Synced to Identity)
                      </h3>
                      {onNavigate && (
                        <button
                          type="button"
                          onClick={() => onNavigate('identity')}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
                        >
                          <span>Preview in 06. Identity & ATS Resume</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed">{proj.writeUpSummary}</p>
                    <ul className="list-disc pl-5 text-xs text-slate-700 space-y-1">
                      {proj.writeUpBullets.map((b, idx) => (
                        <li key={idx}>{b}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {proj.status === 'completed' && !proj.writeUpSummary && onNavigate && (
                  <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <span className="text-emerald-900 font-medium">
                      Project shipped! Matching Roadmap build step updated. Generate a write-up or compile your ATS Resume next.
                    </span>
                    <button
                      type="button"
                      onClick={() => onNavigate('identity')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 font-semibold bg-emerald-700 text-white rounded-md hover:bg-emerald-800"
                    >
                      <span>Open 06. Identity</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
