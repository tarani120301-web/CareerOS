import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  FolderGit2,
  Lock,
  Pencil,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type {
  ModuleViewId,
  PortfolioProject,
  RoadmapMilestone,
  SkillNode,
} from '../../../types/career';
import type { ComputedMilestoneNode } from './RoadmapFlowchart';

interface MilestoneInspectorDrawerProps {
  node: ComputedMilestoneNode | null;
  allNodes: ComputedMilestoneNode[];
  skills: SkillNode[];
  projects: PortfolioProject[];
  onClose: () => void;
  onSelectNodeId: (id: string) => void;
  onToggleStatus: (
    milestoneId: string,
    nextStatus: 'todo' | 'in_progress' | 'done'
  ) => Promise<void>;
  onEditTitle: (milestone: RoadmapMilestone, newTitle: string) => Promise<void>;
  onNavigate: (view: ModuleViewId) => void;
}

export function MilestoneInspectorDrawer({
  node,
  allNodes,
  skills,
  projects,
  onClose,
  onSelectNodeId,
  onToggleStatus,
  onEditTitle,
  onNavigate,
}: MilestoneInspectorDrawerProps) {
  const [editing, setEditing] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (node) {
      setTitleDraft(node.milestone.title);
      setEditing(false);
    }
  }, [node?.milestone.id]);

  useEffect(() => {
    if (!node) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [node, onClose]);

  if (!node) return null;

  const { milestone, index, state, prerequisiteIndices } = node;

  // Match skills in 03. Learn & Upskill
  const matchedSkills = skills.filter((s) =>
    milestone.linkedSkills.some(
      (ls) =>
        s.name.toLowerCase().includes(ls.toLowerCase()) ||
        ls.toLowerCase().includes(s.name.toLowerCase())
    )
  );

  // Match projects in 04. Build & Showcase
  const matchedProjects = projects.filter((p) => {
    if (milestone.moduleTag === 'build') return true;
    return milestone.linkedSkills.some((ls) =>
      p.techStack.some((t) => t.toLowerCase().includes(ls.toLowerCase())) ||
      p.title.toLowerCase().includes(ls.toLowerCase())
    );
  });

  const unmetPrereqs = prerequisiteIndices
    .map((pIdx) => allNodes[pIdx])
    .filter((p) => p && p.milestone.status !== 'done');

  async function handleStatusAction(next: 'todo' | 'in_progress' | 'done') {
    setSaving(true);
    try {
      await onToggleStatus(milestone.id, next);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/25 backdrop-blur-[1px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Milestone details: ${milestone.title}`}
    >
      <div
        className="w-full max-w-md bg-white h-full border-l border-slate-200 shadow-2xl flex flex-col justify-between overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6 space-y-6">
          {/* Header */}
          <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span className="font-mono tabular-nums">
                  Step {index + 1} · Week {milestone.weekStart}–{milestone.weekEnd}
                </span>
                <span aria-hidden="true">·</span>
                <span className="capitalize">{milestone.moduleTag}</span>
              </div>

              {editing ? (
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={titleDraft}
                    onChange={(e) => setTitleDraft(e.target.value)}
                    className="flex-1 px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg"
                  />
                  <button
                    type="button"
                    disabled={saving || !titleDraft.trim()}
                    onClick={async () => {
                      setSaving(true);
                      try {
                        await onEditTitle(milestone, titleDraft.trim());
                        setEditing(false);
                      } finally {
                        setSaving(false);
                      }
                    }}
                    className="px-3 py-1.5 text-xs font-semibold bg-blue-600 text-white rounded-lg"
                  >
                    Save
                  </button>
                </div>
              ) : (
                <div className="flex items-start gap-2">
                  <h2 className="text-lg font-bold text-slate-900 leading-snug">
                    {milestone.title}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setEditing(true)}
                    aria-label="Edit milestone title"
                    className="p-1 text-slate-400 hover:text-slate-700 rounded"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close side panel"
              className="p-1.5 text-slate-400 hover:text-slate-900 rounded-lg hover:bg-slate-100"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Lock notice if prerequisite incomplete */}
          {state === 'locked' && unmetPrereqs.length > 0 && (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-900">
                <Lock className="w-4 h-4 text-amber-700" />
                <span>Unlocks when prerequisites are completed</span>
              </div>
              <p className="text-xs text-amber-800">
                Finish prerequisite step(s) first so you have the required foundation:
              </p>
              <div className="space-y-1.5">
                {unmetPrereqs.map((p) => (
                  <button
                    key={p.milestone.id}
                    type="button"
                    onClick={() => onSelectNodeId(p.milestone.id)}
                    className="w-full text-left px-3 py-2 text-xs font-medium bg-white border border-amber-200 rounded-lg hover:border-amber-400 flex items-center justify-between"
                  >
                    <span className="truncate">
                      Step {p.index + 1}: {p.milestone.title}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0 text-amber-700" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* What to do & Estimated Time */}
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs bg-slate-50 border border-slate-200 rounded-xl px-4 py-3">
              <span className="text-slate-600 flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-blue-600" />
                <span>Estimated Effort</span>
              </span>
              <span className="font-mono font-bold tabular-nums text-slate-900">
                {milestone.estimatedHours} hours
              </span>
            </div>

            <div className="space-y-1">
              <h3 className="text-xs font-semibold text-slate-800">What to do & why now</h3>
              <p className="text-sm text-slate-600 leading-relaxed">{milestone.whyThisNow}</p>
            </div>
          </div>

          {/* Linked Skills from 03. Learn & Upskill */}
          <div className="space-y-2.5 pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-indigo-600" />
                <span>Linked Skills (03. Learn & Upskill)</span>
              </h3>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigate('learn');
                }}
                className="text-xs font-medium text-blue-600 hover:underline"
              >
                Open Learn →
              </button>
            </div>

            {milestone.linkedSkills.length === 0 ? (
              <p className="text-xs text-slate-500">No specific skill tags linked to this step.</p>
            ) : (
              <div className="space-y-2">
                {milestone.linkedSkills.map((skillLabel) => {
                  const found = matchedSkills.find(
                    (s) =>
                      s.name.toLowerCase().includes(skillLabel.toLowerCase()) ||
                      skillLabel.toLowerCase().includes(s.name.toLowerCase())
                  );
                  return (
                    <div
                      key={skillLabel}
                      className="flex items-center justify-between px-3 py-2 rounded-lg border border-slate-200 bg-slate-50/70 text-xs"
                    >
                      <span className="font-medium text-slate-800">{skillLabel}</span>
                      <span
                        className={
                          found?.status === 'verified'
                            ? 'text-emerald-700 font-semibold'
                            : found?.status === 'learning'
                              ? 'text-blue-700 font-semibold'
                              : 'text-slate-500'
                        }
                      >
                        {found?.status === 'verified'
                          ? 'Verified'
                          : found?.status === 'learning'
                            ? 'In Progress'
                            : 'Skill Gap'}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Linked Projects from 04. Build & Showcase */}
          <div className="space-y-2.5 pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                <FolderGit2 className="w-3.5 h-3.5 text-teal-600" />
                <span>Linked Projects (04. Build & Showcase)</span>
              </h3>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigate('build');
                }}
                className="text-xs font-medium text-blue-600 hover:underline"
              >
                Open Build →
              </button>
            </div>

            {matchedProjects.length === 0 ? (
              <div className="p-3 rounded-lg border border-slate-200 bg-slate-50/70 text-xs text-slate-600 space-y-2">
                <p>No active portfolio project linked yet for this milestone.</p>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onNavigate('build');
                  }}
                  className="text-xs font-semibold text-blue-600 hover:underline"
                >
                  Propose a scoped project in Build & Showcase →
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                {matchedProjects.map((proj) => (
                  <div
                    key={proj.id}
                    className="p-3 rounded-lg border border-slate-200 bg-slate-50/70 space-y-1 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900 truncate">{proj.title}</span>
                      <span className="text-slate-500 capitalize shrink-0">{proj.status}</span>
                    </div>
                    <p className="text-slate-600 line-clamp-2">{proj.problemStatement}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
          {milestone.status !== 'done' ? (
            <>
              {milestone.status === 'todo' && state !== 'locked' && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleStatusAction('in_progress')}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 disabled:opacity-50"
                >
                  Start Step
                </button>
              )}
              <button
                type="button"
                disabled={saving || state === 'locked'}
                onClick={() => void handleStatusAction('done')}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 disabled:opacity-50 transition-colors"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{state === 'locked' ? 'Complete Prerequisite First' : 'Mark Complete'}</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleStatusAction('todo')}
              className="w-full px-4 py-2.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100"
            >
              Reopen Milestone
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
