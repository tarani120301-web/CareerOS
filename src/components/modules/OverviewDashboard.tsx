import { ArrowRight, CheckCircle2, Sparkles, X } from 'lucide-react';
import type {
  CareerProfileGraphSnapshot,
  ModuleViewId,
  ProactiveNudge,
} from '../../types/career';

interface OverviewDashboardProps {
  graph: CareerProfileGraphSnapshot;
  nudges: ProactiveNudge[];
  onNavigate: (view: ModuleViewId) => void;
  onRunAgentPrompt: (prompt: string) => void;
  onDismissNudge: (id: string) => void;
}

export function OverviewDashboard({
  graph,
  nudges,
  onNavigate,
  onRunAgentPrompt,
  onDismissNudge,
}: OverviewDashboardProps) {
  const { profile, skills, milestones, projects, opportunities, applications } = graph;
  const verifiedCount = skills.filter((s) => s.status === 'verified').length;
  const nextMilestone =
    milestones.find((m) => m.status === 'in_progress') ||
    milestones.find((m) => m.status === 'todo');
  const activeProject = projects.find((p) => p.status !== 'completed');
  const activeNudges = nudges.filter((n) => !n.dismissed);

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
    nextWhy = 'You selected a target role. Next, allocate your weekly hours into concrete milestones.';
    nextTarget = 'roadmap';
  }

  return (
    <div className="space-y-8">
      {/* Primary Focal Anchor: Where you are -> What's next -> Why */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 lg:p-8 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
          <div className="space-y-1">
            <p className="text-xs font-medium text-slate-500">
              Where you are · Career Profile Graph
            </p>
            <h1 className="text-2xl lg:text-3xl font-bold tracking-tight text-slate-900">
              {profile.targetRole
                ? `Targeting ${profile.targetRole}`
                : 'Exploring Your B.Tech Career Track'}
            </h1>
            <p className="text-sm text-slate-600">
              B.Tech {profile.branch} · Year {profile.year} · {profile.hoursPerWeek} hrs/week
              {profile.targetDeadline ? ` · Target ${profile.targetDeadline}` : ''}
            </p>
          </div>

          <div className="text-right">
            <p className="text-xs text-slate-500">Application Readiness</p>
            <p className="text-3xl font-bold font-mono tabular-nums text-slate-900">
              {profile.readinessScore}
              <span className="text-base font-normal text-slate-400">/100</span>
            </p>
          </div>
        </div>

        <div className="grid md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-8 space-y-2">
            <p className="text-xs font-semibold text-blue-600">What&apos;s next</p>
            <h2 className="text-xl font-semibold text-slate-900">{nextTitle}</h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              <span className="font-medium text-slate-800">Why: </span>
              {nextWhy}
            </p>
          </div>

          <div className="md:col-span-4 flex flex-col sm:flex-row md:flex-col gap-2.5 md:items-end">
            <button
              onClick={() => onNavigate(nextTarget)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap"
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
              className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Let Career Agent Plan</span>
            </button>
          </div>
        </div>
      </section>

      {/* Connected Metrics Row */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          onClick={() => onNavigate('learn')}
          className="bg-white border border-slate-200 rounded-xl p-4 text-left hover:border-slate-300 transition-colors"
        >
          <p className="text-xs text-slate-500">Verified Skills</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {verifiedCount}/{skills.length}
          </p>
          <p className="text-xs text-slate-500 mt-1">Verify via 3-Q quiz</p>
        </button>

        <button
          onClick={() => onNavigate('roadmap')}
          className="bg-white border border-slate-200 rounded-xl p-4 text-left hover:border-slate-300 transition-colors"
        >
          <p className="text-xs text-slate-500">Roadmap Progress</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {milestones.filter((m) => m.status === 'done').length}/{milestones.length}
          </p>
          <p className="text-xs text-slate-500 mt-1">Weekly milestones</p>
        </button>

        <button
          onClick={() => onNavigate('build')}
          className="bg-white border border-slate-200 rounded-xl p-4 text-left hover:border-slate-300 transition-colors"
        >
          <p className="text-xs text-slate-500">Portfolio Proof</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {projects.filter((p) => p.status === 'completed').length}/{projects.length}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {activeProject ? `Active: ${activeProject.title.slice(0, 22)}...` : 'Shipped projects'}
          </p>
        </button>

        <button
          onClick={() => onNavigate('jobs')}
          className="bg-white border border-slate-200 rounded-xl p-4 text-left hover:border-slate-300 transition-colors"
        >
          <p className="text-xs text-slate-500">Opportunities & Apps</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {opportunities.length + applications.length}
          </p>
          <p className="text-xs text-slate-500 mt-1">Search-grounded tracker</p>
        </button>
      </section>

      {/* Proactive Nudges */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">Proactive Agent Nudges</h2>
          <span className="text-xs text-slate-500">
            Seeded B.Tech calendar + live Profile Graph triggers
          </span>
        </div>

        {activeNudges.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-5 text-sm text-slate-500 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>You are caught up on all proactive nudges. Complete a milestone or quiz to trigger new guidance.</span>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {activeNudges.map((nudge) => (
              <div
                key={nudge.id}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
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
