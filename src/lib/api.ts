import { callGemini, formatFriendlyError } from './callGemini';
import {
  fallbackAgentChat,
  fallbackBootstrapPlan,
  fallbackDiscover,
  fallbackIdentity,
  fallbackJdTailor,
  fallbackJobsSearch,
  fallbackLearnPlan,
  fallbackMockInterview,
  fallbackOpportunities,
  fallbackProjectSpec,
  fallbackProjectWriteUp,
  fallbackQuiz,
  fallbackRoadmap,
  fallbackStudyPack,
} from './moduleFallbacks';
import type {
  AgentChatMessage,
  AgentToolTrace,
  CareerProfileGraphSnapshot,
  DiscoveredPath,
  ProposedGraphMutation,
} from '../types/career';

export type ApiAiMeta = {
  _fromCache?: boolean;
  _isSampleFallback?: boolean;
};

async function postJson<T>(url: string, body: unknown): Promise<T & { _aiFallback?: boolean; _aiNotice?: string }> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      formatFriendlyError((data as { error?: string }).error, `Request failed (${res.status})`)
    );
  }
  return data as T & { _aiFallback?: boolean; _aiNotice?: string };
}

function withMeta<T>(res: { data: T; fromCache: boolean; isSampleFallback: boolean }): T & ApiAiMeta {
  return {
    ...res.data,
    _fromCache: res.fromCache,
    _isSampleFallback: res.isSampleFallback,
  };
}

export const api = {
  discover: async (
    input: {
      branch: string;
      year: number;
      hoursPerWeek: number;
      interests: string[];
      strengths: string[];
      constraintsText: string;
    },
    opts?: { bypassCache?: boolean }
  ) => {
    const res = await callGemini({
      moduleKey: 'discover',
      promptInput: input,
      bypassCache: opts?.bypassCache,
      fetcher: () =>
        postJson<{ interpretationNote: string; topPaths: DiscoveredPath[] }>(
          '/api/modules/discover',
          { ...input, bypassCache: opts?.bypassCache }
        ),
      fallback: () => fallbackDiscover(input),
    });
    return withMeta(res);
  },

  roadmap: async (
    input: {
      graph: CareerProfileGraphSnapshot;
      targetRole: string;
      hoursPerWeek?: number;
      horizonWeeks?: number;
      previousRole?: string | null;
    },
    opts?: { bypassCache?: boolean }
  ) => {
    const res = await callGemini({
      moduleKey: 'roadmap',
      promptInput: {
        targetRole: input.targetRole,
        hoursPerWeek: input.hoursPerWeek || input.graph.profile.hoursPerWeek,
        horizonWeeks: input.horizonWeeks || 8,
        previousRole: input.previousRole,
        verifiedSkills: input.graph.skills.filter((s) => s.status === 'verified').map((s) => s.name),
      },
      bypassCache: opts?.bypassCache,
      fetcher: () =>
        postJson<{
          adaptationSummary: string;
          milestones: Array<{
            weekStart: number;
            weekEnd: number;
            title: string;
            moduleTag: string;
            linkedSkills: string[];
            estimatedHours: number;
            whyThisNow: string;
          }>;
        }>('/api/modules/roadmap', { ...input, bypassCache: opts?.bypassCache }),
      fallback: () => {
        const fb = fallbackRoadmap({
          targetRole: input.targetRole,
          branch: input.graph.profile.branch,
          hoursPerWeek: input.hoursPerWeek || input.graph.profile.hoursPerWeek,
          horizonWeeks: input.horizonWeeks || 8,
          previousRole: input.previousRole,
        });
        return { adaptationSummary: fb.adaptationSummary, milestones: fb.milestones };
      },
    });
    return withMeta(res);
  },

  bootstrapPlan: async (
    input: {
      graph: CareerProfileGraphSnapshot;
      targetRole: string;
      hoursPerWeek?: number;
      horizonWeeks?: number;
      previousRole?: string | null;
    },
    opts?: { bypassCache?: boolean }
  ) => {
    const res = await callGemini({
      moduleKey: 'bootstrap_plan',
      promptInput: {
        targetRole: input.targetRole,
        branch: input.graph.profile.branch,
        year: input.graph.profile.year,
        hoursPerWeek: input.hoursPerWeek || input.graph.profile.hoursPerWeek,
        horizonWeeks: input.horizonWeeks || 8,
        previousRole: input.previousRole,
      },
      bypassCache: opts?.bypassCache,
      fetcher: () =>
        postJson<{
          adaptationSummary: string;
          milestones: Array<{
            weekStart: number;
            weekEnd: number;
            title: string;
            moduleTag: string;
            linkedSkills: string[];
            estimatedHours: number;
            whyThisNow: string;
          }>;
          skillGaps: Array<{
            skillName: string;
            category: string;
            priority: string;
            whyRequired: string;
            resources: Array<{ title: string; url: string; type: string }>;
          }>;
          identity: {
            headline: string;
            about: string;
            resumeSummary: string;
            githubReadmeMd: string;
            readinessScore: number;
            whyScore: string;
            topFixes: string[];
          };
        }>('/api/modules/roadmap', {
          mode: 'bootstrap',
          ...input,
          bypassCache: opts?.bypassCache,
        }),
      fallback: () => fallbackBootstrapPlan(input),
    });
    return withMeta(res);
  },

  roadmapReplan: async (
    input: {
      graph: CareerProfileGraphSnapshot;
      targetRole: string;
      hoursPerWeek?: number;
      horizonWeeks?: number;
      daysLeft?: number | null;
      reason?: string;
    },
    opts?: { bypassCache?: boolean }
  ) => {
    const res = await callGemini({
      moduleKey: 'roadmap_replan',
      promptInput: {
        targetRole: input.targetRole,
        hoursPerWeek: input.hoursPerWeek,
        horizonWeeks: input.horizonWeeks,
        daysLeft: input.daysLeft,
        reason: input.reason,
        doneCount: input.graph.milestones.filter((m) => m.status === 'done').length,
      },
      bypassCache: opts?.bypassCache,
      fetcher: () =>
        postJson<{
          adaptationSummary: string;
          changeHighlights: string[];
          milestones: Array<{
            weekStart: number;
            weekEnd: number;
            title: string;
            moduleTag: string;
            linkedSkills: string[];
            estimatedHours: number;
            whyThisNow: string;
            status?: 'todo' | 'in_progress' | 'done';
          }>;
        }>('/api/modules/roadmap', { mode: 'replan', ...input, bypassCache: opts?.bypassCache }),
      fallback: () =>
        fallbackRoadmap({
          targetRole: input.targetRole,
          branch: input.graph.profile.branch,
          hoursPerWeek: input.hoursPerWeek || input.graph.profile.hoursPerWeek,
          horizonWeeks: input.horizonWeeks || 8,
        }),
    });
    return withMeta(res);
  },

  learnPlan: async (
    input: { graph: CareerProfileGraphSnapshot; targetRole?: string },
    opts?: { bypassCache?: boolean }
  ) => {
    const res = await callGemini({
      moduleKey: 'learn_plan',
      promptInput: {
        targetRole: input.targetRole || input.graph.profile.targetRole,
        branch: input.graph.profile.branch,
        skills: input.graph.skills.map((s) => `${s.name}:${s.status}`),
      },
      bypassCache: opts?.bypassCache,
      fetcher: () =>
        postJson<{
          summary: string;
          gaps: Array<{
            skillName: string;
            category: string;
            priority: string;
            whyRequired: string;
            resources: Array<{ title: string; url: string; type: string }>;
          }>;
        }>('/api/modules/learn', { mode: 'plan', ...input, bypassCache: opts?.bypassCache }),
      fallback: () =>
        fallbackLearnPlan({
          targetRole: input.targetRole || input.graph.profile.targetRole || undefined,
          branch: input.graph.profile.branch,
        }),
    });
    return withMeta(res);
  },

  learnQuiz: async (
    input: { topic: string; targetRole: string },
    opts?: { bypassCache?: boolean }
  ) => {
    const res = await callGemini({
      moduleKey: 'learn_quiz',
      promptInput: input,
      bypassCache: opts?.bypassCache,
      fetcher: () =>
        postJson<{
          topic: string;
          questions: Array<{
            id: string;
            question: string;
            options: string[];
            correctIndex: number;
            explanation: string;
          }>;
        }>('/api/modules/learn', { mode: 'quiz', ...input, bypassCache: opts?.bypassCache }),
      fallback: () => fallbackQuiz(input),
    });
    return withMeta(res);
  },

  // Combined Explain Simply + Flashcards call to conserve Gemini requests
  learnStudyPack: async (
    input: { skillName: string; targetRole: string; branch?: string },
    opts?: { bypassCache?: boolean }
  ) => {
    const res = await callGemini({
      moduleKey: 'learn_study_pack',
      promptInput: input,
      bypassCache: opts?.bypassCache,
      fetcher: () =>
        postJson<{
          skillName: string;
          explanation: {
            skillName: string;
            analogyTitle: string;
            simpleExplanation: string;
            realWorldExample: string;
            keyTakeaway: string;
          };
          cards: Array<{
            id: string;
            front: string;
            back: string;
            hint: string;
          }>;
        }>('/api/modules/learn', { mode: 'study_pack', ...input, bypassCache: opts?.bypassCache }),
      fallback: () => fallbackStudyPack(input),
    });
    return withMeta(res);
  },

  learnExplain: async (
    input: { skillName: string; targetRole: string; branch?: string },
    opts?: { bypassCache?: boolean }
  ) => {
    const pack = await api.learnStudyPack(input, opts);
    return {
      ...pack.explanation,
      _fromCache: pack._fromCache,
      _isSampleFallback: pack._isSampleFallback,
    };
  },

  learnFlashcards: async (
    input: { skillName: string; targetRole: string },
    opts?: { bypassCache?: boolean }
  ) => {
    const pack = await api.learnStudyPack(input, opts);
    return {
      skillName: pack.skillName,
      cards: pack.cards,
      _fromCache: pack._fromCache,
      _isSampleFallback: pack._isSampleFallback,
    };
  },

  proposeProject: async (
    input: {
      graph: CareerProfileGraphSnapshot;
      difficulty?: string;
      weekendCount?: number;
    },
    opts?: { bypassCache?: boolean }
  ) => {
    const res = await callGemini({
      moduleKey: 'build_propose',
      promptInput: {
        role: input.graph.profile.targetRole,
        branch: input.graph.profile.branch,
        difficulty: input.difficulty || 'beginner',
        weekendCount: input.weekendCount || 2,
        skills: input.graph.skills.map((s) => `${s.name}:${s.status}`),
        existingCount: input.graph.projects.length,
      },
      bypassCache: opts?.bypassCache,
      fetcher: () =>
        postJson<{
          title: string;
          problemStatement: string;
          techStack: string[];
          tasks: Array<{ id: string; label: string }>;
          rubric: string[];
          whyRecommended: string;
        }>('/api/modules/build', { mode: 'propose', ...input, bypassCache: opts?.bypassCache }),
      fallback: () => fallbackProjectSpec(input),
    });
    return withMeta(res);
  },

  projectWriteUp: async (
    input: {
      title: string;
      targetRole: string;
      problemStatement: string;
      techStack: string[];
      completedTasks: string[];
    },
    opts?: { bypassCache?: boolean }
  ) => {
    const res = await callGemini({
      moduleKey: 'build_writeup',
      promptInput: input,
      bypassCache: opts?.bypassCache,
      fetcher: () =>
        postJson<{ summary: string; impactBullets: string[] }>('/api/modules/build', {
          mode: 'writeup',
          ...input,
          bypassCache: opts?.bypassCache,
        }),
      fallback: () => fallbackProjectWriteUp(input),
    });
    return withMeta(res);
  },

  opportunities: async (
    input: { graph: CareerProfileGraphSnapshot; focus?: string },
    opts?: { bypassCache?: boolean }
  ) => {
    const res = await callGemini({
      moduleKey: 'opportunities',
      promptInput: {
        targetRole: input.graph.profile.targetRole,
        year: input.graph.profile.year,
        focus: input.focus || '',
      },
      bypassCache: opts?.bypassCache,
      fetcher: () =>
        postJson<{
          opportunities: Array<{
            title: string;
            type: string;
            deadline: string;
            url: string;
            sourceTitle: string;
            fitScore: number;
            fitReason: string;
          }>;
          sources?: Array<{ uri: string; title: string }>;
          groundingNote?: string;
        }>('/api/modules/opportunities', { ...input, bypassCache: opts?.bypassCache }),
      fallback: () => fallbackOpportunities(input),
    });
    return withMeta(res);
  },

  identity: async (
    input: { graph: CareerProfileGraphSnapshot },
    opts?: { bypassCache?: boolean }
  ) => {
    const res = await callGemini({
      moduleKey: 'identity',
      promptInput: {
        branch: input.graph.profile.branch,
        year: input.graph.profile.year,
        targetRole: input.graph.profile.targetRole,
        skills: input.graph.skills.map((s) => `${s.name}:${s.status}`),
        projects: input.graph.projects.map((p) => `${p.title}:${p.status}:${p.writeUpBullets.length}`),
        opps: input.graph.opportunities.length,
      },
      bypassCache: opts?.bypassCache,
      fetcher: () =>
        postJson<{
          headline: string;
          about: string;
          resumeSummary: string;
          githubReadmeMd: string;
          readinessScore: number;
          whyScore: string;
          topFixes: string[];
        }>('/api/modules/identity', { ...input, bypassCache: opts?.bypassCache }),
      fallback: () => fallbackIdentity(input),
    });
    return withMeta(res);
  },

  jobsSearch: async (
    input: { graph: CareerProfileGraphSnapshot; query?: string },
    opts?: { bypassCache?: boolean }
  ) => {
    const res = await callGemini({
      moduleKey: 'jobs_search',
      promptInput: {
        targetRole: input.graph.profile.targetRole,
        branch: input.graph.profile.branch,
        query: input.query || '',
      },
      bypassCache: opts?.bypassCache,
      fetcher: () =>
        postJson<{
          listings: Array<{
            company: string;
            role: string;
            url: string;
            sourceTitle: string;
            matchScore: number;
            whyMatch: string;
          }>;
          sources?: Array<{ uri: string; title: string }>;
          groundingNote?: string;
        }>('/api/modules/jobs', { mode: 'search', ...input, bypassCache: opts?.bypassCache }),
      fallback: () => fallbackJobsSearch(input),
    });
    return withMeta(res);
  },

  jdTailor: async (
    input: {
      graph: CareerProfileGraphSnapshot;
      company: string;
      role: string;
      jobDescription: string;
    },
    opts?: { bypassCache?: boolean }
  ) => {
    const res = await callGemini({
      moduleKey: 'jobs_jd_tailor',
      promptInput: {
        company: input.company,
        role: input.role,
        jobDescription: input.jobDescription,
        verifiedSkills: input.graph.skills.filter((s) => s.status === 'verified').map((s) => s.name),
      },
      bypassCache: opts?.bypassCache,
      fetcher: () =>
        postJson<{
          matchScore: number;
          jdGaps: string[];
          honestAssessment: string;
          tailoredBullets: string[];
          coverLetter: string;
        }>('/api/modules/jobs', { mode: 'jd_tailor', ...input, bypassCache: opts?.bypassCache }),
      fallback: () => fallbackJdTailor(input),
    });
    return withMeta(res);
  },

  mockInterview: async (
    input: {
      graph: CareerProfileGraphSnapshot;
      role: string;
      question?: string;
      studentAnswer?: string;
    },
    opts?: { bypassCache?: boolean }
  ) => {
    const hasAnswer = Boolean(input.studentAnswer && input.studentAnswer.trim().length > 0);
    const res = await callGemini({
      moduleKey: 'jobs_interview',
      promptInput: {
        role: input.role,
        question: input.question || '',
        studentAnswer: input.studentAnswer || '',
      },
      // Always generate fresh opening questions when starting without an answer unless cached answer evaluation
      bypassCache: opts?.bypassCache || !hasAnswer,
      fetcher: () =>
        postJson<{
          nextQuestion: string;
          hasEvaluation: boolean;
          score: number;
          strengths: string[];
          improvements: string[];
          weaknessSkillTag: string;
        }>('/api/modules/jobs', {
          mode: 'mock_interview',
          ...input,
          bypassCache: opts?.bypassCache,
        }),
      fallback: () => fallbackMockInterview(input),
    });
    return withMeta(res);
  },

  agentChat: async (
    input: {
      message: string;
      history: Array<Pick<AgentChatMessage, 'role' | 'text'>>;
      graph: CareerProfileGraphSnapshot;
    },
    opts?: { bypassCache?: boolean }
  ) => {
    const res = await callGemini({
      moduleKey: 'agent_chat',
      promptInput: {
        message: input.message,
        targetRole: input.graph.profile.targetRole,
        skillsCount: input.graph.skills.length,
        milestonesCount: input.graph.milestones.length,
        projectsCount: input.graph.projects.length,
        historyLen: input.history.length,
      },
      bypassCache: opts?.bypassCache,
      fetcher: () =>
        postJson<{
          reply: string;
          toolTrace: AgentToolTrace[];
          proposedMutations: ProposedGraphMutation[];
        }>('/api/agent/chat', input),
      fallback: () => fallbackAgentChat({ message: input.message, graph: input.graph }),
    });
    return withMeta(res);
  },
};
