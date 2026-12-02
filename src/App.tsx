import { onAuthStateChanged, User } from 'firebase/auth';
import { collection, doc, onSnapshot, query, where } from 'firebase/firestore';
import { Sparkles } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { AiBusyBanner } from './components/AiBusyBanner';
import { AgentDrawer } from './components/AgentDrawer';
import { AuthLanding } from './components/AuthLanding';
import { SidebarNav } from './components/SidebarNav';
import { BuildShowcaseView } from './components/modules/BuildShowcaseView';
import { IdentityView } from './components/modules/IdentityView';
import { JobsInterviewView } from './components/modules/JobsInterviewView';
import { LearnUpskillView } from './components/modules/LearnUpskillView';
import { OnboardingDiscover } from './components/modules/OnboardingDiscover';
import { OverviewDashboard } from './components/modules/OverviewDashboard';
import { OpportunitiesView } from './components/modules/OpportunitiesView';
import { RoadmapView } from './components/modules/RoadmapView';
import { api } from './lib/api';
import { appendActivityFeed, readActivityFeed } from './lib/activityLog';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signOutUser,
  testConnection,
} from './lib/firebase';
import {
  buildDeterministicIdentityPatch,
  computeReadinessScore,
  createOrUpdateNudge,
  createPortfolioProject,
  dismissNudge,
  ensureUserProfileDoc,
  extractGraphSnapshot,
  loadDemoStudentGraph,
  replaceMilestonesBatch,
  resetUserGraph,
  saveJobApplication,
  saveOpportunitiesBatch,
  updateIdentityFields,
  updateMilestoneStatus,
  updateOnboardingAndDiscover,
  updateOpportunityStatus,
  updatePortfolioProject,
  updateTargetRolePivot,
  upsertSkillsBatch,
} from './lib/firestoreGraph';
import { evaluateProactiveNudges } from './lib/nudgeEngine';
import { defaultRoleForBranch } from './lib/profileDefaults';
import type {
  ActivityFeedItem,
  DiscoveredPath,
  JobApplication,
  ModuleViewId,
  OpportunityItem,
  PortfolioProject,
  ProactiveNudge,
  ProposedGraphMutation,
  RoadmapMilestone,
  SkillNode,
  UserProfile,
} from './types/career';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [skills, setSkills] = useState<SkillNode[]>([]);
  const [milestones, setMilestones] = useState<RoadmapMilestone[]>([]);
  const [projects, setProjects] = useState<PortfolioProject[]>([]);
  const [opportunities, setOpportunities] = useState<OpportunityItem[]>([]);
  const [applications, setApplications] = useState<JobApplication[]>([]);
  const [nudges, setNudges] = useState<ProactiveNudge[]>([]);

  const [activeView, setActiveView] = useState<ModuleViewId>('overview');
  const [agentOpen, setAgentOpen] = useState(false);
  const [queuedAgentPrompt, setQueuedAgentPrompt] = useState<string | null>(null);
  const [busyDemo, setBusyDemo] = useState(false);
  const [graphLoading, setGraphLoading] = useState(true);
  const [activityFeed, setActivityFeed] = useState<ActivityFeedItem[]>([]);
  const [agentSyncVersion, setAgentSyncVersion] = useState(0);
  const [cascadeAiBusy, setCascadeAiBusy] = useState(false);
  const [retryingBootstrap, setRetryingBootstrap] = useState(false);
  const [lastLockPatch, setLastLockPatch] = useState<{
    branch: string;
    year: number;
    hoursPerWeek: number;
    interests: string[];
    strengths: string[];
    constraintsText: string;
    discoveredPaths: DiscoveredPath[];
    chosenPath: DiscoveredPath | null;
    targetDeadline: string;
  } | null>(null);

  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        setActivityFeed(readActivityFeed(nextUser.uid));
        try {
          const initial = await ensureUserProfileDoc(nextUser);
          setProfile(initial);
          if (!initial.onboardingCompleted) {
            setActiveView('discover');
          }
        } catch (err) {
          console.error(err);
        }
      } else {
        setProfile(null);
        setSkills([]);
        setMilestones([]);
        setProjects([]);
        setOpportunities([]);
        setApplications([]);
        setNudges([]);
        setActivityFeed([]);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!user) {
      setGraphLoading(false);
      return;
    }
    const uid = user.uid;
    setGraphLoading(true);
    let skillsHydrated = false;
    let milestonesHydrated = false;
    const markHydrated = () => {
      if (skillsHydrated && milestonesHydrated) {
        setGraphLoading(false);
      }
    };

    const unsubs = [
      onSnapshot(
        doc(db, 'users', uid),
        (snap) => {
          if (snap.exists()) {
            const data = snap.data() as Record<string, unknown>;
            setProfile({
              uid,
              displayName: String(data.displayName || user.displayName || 'Student'),
              email: String(data.email || user.email || ''),
              branch: String(data.branch || 'CSE'),
              year: Number(data.year || 2),
              hoursPerWeek: Number(data.hoursPerWeek || 8),
              interests: Array.isArray(data.interests) ? data.interests.map(String) : [],
              strengths: Array.isArray(data.strengths) ? data.strengths.map(String) : [],
              constraintsText: String(data.constraintsText || ''),
              onboardingCompleted: Boolean(data.onboardingCompleted),
              discoveredPaths: Array.isArray(data.discoveredPaths)
                ? (data.discoveredPaths as DiscoveredPath[])
                : [],
              targetRole: data.targetRole ? String(data.targetRole) : null,
              targetDeadline: String(data.targetDeadline || ''),
              readinessScore: Number(data.readinessScore || 0),
              identityHeadline: String(data.identityHeadline || ''),
              identityAbout: String(data.identityAbout || ''),
              identityResumeSummary: String(data.identityResumeSummary || ''),
              identityGithubReadme: String(data.identityGithubReadme || ''),
              identityWhyScore: String(data.identityWhyScore || ''),
              identityTopFixes: Array.isArray(data.identityTopFixes)
                ? data.identityTopFixes.map(String)
                : [],
            });
          }
        },
        (err) => handleFirestoreError(err, OperationType.GET, `users/${uid}`)
      ),
      onSnapshot(
        query(collection(db, 'users', uid, 'skills'), where('uid', '==', uid)),
        (snap) => {
          setSkills(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SkillNode, 'id'>) })));
          skillsHydrated = true;
          markHydrated();
        },
        (err) => {
          skillsHydrated = true;
          markHydrated();
          handleFirestoreError(err, OperationType.LIST, `users/${uid}/skills`);
        }
      ),
      onSnapshot(
        query(collection(db, 'users', uid, 'milestones'), where('uid', '==', uid)),
        (snap) => {
          setMilestones(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<RoadmapMilestone, 'id'>) }))
          );
          milestonesHydrated = true;
          markHydrated();
        },
        (err) => {
          milestonesHydrated = true;
          markHydrated();
          handleFirestoreError(err, OperationType.LIST, `users/${uid}/milestones`);
        }
      ),
      onSnapshot(
        query(collection(db, 'users', uid, 'projects'), where('uid', '==', uid)),
        (snap) => {
          setProjects(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PortfolioProject, 'id'>) }))
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/projects`)
      ),
      onSnapshot(
        query(collection(db, 'users', uid, 'opportunities'), where('uid', '==', uid)),
        (snap) => {
          setOpportunities(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<OpportunityItem, 'id'>) }))
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/opportunities`)
      ),
      onSnapshot(
        query(collection(db, 'users', uid, 'applications'), where('uid', '==', uid)),
        (snap) => {
          setApplications(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<JobApplication, 'id'>) }))
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/applications`)
      ),
      onSnapshot(
        query(collection(db, 'users', uid, 'nudges'), where('uid', '==', uid)),
        (snap) => {
          setNudges(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ProactiveNudge, 'id'>) }))
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/nudges`)
      ),
    ];

    return () => unsubs.forEach((u) => u());
  }, [user]);

  const graph = useMemo(() => {
    if (!profile) return null;
    return extractGraphSnapshot(
      profile,
      skills,
      milestones,
      projects,
      opportunities,
      applications
    );
  }, [profile, skills, milestones, projects, opportunities, applications]);

  // Evaluate reactive nudges cleanly when key graph counts or statuses change
  const completedProjectsCount = projects.filter((p) => p.status === 'completed').length;
  const doneMilestonesCount = milestones.filter((m) => m.status === 'done').length;

  useEffect(() => {
    if (!user || !graph || !profile?.onboardingCompleted) return;
    void evaluateProactiveNudges(user.uid, graph);
  }, [
    user,
    profile?.onboardingCompleted,
    profile?.readinessScore,
    skills.length,
    projects.length,
    completedProjectsCount,
    milestones.length,
    doneMilestonesCount,
    applications.length,
    // eslint-disable-next-line react-hooks/exhaustive-deps
  ]);

  function logActivity(chain: string, detail: string, module: ModuleViewId) {
    if (!user) return;
    setActivityFeed(appendActivityFeed(user.uid, { chain, detail, module }));
  }

  async function runLoadDemo() {
    if (!user) return;
    setBusyDemo(true);
    setCascadeAiBusy(false);
    try {
      await loadDemoStudentGraph(user.uid);
      setActivityFeed(readActivityFeed(user.uid));
      setAgentSyncVersion((v) => v + 1);
      setActiveView('overview');
    } finally {
      setBusyDemo(false);
    }
  }

  async function runResetGraph(stayOnOverview = false) {
    if (!user) return;
    setBusyDemo(true);
    setCascadeAiBusy(false);
    try {
      await resetUserGraph(user.uid);
      setActivityFeed([]);
      setAgentSyncVersion((v) => v + 1);
      setActiveView(stayOnOverview ? 'overview' : 'discover');
    } finally {
      setBusyDemo(false);
    }
  }

  // Deterministic cross-module Identity & Readiness sync (0 Gemini calls)
  async function syncIdentityFromGraph(params: {
    nextSkills?: SkillNode[];
    nextProjects?: PortfolioProject[];
    nextMilestones?: RoadmapMilestone[];
    nextProfile: UserProfile;
    chainPrefix: string;
    detail?: string;
    targetModule: ModuleViewId;
    prevScore?: number;
  }): Promise<number> {
    if (!user) return params.nextProfile.readinessScore;
    const effSkills = params.nextSkills ?? skills;
    const effProjects = params.nextProjects ?? projects;
    const prevScore = params.prevScore ?? params.nextProfile.readinessScore;

    const patch = buildDeterministicIdentityPatch({
      profile: params.nextProfile,
      skills: effSkills,
      projects: effProjects,
      opportunities,
    });

    await updateIdentityFields(user.uid, patch);
    logActivity(
      `${params.chainPrefix} → Resume & Identity updated → Readiness ${prevScore} → ${patch.readinessScore}`,
      params.detail ||
        'Cross-module automation updated your LinkedIn headline, ATS summary, and Readiness score.',
      params.targetModule
    );
    return patch.readinessScore;
  }

  async function syncReadiness(nextSkills = skills, nextProjects = projects, nextProfile = profile) {
    if (!user || !nextProfile) return nextProfile?.readinessScore ?? 0;
    const nextScore = computeReadinessScore({
      skills: nextSkills,
      projects: nextProjects,
      profile: nextProfile,
    });
    if (nextScore !== nextProfile.readinessScore && nextProfile.targetRole) {
      await updateTargetRolePivot(
        user.uid,
        nextProfile.targetRole,
        nextProfile.targetDeadline,
        nextScore
      );
    }
    return nextScore;
  }

  async function handleSaveDiscoverResults(
    patch: {
      branch: string;
      year: number;
      hoursPerWeek: number;
      interests: string[];
      strengths: string[];
      constraintsText: string;
      discoveredPaths: DiscoveredPath[];
      chosenPath: DiscoveredPath | null;
      targetDeadline: string;
    },
    bypassCache = false
  ) {
    if (!user || !profile || !graph) return;
    const prevScore = profile.readinessScore;
    const nextRole = patch.chosenPath ? patch.chosenPath.role : profile.targetRole;
    const initialScore = Math.max(profile.readinessScore, patch.chosenPath ? 15 : 0);

    await updateOnboardingAndDiscover(user.uid, {
      branch: patch.branch,
      year: patch.year,
      hoursPerWeek: patch.hoursPerWeek,
      interests: patch.interests,
      strengths: patch.strengths,
      constraintsText: patch.constraintsText,
      onboardingCompleted: Boolean(patch.chosenPath || profile.onboardingCompleted),
      discoveredPaths: patch.discoveredPaths,
      targetRole: nextRole,
      targetDeadline: patch.targetDeadline,
      readinessScore: initialScore,
    });

    if (patch.chosenPath) {
      setLastLockPatch(patch);
      setCascadeAiBusy(false);
      const nextProfile: UserProfile = {
        ...profile,
        branch: patch.branch,
        year: patch.year,
        hoursPerWeek: patch.hoursPerWeek,
        interests: patch.interests,
        strengths: patch.strengths,
        constraintsText: patch.constraintsText,
        onboardingCompleted: true,
        discoveredPaths: patch.discoveredPaths,
        targetRole: patch.chosenPath.role,
        targetDeadline: patch.targetDeadline,
        readinessScore: initialScore,
      };
      const nextGraph = extractGraphSnapshot(
        nextProfile,
        skills,
        milestones,
        projects,
        opportunities,
        applications
      );

      // Single combined structured-JSON call for Roadmap + Skill Gaps + Identity
      const plan = await api.bootstrapPlan(
        {
          graph: nextGraph,
          targetRole: patch.chosenPath.role,
          hoursPerWeek: patch.hoursPerWeek,
          horizonWeeks: 8,
          previousRole: profile.targetRole,
        },
        { bypassCache }
      );
      setCascadeAiBusy(Boolean(plan._isSampleFallback));

      const msItems = plan.milestones || [];
      if (msItems.length > 0) {
        await replaceMilestonesBatch(user.uid, msItems);
      }

      const skillBatch =
        plan.skillGaps && plan.skillGaps.length > 0
          ? plan.skillGaps.map((g) => ({
              name: g.skillName,
              category: g.category,
              status: 'gap' as const,
              priority: g.priority,
              source: 'onboarding' as const,
              whyRequired: g.whyRequired,
              resources: g.resources,
            }))
          : (patch.chosenPath.coreSkillsPreview || []).map((s) => ({
              name: s,
              category: 'core',
              status: 'gap' as const,
              priority: 'high',
              source: 'onboarding' as const,
              whyRequired: `Core requirement for ${patch.chosenPath?.role}.`,
              resources: [] as Array<{ title: string; url: string; type: string }>,
            }));

      await upsertSkillsBatch(user.uid, skillBatch);
      const nextSkillsForSnap: SkillNode[] = [
        ...skills,
        ...skillBatch
          .filter((b) => !skills.some((s) => s.name.toLowerCase() === b.name.toLowerCase()))
          .map((b, idx) => ({
            id: `skill_${idx}_${b.name}`,
            uid: user.uid,
            name: b.name,
            category: (b.category as SkillNode['category']) || 'core',
            status: 'gap' as const,
            priority: (b.priority as SkillNode['priority']) || 'high',
            source: 'onboarding' as const,
            whyRequired: b.whyRequired,
            quizScore: 0,
            resources: (b.resources || []).map((r) => ({
              title: r.title,
              url: r.url,
              type: (r.type === 'docs' || r.type === 'practice' ? r.type : 'course') as
                | 'course'
                | 'docs'
                | 'practice',
            })),
          })),
      ];

      const finalScore = computeReadinessScore({
        skills: nextSkillsForSnap,
        projects,
        profile: { ...nextProfile, identityResumeSummary: plan.identity.resumeSummary },
      });

      await updateIdentityFields(user.uid, {
        identityHeadline: plan.identity.headline,
        identityAbout: plan.identity.about,
        identityResumeSummary: plan.identity.resumeSummary,
        identityGithubReadme: plan.identity.githubReadmeMd,
        identityWhyScore: plan.identity.whyScore,
        identityTopFixes: plan.identity.topFixes,
        readinessScore: finalScore,
      });

      logActivity(
        `Locked ${patch.chosenPath.role} → ${msItems.length}-step Roadmap & ${skillBatch.length} Skill Gaps created → Readiness ${prevScore} → ${finalScore}`,
        'Discover auto-populated Roadmap, Learn & Upskill gaps, and Professional Identity in one pass.',
        'roadmap'
      );

      setActiveView('roadmap');
    }
  }

  async function handleApplyMutation(mut: ProposedGraphMutation) {
    if (!user || !profile) return;
    const payload = mut.payload;
    const fallbackRole = defaultRoleForBranch(profile.branch);

    if (mut.type === 'set_target_role') {
      const role = String(payload.targetRole || fallbackRole);
      await updateTargetRolePivot(
        user.uid,
        role,
        profile.targetDeadline,
        Math.max(15, profile.readinessScore)
      );
      logActivity(
        `Agent set Target Role → ${role}`,
        mut.why || 'Approved agent target role update.',
        'roadmap'
      );
    } else if (mut.type === 'replace_roadmap') {
      const targetRole = String(payload.targetRole || profile.targetRole || fallbackRole);
      const items =
        (payload.milestones as Array<{
          weekStart: number;
          weekEnd: number;
          title: string;
          moduleTag: string;
          linkedSkills: string[];
          estimatedHours: number;
          whyThisNow: string;
        }>) || [];
      const prevScore = profile.readinessScore;
      const nextScore = Math.max(15, prevScore);
      await updateTargetRolePivot(user.uid, targetRole, profile.targetDeadline, nextScore);
      await replaceMilestonesBatch(user.uid, items);
      const nextProfile: UserProfile = { ...profile, targetRole, readinessScore: nextScore };
      const nextMs: RoadmapMilestone[] = items.map((m, idx) => ({
        id: `ms_${idx + 1}`,
        uid: user.uid,
        order: idx + 1,
        weekStart: m.weekStart,
        weekEnd: m.weekEnd,
        title: m.title,
        moduleTag: (m.moduleTag as RoadmapMilestone['moduleTag']) || 'learn',
        linkedSkills: m.linkedSkills,
        estimatedHours: m.estimatedHours,
        status: 'todo',
        whyThisNow: m.whyThisNow,
      }));
      await syncIdentityFromGraph({
        nextProfile,
        nextMilestones: nextMs,
        prevScore,
        chainPrefix: `Approved Agent Roadmap for ${targetRole} (${items.length} steps)`,
        targetModule: 'roadmap',
      });
    } else if (mut.type === 'add_skill_gaps') {
      const gaps =
        (payload.gaps as Array<{
          skillName: string;
          category: string;
          priority: string;
          whyRequired: string;
          resources: Array<{ title: string; url: string; type: string }>;
        }>) || [];
      await upsertSkillsBatch(
        user.uid,
        gaps.map((g) => ({
          name: g.skillName,
          category: g.category,
          status: 'gap',
          priority: g.priority,
          source: 'onboarding',
          whyRequired: g.whyRequired,
          resources: g.resources,
        }))
      );
      logActivity(
        `Agent added ${gaps.length} Skill Gap(s) to Learn & Upskill`,
        gaps.map((g) => g.skillName).join(', '),
        'learn'
      );
    } else if (mut.type === 'add_project') {
      const proj = payload.project as {
        title: string;
        problemStatement: string;
        techStack: string[];
        tasks: Array<{ id: string; label: string }>;
        rubric: string[];
        whyRecommended: string;
      };
      if (proj?.title) {
        await createPortfolioProject(user.uid, {
          ...proj,
          targetRole: profile.targetRole || fallbackRole,
        });
        logActivity(`Agent scoped project: ${proj.title}`, 'Added to 04. Build & Showcase.', 'build');
      }
    } else if (mut.type === 'save_opportunities') {
      const opps =
        (payload.opportunities as Array<{
          title: string;
          type: string;
          deadline: string;
          url: string;
          sourceTitle: string;
          fitScore: number;
          fitReason: string;
        }>) || [];
      await saveOpportunitiesBatch(user.uid, opps);
      logActivity(
        `Saved ${opps.length} grounded opportunities`,
        'Added live events to 05. Opportunities.',
        'opportunities'
      );
    } else if (mut.type === 'update_identity') {
      const idData = payload.identity as {
        headline: string;
        about: string;
        resumeSummary: string;
        githubReadmeMd: string;
        whyScore: string;
        topFixes: string[];
        readinessScore: number;
      };
      if (idData) {
        const syncedScore = computeReadinessScore({
          skills,
          projects,
          profile: { ...profile, identityResumeSummary: idData.resumeSummary },
        });
        await updateIdentityFields(user.uid, {
          identityHeadline: idData.headline,
          identityAbout: idData.about,
          identityResumeSummary: idData.resumeSummary,
          identityGithubReadme: idData.githubReadmeMd,
          identityWhyScore: idData.whyScore,
          identityTopFixes: idData.topFixes,
          readinessScore: syncedScore,
        });
        logActivity(
          `Agent compiled Identity → Readiness ${profile.readinessScore} → ${syncedScore}`,
          'Updated LinkedIn headline, ATS summary, and README.',
          'identity'
        );
      }
    } else if (mut.type === 'save_application') {
      const appData = payload.application as {
        company: string;
        role: string;
        url: string;
        sourceTitle: string;
        matchScore: number;
        status?: 'saved' | 'tailored' | 'applied';
      };
      if (appData?.company && appData?.role) {
        await saveJobApplication(user.uid, appData);
        logActivity(
          `Saved ${appData.role} @ ${appData.company} to Jobs Tracker`,
          `Match ${appData.matchScore}% (${appData.status || 'saved'}).`,
          'jobs'
        );
      }
    }
  }

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row animate-pulse" aria-busy="true">
        <div className="w-full lg:w-64 shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 p-5 space-y-4">
          <div className="h-6 w-28 bg-slate-200 rounded" />
          <div className="h-9 w-full bg-slate-200 rounded-lg" />
          <div className="space-y-2 pt-2">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="h-8 w-full bg-slate-100 rounded-lg" />
            ))}
          </div>
        </div>
        <div className="flex-1 p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-6">
          <div className="h-24 bg-white border border-slate-200 rounded-2xl" />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className="h-24 bg-white border border-slate-200 rounded-2xl" />
            ))}
          </div>
          <div className="h-64 bg-white border border-slate-200 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (!user || !profile || !graph) {
    return <AuthLanding />;
  }

  const counts = {
    skillsVerified: skills.filter((s) => s.status === 'verified').length,
    skillsTotal: skills.length,
    milestonesDone: milestones.filter((m) => m.status === 'done').length,
    milestonesTotal: milestones.length,
    projectsCount: projects.length,
    opportunitiesCount: opportunities.length,
    applicationsCount: applications.length,
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      <SidebarNav
        activeView={activeView}
        onSelectView={setActiveView}
        profile={profile}
        counts={counts}
        onOpenAgent={() => setAgentOpen(true)}
        busyDemo={busyDemo}
        onLoadDemo={() => void runLoadDemo()}
        onResetGraph={() => void runResetGraph(false)}
        onSignOut={() => void signOutUser()}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="no-print bg-white border-b border-slate-200 px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3 sm:gap-6">
          <div className="text-xs text-slate-500 whitespace-nowrap truncate">
            CareerOS / <span className="font-medium text-slate-900 capitalize">{activeView}</span>
          </div>
          <button
            onClick={() => setAgentOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Ask Career Agent</span>
          </button>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-5">
          {cascadeAiBusy && lastLockPatch && (
            <AiBusyBanner
              visible={cascadeAiBusy}
              loading={retryingBootstrap}
              onRetry={() => {
                setRetryingBootstrap(true);
                void handleSaveDiscoverResults(lastLockPatch, true).finally(() =>
                  setRetryingBootstrap(false)
                );
              }}
            />
          )}
          {activeView === 'overview' && (
            <OverviewDashboard
              graph={graph}
              loading={graphLoading}
              nudges={nudges}
              activityFeed={activityFeed}
              busyDemo={busyDemo}
              onLoadDemo={() => void runLoadDemo()}
              onResetGraph={() => void runResetGraph(true)}
              onNavigate={setActiveView}
              onRunAgentPrompt={(prompt) => {
                setQueuedAgentPrompt(prompt);
                setAgentOpen(true);
              }}
              onDismissNudge={(id) => void dismissNudge(user.uid, id)}
            />
          )}

          {activeView === 'discover' && (
            <OnboardingDiscover
              profile={profile}
              onSaveDiscoverResults={handleSaveDiscoverResults}
            />
          )}

          {activeView === 'roadmap' && (
            <RoadmapView
              graph={graph}
              onReplaceRoadmap={async (targetRole, ms) => {
                const prevScore = profile.readinessScore;
                const nextScore = Math.max(15, prevScore);
                await updateTargetRolePivot(
                  user.uid,
                  targetRole,
                  profile.targetDeadline,
                  nextScore
                );
                await replaceMilestonesBatch(user.uid, ms);
                const nextProfile: UserProfile = {
                  ...profile,
                  targetRole,
                  readinessScore: nextScore,
                };
                const nextMs: RoadmapMilestone[] = ms.map((m, idx) => ({
                  id: `ms_${idx + 1}`,
                  uid: user.uid,
                  order: idx + 1,
                  weekStart: m.weekStart,
                  weekEnd: m.weekEnd,
                  title: m.title,
                  moduleTag: (m.moduleTag as RoadmapMilestone['moduleTag']) || 'learn',
                  linkedSkills: m.linkedSkills,
                  estimatedHours: m.estimatedHours,
                  status: m.status || 'todo',
                  whyThisNow: m.whyThisNow,
                }));
                await syncIdentityFromGraph({
                  nextProfile,
                  nextMilestones: nextMs,
                  prevScore,
                  chainPrefix: `Generated ${ms.length}-step Roadmap for ${targetRole}`,
                  targetModule: 'roadmap',
                });
              }}
              onToggleMilestone={async (id, nextStatus) => {
                await updateMilestoneStatus(user.uid, id, nextStatus);
                const ms = milestones.find((m) => m.id === id);
                if (ms && nextStatus === 'done') {
                  logActivity(
                    `Completed Roadmap Step ${ms.order}: ${ms.title}`,
                    'Milestone marked done.',
                    'roadmap'
                  );
                }
              }}
              onEditMilestoneTitle={async (m, newTitle) => {
                await replaceMilestonesBatch(
                  user.uid,
                  milestones.map((item) =>
                    item.id === m.id ? { ...item, title: newTitle } : item
                  )
                );
              }}
              onNavigate={setActiveView}
            />
          )}

          {activeView === 'learn' && (
            <LearnUpskillView
              graph={graph}
              onSaveSkillPlan={async (gaps) => {
                await upsertSkillsBatch(
                  user.uid,
                  gaps.map((g) => ({
                    name: g.skillName,
                    category: g.category,
                    status: 'gap',
                    priority: g.priority,
                    source: 'onboarding',
                    whyRequired: g.whyRequired,
                    resources: g.resources,
                  }))
                );
              }}
              onMarkSkillLearning={async (skill) => {
                await upsertSkillsBatch(user.uid, [
                  {
                    name: skill.name,
                    category: skill.category,
                    status: 'learning',
                    priority: skill.priority,
                    source: skill.source,
                    whyRequired: skill.whyRequired,
                    quizScore: skill.quizScore,
                    resources: skill.resources,
                  },
                ]);
              }}
              onMarkSkillVerified={async (skill, score) => {
                const prevScore = profile.readinessScore;
                await upsertSkillsBatch(user.uid, [
                  {
                    name: skill.name,
                    category: skill.category,
                    status: 'verified',
                    priority: skill.priority,
                    source: 'quiz',
                    whyRequired: skill.whyRequired,
                    quizScore: score,
                    resources: skill.resources,
                  },
                ]);
                const nextSkills = skills.map((s) =>
                  s.id === skill.id ? { ...s, status: 'verified' as const, quizScore: score } : s
                );
                const verifiedNames = nextSkills
                  .filter((s) => s.status === 'verified')
                  .map((s) => s.name.toLowerCase());

                // Automatically complete matching 'learn' roadmap milestones whose linked skills are now verified
                const sortedMs = [...milestones].sort((a, b) => a.order - b.order);
                const updatedMilestones: string[] = [];
                const nextMilestones = [...milestones];
                for (let idx = 0; idx < sortedMs.length; idx++) {
                  const m = sortedMs[idx];
                  if (m.status === 'done') continue;
                  const skillLower = skill.name.toLowerCase();
                  const linkedMatch =
                    m.linkedSkills.some(
                      (ls) =>
                        ls.toLowerCase().includes(skillLower) ||
                        skillLower.includes(ls.toLowerCase())
                    ) ||
                    (m.moduleTag === 'learn' && m.title.toLowerCase().includes(skillLower));

                  if (!linkedMatch) continue;
                  const allLinkedVerified =
                    m.linkedSkills.length === 0 ||
                    m.linkedSkills.every((ls) =>
                      verifiedNames.some(
                        (vn) => vn.includes(ls.toLowerCase()) || ls.toLowerCase().includes(vn)
                      )
                    );
                  if (allLinkedVerified) {
                    await updateMilestoneStatus(user.uid, m.id, 'done');
                    updatedMilestones.push(`Step ${idx + 1}`);
                    const msIdx = nextMilestones.findIndex((item) => item.id === m.id);
                    if (msIdx >= 0) {
                      nextMilestones[msIdx] = { ...nextMilestones[msIdx], status: 'done' };
                    }
                  }
                }

                await syncReadiness(nextSkills, projects, profile);
                const newReadinessScore = await syncIdentityFromGraph({
                  nextSkills,
                  nextMilestones,
                  nextProfile: profile,
                  prevScore,
                  chainPrefix: `Verified ${skill.name}${
                    updatedMilestones.length ? ` → Roadmap ${updatedMilestones.join(', ')} done` : ''
                  }`,
                  detail: `Passed verification quiz (${score}%) and auto-synced Roadmap, ATS Resume skills, and Readiness.`,
                  targetModule: 'learn',
                });
                return { updatedMilestones, newReadinessScore };
              }}
              onNavigate={setActiveView}
            />
          )}

          {activeView === 'build' && (
            <BuildShowcaseView
              graph={graph}
              onNavigate={setActiveView}
              onAddProject={async (proj) => {
                const newId = await createPortfolioProject(user.uid, proj);
                const nextProjects: PortfolioProject[] = [
                  ...projects,
                  {
                    id: newId || `proj_${Date.now()}`,
                    uid: user.uid,
                    title: proj.title,
                    targetRole: proj.targetRole,
                    problemStatement: proj.problemStatement,
                    techStack: proj.techStack,
                    tasks: proj.tasks.map((t) => ({ ...t, done: false })),
                    rubric: proj.rubric,
                    status: 'in_progress',
                    githubUrl: '',
                    writeUpSummary: '',
                    writeUpBullets: [],
                    whyRecommended: proj.whyRecommended,
                  },
                ];
                const prevScore = profile.readinessScore;
                const nextScore = await syncReadiness(skills, nextProjects, profile);
                logActivity(
                  `Scoped project: ${proj.title} → Readiness ${prevScore} → ${nextScore}`,
                  'Added project checklist and rubric to 04. Build & Showcase.',
                  'build'
                );
              }}
              onUpdateProject={async (projectId, patch) => {
                const prevScore = profile.readinessScore;
                await updatePortfolioProject(user.uid, projectId, patch);
                const nextProjects = projects.map((p) =>
                  p.id === projectId
                    ? {
                        ...p,
                        status: patch.status,
                        githubUrl: patch.githubUrl,
                        writeUpSummary: patch.writeUpSummary ?? p.writeUpSummary,
                        writeUpBullets: patch.writeUpBullets ?? p.writeUpBullets,
                      }
                    : p
                );

                // Cross-module auto-update: when a project ships, auto-complete matching 'build' roadmap milestone
                const nextMilestones = [...milestones];
                let completedStepLabel = '';
                const shipped = projects.find((p) => p.id === projectId);
                if (patch.status === 'completed') {
                  const sortedMs = [...milestones].sort((a, b) => a.order - b.order);
                  const buildCandidate = sortedMs.find((m) => {
                    if (m.status === 'done' || m.moduleTag !== 'build') return false;
                    if (!shipped) return true;
                    const techLower = shipped.techStack.map((t) => t.toLowerCase());
                    return (
                      m.linkedSkills.length === 0 ||
                      m.linkedSkills.some((ls) =>
                        techLower.some(
                          (tl) => tl.includes(ls.toLowerCase()) || ls.toLowerCase().includes(tl)
                        )
                      )
                    );
                  });
                  const fallbackBuild =
                    buildCandidate || sortedMs.find((m) => m.status !== 'done' && m.moduleTag === 'build');
                  if (fallbackBuild) {
                    await updateMilestoneStatus(user.uid, fallbackBuild.id, 'done');
                    completedStepLabel = `Step ${fallbackBuild.order}`;
                    const msIdx = nextMilestones.findIndex((item) => item.id === fallbackBuild.id);
                    if (msIdx >= 0) {
                      nextMilestones[msIdx] = { ...nextMilestones[msIdx], status: 'done' };
                    }
                  }
                  await syncReadiness(skills, nextProjects, profile);
                  await syncIdentityFromGraph({
                    nextProjects,
                    nextMilestones,
                    nextProfile: profile,
                    prevScore,
                    chainPrefix: `Shipped ${shipped?.title || 'Project'}${
                      completedStepLabel ? ` → Roadmap ${completedStepLabel} done` : ''
                    }`,
                    detail: 'Project impact bullets synced to ATS Resume and Public Portfolio.',
                    targetModule: 'build',
                  });
                } else {
                  await syncReadiness(skills, nextProjects, profile);
                }
              }}
            />
          )}

          {activeView === 'opportunities' && (
            <OpportunitiesView
              graph={graph}
              onSaveOpportunities={(opps) => saveOpportunitiesBatch(user.uid, opps)}
              onUpdateStatus={(oppId, status) => updateOpportunityStatus(user.uid, oppId, status)}
            />
          )}

          {activeView === 'identity' && (
            <IdentityView
              graph={graph}
              onSaveIdentity={async (identity) => {
                const prevScore = profile.readinessScore;
                await updateIdentityFields(user.uid, identity);
                if (identity.readinessScore !== prevScore) {
                  logActivity(
                    `Identity saved → Readiness ${prevScore} → ${identity.readinessScore}`,
                    'Updated LinkedIn, ATS summary, and GitHub README.',
                    'identity'
                  );
                }
              }}
            />
          )}

          {activeView === 'jobs' && (
            <JobsInterviewView
              graph={graph}
              onSaveApplication={async (app) => {
                await saveJobApplication(user.uid, app);
                if (app.status === 'applied' || app.status === 'tailored') {
                  logActivity(
                    `${app.status === 'applied' ? 'Applied to' : 'Tailored JD for'} ${app.role} @ ${app.company}`,
                    'Application funnel and Overview KPIs updated.',
                    'jobs'
                  );
                }
              }}
              onRecordInterviewWeakness={async (skillTag) => {
                await upsertSkillsBatch(user.uid, [
                  {
                    name: skillTag,
                    category: 'core',
                    status: 'gap',
                    priority: 'high',
                    source: 'interview',
                    whyRequired:
                      'Identified during Mock Interview as an area to strengthen before applying.',
                  },
                ]);
                await createOrUpdateNudge(user.uid, `nudge_interview_${skillTag}`, {
                  triggerType: 'interview_gap',
                  title: `Mock Interview surfaced a gap: ${skillTag}`,
                  why: 'Practicing this skill and passing its verification quiz will raise your interview confidence.',
                  suggestedPrompt: `Quiz me on ${skillTag} or suggest a quick resource to close my mock interview gap.`,
                  targetModule: 'learn',
                });
                logActivity(
                  `Mock Interview flagged gap: ${skillTag} → Added to 03. Learn & Upskill`,
                  'Created practice gap and proactive nudge.',
                  'learn'
                );
              }}
            />
          )}
        </main>
      </div>

      <AgentDrawer
        open={agentOpen}
        onClose={() => setAgentOpen(false)}
        graph={graph}
        queuedPrompt={queuedAgentPrompt}
        onConsumeQueuedPrompt={() => setQueuedAgentPrompt(null)}
        onApplyMutation={handleApplyMutation}
        historySyncVersion={agentSyncVersion}
      />
    </div>
  );
}
