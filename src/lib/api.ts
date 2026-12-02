import type {
  AgentChatMessage,
  AgentToolTrace,
  CareerProfileGraphSnapshot,
  DiscoveredPath,
  ProposedGraphMutation,
} from '../types/career';

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  discover: (input: {
    branch: string;
    year: number;
    hoursPerWeek: number;
    interests: string[];
    strengths: string[];
    constraintsText: string;
  }) =>
    postJson<{ interpretationNote: string; topPaths: DiscoveredPath[] }>(
      '/api/modules/discover',
      input
    ),

  roadmap: (input: {
    graph: CareerProfileGraphSnapshot;
    targetRole: string;
    hoursPerWeek?: number;
    horizonWeeks?: number;
    previousRole?: string | null;
  }) =>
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
    }>('/api/modules/roadmap', input),

  roadmapReplan: (input: {
    graph: CareerProfileGraphSnapshot;
    targetRole: string;
    hoursPerWeek?: number;
    horizonWeeks?: number;
    daysLeft?: number | null;
    reason?: string;
  }) =>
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
    }>('/api/modules/roadmap', { mode: 'replan', ...input }),

  learnPlan: (input: { graph: CareerProfileGraphSnapshot; targetRole?: string }) =>
    postJson<{
      summary: string;
      gaps: Array<{
        skillName: string;
        category: string;
        priority: string;
        whyRequired: string;
        resources: Array<{ title: string; url: string; type: string }>;
      }>;
    }>('/api/modules/learn', { mode: 'plan', ...input }),

  learnQuiz: (input: { topic: string; targetRole: string }) =>
    postJson<{
      topic: string;
      questions: Array<{
        id: string;
        question: string;
        options: string[];
        correctIndex: number;
        explanation: string;
      }>;
    }>('/api/modules/learn', { mode: 'quiz', ...input }),

  learnExplain: (input: { skillName: string; targetRole: string; branch?: string }) =>
    postJson<{
      skillName: string;
      analogyTitle: string;
      simpleExplanation: string;
      realWorldExample: string;
      keyTakeaway: string;
    }>('/api/modules/learn', { mode: 'explain', ...input }),

  learnFlashcards: (input: { skillName: string; targetRole: string }) =>
    postJson<{
      skillName: string;
      cards: Array<{
        id: string;
        front: string;
        back: string;
        hint: string;
      }>;
    }>('/api/modules/learn', { mode: 'flashcards', ...input }),

  proposeProject: (input: {
    graph: CareerProfileGraphSnapshot;
    difficulty?: string;
    weekendCount?: number;
  }) =>
    postJson<{
      title: string;
      problemStatement: string;
      techStack: string[];
      tasks: Array<{ id: string; label: string }>;
      rubric: string[];
      whyRecommended: string;
    }>('/api/modules/build', { mode: 'propose', ...input }),

  projectWriteUp: (input: {
    title: string;
    targetRole: string;
    problemStatement: string;
    techStack: string[];
    completedTasks: string[];
  }) =>
    postJson<{ summary: string; impactBullets: string[] }>('/api/modules/build', {
      mode: 'writeup',
      ...input,
    }),

  opportunities: (input: { graph: CareerProfileGraphSnapshot; focus?: string }) =>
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
    }>('/api/modules/opportunities', input),

  identity: (input: { graph: CareerProfileGraphSnapshot }) =>
    postJson<{
      headline: string;
      about: string;
      resumeSummary: string;
      githubReadmeMd: string;
      readinessScore: number;
      whyScore: string;
      topFixes: string[];
    }>('/api/modules/identity', input),

  jobsSearch: (input: { graph: CareerProfileGraphSnapshot; query?: string }) =>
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
    }>('/api/modules/jobs', { mode: 'search', ...input }),

  jdTailor: (input: {
    graph: CareerProfileGraphSnapshot;
    company: string;
    role: string;
    jobDescription: string;
  }) =>
    postJson<{
      matchScore: number;
      jdGaps: string[];
      honestAssessment: string;
      tailoredBullets: string[];
      coverLetter: string;
    }>('/api/modules/jobs', { mode: 'jd_tailor', ...input }),

  mockInterview: (input: {
    graph: CareerProfileGraphSnapshot;
    role: string;
    question?: string;
    studentAnswer?: string;
  }) =>
    postJson<{
      nextQuestion: string;
      hasEvaluation: boolean;
      score: number;
      strengths: string[];
      improvements: string[];
      weaknessSkillTag: string;
    }>('/api/modules/jobs', { mode: 'mock_interview', ...input }),

  agentChat: (input: {
    message: string;
    history: Array<Pick<AgentChatMessage, 'role' | 'text'>>;
    graph: CareerProfileGraphSnapshot;
  }) =>
    postJson<{
      reply: string;
      toolTrace: AgentToolTrace[];
      proposedMutations: ProposedGraphMutation[];
    }>('/api/agent/chat', input),
};
