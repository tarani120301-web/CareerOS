import {
  Activity,
  ArrowRight,
  BookOpen,
  Briefcase,
  Check,
  CheckCircle2,
  FolderGit2,
  Loader2,
  RotateCcw,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import type {
  ActivityFeedItem,
  CareerProfileGraphSnapshot,
  ModuleViewId,
  ProactiveNudge,
} from '../../types/career';
import { ProgressAnalytics } from '../analytics/ProgressAnalytics';

interface OverviewDashboardProps {
  graph: CareerProfileGraphSnapshot;
  loading?: boolean;
  nudges: ProactiveNudge[];
  activityFeed: ActivityFeedItem[];
  busyDemo?: boolean;
  onLoadDemo: () => void;
  onResetGraph: () => void;
  onNavigate: (view: ModuleViewId) => void;
  onRunAgentPrompt: (prompt: string) => void;
  onDismissNudge: (id: string) => void;
}

export function OverviewDashboard({
  graph,
  loading = false,
  nudges,
  activityFeed,
  busyDemo = false,
  onLoadDemo,
  onResetGraph,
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
  const activeNudges = nudges.filter((n) => !n.dismissed);

  const stageLabel =
    profile.readinessScore >= 70
      ? 'Application-Ready'
      : projects.length > 0 || verifiedCount > 0
        ? 'Building Verified Proof'
        : profile.targetRole
          ? 'Roadmap Active'
          : 'Discovery Stage';

  // Strict prerequisite-enforced 7-step flow order:
  // Discover -> Roadmap -> Learn -> Build -> Opportunities -> Identity -> Jobs
  const stepStates: Array<{ id: ModuleViewId; label: string; done: boolean }> = [
    {
      id: 'discover',
      label: 'Discover',
      done: Boolean(profile.onboardingCompleted && profile.targetRole),
    },
    {
      id: 'roadmap',
      label: 'Roadmap',
      done: milestones.length > 0,
    },
    {
      id: 'learn',
      label: 'Learn',
      done: skills.length > 0 && verifiedCount > 0,
    },
    {
      id: 'build',
      label: 'Build',
      done: completedProjects > 0,
    },
    {
      id: 'opportunities',
      label: 'Opportunities',
      done: joinedOpps > 0,
    },
    {
      id: 'identity',
      label: 'Identity',
      done: Boolean(profile.identityResumeSummary.trim()),
    },
    {
      id: 'jobs',
      label: 'Jobs',
      done: sentApps > 0,
    },
  ];

  const firstIncompleteIndex = stepStates.findIndex((s) => !s.done);
  const currentStepIdx = firstIncompleteIndex === -1 ? stepStates.length - 1 : firstIncompleteIndex;
  const currentStep = stepStates[currentStepIdx];

  let nextTitle = '';
  let nextWhy = '';
  const nextTarget: ModuleViewId = currentStep.id;

  if (currentStep.id === 'discover') {
    nextTitle = 'Step 1: Complete Discover & lock your target role';
    nextWhy =
      'Your Profile Graph needs a target role before generating a roadmap, skill gaps, or resume artifacts.';
  } else if (currentStep.id === 'roadmap') {
    nextTitle = `Step 2: Generate weekly roadmap for ${profile.targetRole}`;
    nextWhy = `Discover is complete. Next, convert your ${profile.hoursPerWeek} hrs/week into ordered weekly milestones.`;
  } else if (currentStep.id === 'learn') {
    const firstUnverified = skills.find((s) => s.status !== 'verified');
    nextTitle =
      skills.length === 0
        ? `Step 3: Analyze skill gaps for ${profile.targetRole}`
        : `Step 3: Verify "${firstUnverified?.name || 'your first core skill'}" via quiz`;
    nextWhy =
      skills.length === 0
        ? 'Your roadmap is ready. Map exact role skill gaps before building portfolio projects.'
        : 'Pass at least 1 skill quiz (2/3+) to unlock verified proof before starting a build.';
  } else if (currentStep.id === 'build') {
    nextTitle =
      projects.length === 0
        ? `Step 4: Start a scoped ${profile.targetRole} project`
        : `Step 4: Finish & ship "${projects[0].title}"`;
    nextWhy =
      projects.length === 0
        ? `You verified ${verifiedCount} skill(s). Build a scoped project so employers see tangible engineering proof.`
        : 'Complete the remaining tasks on your active build to auto-update your Roadmap and Readiness.';
  } else if (currentStep.id === 'opportunities') {
    nextTitle =
      opportunities.length === 0
        ? 'Step 5: Discover live hackathons or open-source programs'
        : `Step 5: Register for "${opportunities[0].title}"`;
    nextWhy =
      'With skills verified and a project shipped, join 1 real hackathon or open-source sprint to stand out.';
  } else if (currentStep.id === 'identity') {
    nextTitle = 'Step 6: Compile Professional Identity & ATS Resume';
    nextWhy =
      'Synthesize your verified skills, shipped project bullets, and opportunities into an ATS-scored resume.';
  } else if (sentApps === 0) {
    nextTitle = `Step 7: Tailor & apply for ${profile.targetRole} internships`;
    nextWhy =
      'All prerequisites are complete. Search grounded openings, tailor your JD match, and mark your first application Applied.';
  } else {
    nextTitle = `Pipeline active: Practice mock interviews & apply to more ${profile.targetRole} roles`;
    nextWhy = `You have ${sentApps} application(s) sent and ${profile.readinessScore}/100 readiness—keep refining interview answers.`;
  }

  const hasAnyData =
    Boolean(profile.targetRole) ||
    skills.length > 0 ||
    milestones.length > 0 ||
    projects.length > 0 ||
    opportunities.length > 0 ||
    applications.length > 0;

  return (
    <div className="space-y-8">
      {/* Career Stage & Target Role Header + Prominent Demo / Reset Actions */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xs font-medium text-blue-600 truncate">
              {stageLabel} · B.Tech {profile.branch} Year {profile.year}
            </p>
            {!hasAnyData && (
              <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                Empty Profile — ready to start or load demo
              </span>
            )}
          </div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 truncate">
            {profile.targetRole || 'Career Exploration'}
          </h1>
          <p className="text-xs text-slate-500 truncate">
            {profile.hoursPerWeek} hrs/week
            {profile.targetDeadline ? ` · Goal ${profile.targetDeadline}` : ''}
            {!profile.targetRole ? ' · Start in 01. Discover or Load Demo Student' : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="text-right pr-2">
            <p className="text-xs text-slate-500">Readiness Score</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-slate-900">
              {profile.readinessScore}
              <span className="text-sm font-normal text-slate-400">/100</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onLoadDemo}
            disabled={busyDemo}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 rounded-xl transition-colors disabled:opacity-60 whitespace-nowrap"
          >
            {busyDemo ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            <span>{busyDemo ? 'Loading Demo...' : 'Load Demo Student'}</span>
          </button>
          <button
            type="button"
            onClick={onResetGraph}
            disabled={busyDemo}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors disabled:opacity-60 whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('identity')}
            className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition-colors whitespace-nowrap"
          >
            Resume &amp; Portfolio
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
          <p className="text-xs text-slate-500 mt-1">Hackathons &amp; OSS</p>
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
          <p className="text-xs text-slate-500 mt-1">Tailored &amp; tracked</p>
        </button>
      </section>

      {/* Primary Focal Anchor: Strict Ordered Flow (Discover -> Roadmap -> Learn -> Build -> Opportunities -> Identity -> Jobs) */}
      <section className="bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950 text-white rounded-2xl p-6 lg:p-7 space-y-5 shadow-lg shadow-slate-900/10">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {stepStates.map((st, idx) => {
            const isCurrent = idx === currentStepIdx && !st.done;
            const unlocked = idx <= currentStepIdx || st.done;
            return (
              <div key={st.id} className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    if (unlocked) onNavigate(st.id);
                  }}
                  disabled={!unlocked}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors ${
                    st.done
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                      : isCurrent
                        ? 'bg-blue-500/25 text-teal-200 border border-teal-400/50 font-semibold'
                        : 'bg-white/5 text-slate-400 border border-white/10 opacity-60 cursor-not-allowed'
                  }`}
                >
                  {st.done ? (
                    <Check className="w-3 h-3 text-emerald-300" />
                  ) : (
                    <span className="font-mono">{idx + 1}.</span>
                  )}
                  <span>{st.label}</span>
                </button>
                {idx < stepStates.length - 1 && (
                  <span className="text-slate-600 text-xs" aria-hidden="true">
                    →
                  </span>
                )}
              </div>
            );
          })}
        </div>

        <div className="grid md:grid-cols-12 gap-6 items-center">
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
              <span>Go to {currentStep.label}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              onClick={() =>
                onRunAgentPrompt(
                  profile.targetRole
                    ? `Inspect my B.Tech ${profile.branch} Year ${profile.year} Profile Graph for ${profile.targetRole} and guide my next prerequisite step (${currentStep.label}).`
                    : `Help me discover the best career track from my B.Tech ${profile.branch} Year ${profile.year} background and build a starter roadmap.`
                )
              }
              className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-slate-200 bg-white/10 hover:bg-white/15 rounded-xl transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5 text-teal-300" />
              <span>Let Career Agent Plan</span>
            </button>
          </div>
        </div>
      </section>

      {/* Cross-Module Auto-Sync Activity Feed */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Activity className="w-4 h-4 text-blue-600" />
            <span>Cross-Module Activity Feed</span>
          </h2>
          <span className="text-xs text-slate-500">
            Shows automatic updates across Discover, Roadmap, Learn, Build, Identity &amp; Jobs
          </span>
        </div>

        {activityFeed.length === 0 ? (
          <p className="text-xs text-slate-500 bg-slate-50 border border-dashed border-slate-200 rounded-xl p-4">
            No cross-module sync events yet. Lock a role in 01. Discover or pass a quiz in 03. Learn
            to watch your roadmap, resume, and readiness score update automatically here.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {activityFeed.slice(0, 5).map((item) => (
              <div
                key={item.id}
                className="py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-0.5 min-w-0">
                  <p className="font-semibold text-slate-900">{item.chain}</p>
                  <p className="text-slate-500">{item.detail}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate(item.module)}
                  className="text-xs font-medium text-blue-600 hover:underline whitespace-nowrap shrink-0"
                >
                  Inspect →
                </button>
              </div>
            ))}
          </div>
        )}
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
