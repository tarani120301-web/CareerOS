export type ModuleViewId =
  | 'overview'
  | 'discover'
  | 'roadmap'
  | 'learn'
  | 'build'
  | 'opportunities'
  | 'identity'
  | 'jobs';

export interface DiscoveredPath {
  role: string;
  matchScore: number;
  whyFit: string;
  branchLeverage: string;
  timeToReadyWeeks: number;
  coreSkillsPreview: string[];
  firstStep: string;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  branch: string;
  year: number;
  hoursPerWeek: number;
  interests: string[];
  strengths: string[];
  constraintsText: string;
  onboardingCompleted: boolean;
  discoveredPaths: DiscoveredPath[];
  targetRole: string | null;
  targetDeadline: string;
  readinessScore: number;
  identityHeadline: string;
  identityAbout: string;
  identityResumeSummary: string;
  identityGithubReadme: string;
  identityWhyScore: string;
  identityTopFixes: string[];
}

export interface SkillResource {
  title: string;
  url: string;
  type: 'docs' | 'course' | 'practice';
}

export interface SkillNode {
  id: string;
  uid: string;
  name: string;
  category: 'core' | 'tool' | 'framework' | 'soft';
  status: 'gap' | 'learning' | 'verified';
  priority: 'high' | 'medium' | 'low';
  source: 'onboarding' | 'quiz' | 'project' | 'manual' | 'interview';
  whyRequired: string;
  quizScore: number;
  resources: SkillResource[];
}

export interface RoadmapMilestone {
  id: string;
  uid: string;
  weekStart: number;
  weekEnd: number;
  title: string;
  moduleTag: 'learn' | 'build' | 'opportunity' | 'identity' | 'apply';
  linkedSkills: string[];
  estimatedHours: number;
  status: 'todo' | 'in_progress' | 'done';
  whyThisNow: string;
  order: number;
}

export interface ProjectTask {
  id: string;
  label: string;
  done: boolean;
}

export interface PortfolioProject {
  id: string;
  uid: string;
  title: string;
  targetRole: string;
  problemStatement: string;
  techStack: string[];
  tasks: ProjectTask[];
  rubric: string[];
  status: 'planned' | 'in_progress' | 'completed';
  githubUrl: string;
  writeUpSummary: string;
  writeUpBullets: string[];
  whyRecommended: string;
}

export interface OpportunityItem {
  id: string;
  uid: string;
  title: string;
  type: 'hackathon' | 'oss' | 'competition';
  deadline: string;
  url: string;
  sourceTitle: string;
  fitScore: number;
  fitReason: string;
  status: 'saved' | 'applied' | 'completed';
}

export interface JobApplication {
  id: string;
  uid: string;
  company: string;
  role: string;
  url: string;
  sourceTitle: string;
  matchScore: number;
  jdGaps: string[];
  tailoredBullets: string[];
  coverLetter: string;
  status: 'saved' | 'tailored' | 'applied';
}

export interface ProactiveNudge {
  id: string;
  uid: string;
  triggerType: 'seeded_calendar' | 'milestone_rule' | 'readiness_jump' | 'interview_gap';
  title: string;
  why: string;
  suggestedPrompt: string;
  targetModule: string;
  dismissed: boolean;
}

export interface CareerProfileGraphSnapshot {
  profile: UserProfile;
  skills: SkillNode[];
  milestones: RoadmapMilestone[];
  projects: PortfolioProject[];
  opportunities: OpportunityItem[];
  applications: JobApplication[];
}

export interface AgentToolTrace {
  tool: string;
  fnName?: string;
  summary: string;
  sources?: Array<{ title: string; uri: string }>;
}

export interface ActivityFeedItem {
  id: string;
  timestamp: number;
  chain: string;
  detail: string;
  module: ModuleViewId;
}

export interface ProposedGraphMutation {
  id: string;
  type:
    | 'set_target_role'
    | 'replace_roadmap'
    | 'add_skill_gaps'
    | 'add_project'
    | 'update_identity'
    | 'save_opportunities'
    | 'save_application';
  title: string;
  why: string;
  requiresConfirmation: boolean;
  payload: Record<string, unknown>;
}

export interface AgentChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  toolTrace?: AgentToolTrace[];
  proposedMutations?: ProposedGraphMutation[];
  mutationStatus?: Record<string, 'pending' | 'applied' | 'dismissed'>;
}
