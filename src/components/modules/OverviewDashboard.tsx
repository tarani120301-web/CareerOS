import {
  ArrowRight,
  BookOpen,
  Briefcase,
  CheckCircle2,
  FolderGit2,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import type {
  CareerProfileGraphSnapshot,
  ModuleViewId,
  ProactiveNudge,
} from '../../types/career';
import { ProgressAnalytics } from '../analytics/ProgressAnalytics';

interface OverviewDashboardProps {
  graph: CareerProfileGraphSnapshot;
  loading?: boolean;
  nudges: ProactiveNudge[];
  onNavigate: (view: ModuleViewId) => void;
  onRunAgentPrompt: (prompt: string) => void;
  onDismissNudge: (id: string) => void;
}

export function OverviewDashboard({
  graph,
  loading = false,
  nudges,
  onNavigate,
  onRunAgentPrompt,
  onDismissNudge,
}: OverviewDashboardProps) {
  const { profile, skills, milestones, projects, opportunities, applications } = graph;
  const verifiedCount = skills.filter((s) => s.status === 'verified').length;
  const learnedCount = skills.filter(
    (s) => s.status === 'verified' || s.status === 'learning'
  ).length;
  const completedProjects = projects.filter((p) => p.status === 'completed').length;
  const joinedOpps = opportunities.filter(
    (o) => o.status === 'applied' || o.status === 'completed'
  ).length;
  const sentApps = applications.filter((a) => a.status === 'applied').length;

  const nextMilestone =
    milestones.find((m) => m.status === 'in_progress') ||
    milestones.find((m) => m.status === 'todo');
  const activeNudges = nudges.filter((n) => !n.dismissed);

  const stageLabel =
    profile.readinessScore >= 70
      ? 'Application-Ready'
      : projects.length > 0 || verifiedCount > 0
        ? 'Building Verified Proof'
        : profile.targetRole
          ? 'Roadmap Active'
          : 'Discovery Stage';

  let nextTitle = 'Complete 3-minute Discover onboarding';
  let nextWhy =
    'Your Profile Graph does not have a locked target career yet. Discover translates your branch, interests, and hours into top 3 paths.';
  let nextTarget: ModuleViewId = 'discover';

  if (profile.targetRole && nextMilestone) {
    nextTitle = nextMilestone.title;
    nextWhy = nextMilestone.whyThisNow;
    nextTarget =
      nextMilestone.moduleTag === 'learn'
        ? 'learn'
        : nextMilestone.moduleTag === 'build'
          ? 'build'
          : nextMilestone.moduleTag === 'opportunity'
            ? 'opportunities'
            : nextMilestone.moduleTag === 'identity'
              ? 'identity'
              : nextMilestone.moduleTag === 'apply'
                ? 'jobs'
                : 'roadmap';
  } else if (profile.targetRole && milestones.length === 0) {
    nextTitle = `Generate weekly roadmap for ${profile.targetRole}`;
    nextWhy =
      'You selected a target role. Next, allocate your weekly hours into concrete milestones.';
    nextTarget = 'roadmap';
  }

  return (
    <div className="space-y-8">
      {/* Career Stage & Target Role Header */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <p className="text-xs font-medium text-blue-600 truncate">
            {stageLabel} · B.Tech {profile.branch} Year {profile.year}
          </p>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 truncate">
            {profile.targetRole || 'Career Exploration'}
          </h1>
          <p className="text-xs text-slate-500 truncate">
            {profile.hoursPerWeek} hrs/week
            {profile.targetDeadline ? ` · Goal ${profile.targetDeadline}` : ''}
            {!profile.targetRole ? ' · Lock a target role in 01. Discover' : ''}
          </p>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-right">
            <p className="text-xs text-slate-500">Readiness Score</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-slate-900">
              {profile.readinessScore}
              <span className="text-sm font-normal text-slate-400">/100</span>
            </p>
          </div>
          <button
            onClick={() => onNavigate('identity')}
            className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors whitespace-nowrap"
          >
            View Resume & Portfolio
          </button>
        </div>
      </section>

      {/* Top 4 Stat Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          onClick={() => onNavigate('learn')}
          className="bg-white border border-slate-200 rounded-2xl p-4 text-left hover:border-blue-300 transition-colors"
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Skills Learned</span>
            <BookOpen className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-2">
            {learnedCount}/{skills.length}
          </p>
          <p className="text-xs text-slate-500 mt-1">{verifiedCount} quiz-verified</p>
        </button>

        <button
          onClick={() => onNavigate('build')}
          className="bg-white border border-slate-200 rounded-2xl p-4 text-left hover:border-blue-300 transition-colors"
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Projects Completed</span>
            <FolderGit2 className="w-4 h-4 text-teal-600" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-2">
            {completedProjects}/{projects.length}
          </p>
          <p className="text-xs text-slate-500 mt-1">Portfolio proof</p>
        </button>

        <button
          onClick={() => onNavigate('opportunities')}
          className="bg-white border border-slate-200 rounded-2xl p-4 text-left hover:border-blue-300 transition-colors"
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Opportunities Joined</span>
            <Trophy className="w-4 h-4 text-blue-600" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-2">
            {joinedOpps}/{opportunities.length}
          </p>
          <p className="text-xs text-slate-500 mt-1">Hackathons & OSS</p>
        </button>

        <button
          onClick={() => onNavigate('jobs')}
          className="bg-white border border-slate-200 rounded-2xl p-4 text-left hover:border-blue-300 transition-colors"
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Applications Sent</span>
            <Briefcase className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-2">
            {sentApps}/{applications.length}
          </p>
          <p className="text-xs text-slate-500 mt-1">Tailored & tracked</p>
        </button>
      </section>

      {/* Primary Focal Anchor: Where you are -> What's next -> Why */}
      <section className="bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950 text-white rounded-2xl p-6 lg:p-7 grid md:grid-cols-12 gap-6 items-center shadow-lg shadow-slate-900/10">
        <div className="md:col-span-8 space-y-2">
          <p className="text-xs font-medium text-teal-300">
            Where you are → What&apos;s next → Why
          </p>
          <h2 className="text-xl font-bold text-white">{nextTitle}</h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            <span className="font-semibold text-white">Why: </span>
            {nextWhy}
          </p>
        </div>

        <div className="md:col-span-4 flex flex-col sm:flex-row md:flex-col gap-2.5 md:items-end">
          <button
            onClick={() => onNavigate(nextTarget)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold bg-gradient-to-r from-indigo-500 via-blue-500 to-teal-500 text-white rounded-xl hover:brightness-110 transition-all whitespace-nowrap"
          >
            <span>Go to Next Step</span>
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            onClick={() =>
              onRunAgentPrompt(
                profile.targetRole
                  ? `Inspect my Profile Graph for ${profile.targetRole} and execute the highest-leverage next step.`
                  : 'Help me discover the best career track from my B.Tech background and build a starter roadmap.'
              )
            }
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-slate-200 bg-white/10 hover:bg-white/15 rounded-xl transition-colors whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5 text-teal-300" />
            <span>Let Career Agent Plan</span>
          </button>
        </div>
      </section>

      {/* Full Visual Progress Analytics Suite */}
      <ProgressAnalytics graph={graph} loading={loading} />

      {/* Proactive Nudges */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">Proactive Agent Nudges</h2>
          <span className="text-xs text-slate-500">
            Seeded B.Tech calendar + live Profile Graph triggers
          </span>
        </div>

        {activeNudges.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 text-sm text-slate-500 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>
              You are caught up on all proactive nudges. Complete a milestone or quiz to trigger new
              guidance.
            </span>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {activeNudges.map((nudge) => (
              <div
                key={nudge.id}
                className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-xs font-medium text-amber-700">
                      {nudge.triggerType === 'seeded_calendar'
                        ? 'Calendar Window'
                        : nudge.triggerType === 'readiness_jump'
                          ? 'Readiness Jump'
                          : nudge.triggerType === 'interview_gap'
                            ? 'Interview Loop'
                            : 'Next Milestone'}
                    </span>
                    <button
                      onClick={() => onDismissNudge(nudge.id)}
                      title="Dismiss nudge"
                      className="text-slate-400 hover:text-slate-700"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900">{nudge.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{nudge.why}</p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <button
                    onClick={() => onRunAgentPrompt(nudge.suggestedPrompt)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700 whitespace-nowrap"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Run with Career Agent</span>
                  </button>
                  <button
                    onClick={() => onNavigate((nudge.targetModule as ModuleViewId) || 'overview')}
                    className="text-xs text-slate-500 hover:text-slate-900 whitespace-nowrap"
                  >
                    Open module →
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
