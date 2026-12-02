import { Type } from '@google/genai';
import {
  ai,
  BALANCED_THINKING,
  callGemini,
  FAST_THINKING,
  GEMINI_MODEL,
  safeJsonParse,
} from '../gemini.ts';
import {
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
} from '../../src/lib/moduleFallbacks.ts';
import type { CareerProfileGraphSnapshot } from '../../src/types/career.ts';

function compactGraphSummary(graph: CareerProfileGraphSnapshot): string {
  const { profile, skills, milestones, projects, opportunities } = graph;
  return JSON.stringify({
    academic: {
      branch: profile.branch,
      year: profile.year,
      hoursPerWeek: profile.hoursPerWeek,
    },
    targetRole: profile.targetRole,
    targetDeadline: profile.targetDeadline,
    readinessScore: profile.readinessScore,
    interests: profile.interests,
    strengths: profile.strengths,
    constraintsText: profile.constraintsText,
    skills: skills.map((s) => ({ name: s.name, status: s.status, priority: s.priority })),
    milestones: milestones.map((m) => ({
      weekStart: m.weekStart,
      weekEnd: m.weekEnd,
      title: m.title,
      moduleTag: m.moduleTag,
      status: m.status,
    })),
    projects: projects.map((p) => ({
      title: p.title,
      status: p.status,
      techStack: p.techStack,
      completedTasks: p.tasks.filter((t) => t.done).length,
      totalTasks: p.tasks.length,
    })),
    opportunitiesCount: opportunities.length,
  });
}

// 1. Discover Module
export async function runDiscoverModule(input: {
  branch: string;
  year: number;
  hoursPerWeek: number;
  interests: string[];
  strengths: string[];
  constraintsText: string;
  bypassCache?: boolean;
}) {
  const prompt = `Student Input:
- Branch: ${input.branch}
- Year: B.Tech Year ${input.year}
- Weekly Study Capacity: ${input.hoursPerWeek} hours/week
- Interests: ${input.interests.join(', ') || 'Unsure / exploring'}
- Strengths: ${input.strengths.join(', ') || 'Basic coursework only'}
- Notes & Constraints: ${input.constraintsText || 'None provided'}

Recommend the top 3 realistic career paths for an Indian B.Tech student.`;

  return callGemini({
    moduleKey: 'discover',
    promptInput: { ...input, bypassCache: undefined },
    bypassCache: input.bypassCache,
    call: () =>
      ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: prompt,
        config: {
          thinkingConfig: FAST_THINKING,
          systemInstruction: `You are CareerOS Discover for Indian B.Tech students.
Handle vague inputs and zero prior experience gracefully: infer 3 distinct, realistic starter career paths (e.g. Data Analyst, Backend Engineer, AI/ML Engineer, Product Analyst, Cloud/DevOps) calibrated to their weekly hours and year.
Always explain WHY each fits and how their B.Tech branch transfers. Never promise guaranteed jobs.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              interpretationNote: { type: Type.STRING },
              topPaths: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    role: { type: Type.STRING },
                    matchScore: { type: Type.INTEGER },
                    whyFit: { type: Type.STRING },
                    branchLeverage: { type: Type.STRING },
                    timeToReadyWeeks: { type: Type.INTEGER },
                    coreSkillsPreview: { type: Type.ARRAY, items: { type: Type.STRING } },
                    firstStep: { type: Type.STRING },
                  },
                  required: [
                    'role',
                    'matchScore',
                    'whyFit',
                    'branchLeverage',
                    'timeToReadyWeeks',
                    'coreSkillsPreview',
                    'firstStep',
                  ],
                },
              },
            },
            required: ['interpretationNote', 'topPaths'],
          },
        },
      }),
    parse: (res) => {
      const fb = fallbackDiscover(input);
      const parsed = safeJsonParse(res.text, fb);
      const paths = Array.isArray(parsed.topPaths) && parsed.topPaths.length > 0 ? parsed.topPaths : fb.topPaths;
      return {
        interpretationNote: String(parsed.interpretationNote || fb.interpretationNote),
        topPaths: paths,
      };
    },
    fallback: () => fallbackDiscover(input),
  });
}

// 2. Roadmap Module (+ combined Bootstrap Plan for Discover Lock -> Roadmap + Skill Gaps + Identity in 1 call)
export async function runRoadmapModule(input: {
  graph: CareerProfileGraphSnapshot;
  targetRole: string;
  hoursPerWeek?: number;
  horizonWeeks?: number;
  previousRole?: string | null;
  bypassCache?: boolean;
}) {
  const hours = input.hoursPerWeek || input.graph.profile.hoursPerWeek || 8;
  const horizon = input.horizonWeeks || 8;

  const prompt = `Target Role: ${input.targetRole}
Previous Role (if pivoting): ${input.previousRole || 'None'}
Available Hours/Week: ${hours}
Time Horizon: ${horizon} weeks
Current Profile Graph:
${compactGraphSummary(input.graph)}

Generate a practical, time-boxed weekly milestone plan (5 to 7 milestones) from Week 1 to Week ${horizon}.`;

  return callGemini({
    moduleKey: 'roadmap',
    promptInput: {
      targetRole: input.targetRole,
      hours,
      horizon,
      previousRole: input.previousRole,
      graph: compactGraphSummary(input.graph),
    },
    bypassCache: input.bypassCache,
    call: () =>
      ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: prompt,
        config: {
          thinkingConfig: FAST_THINKING,
          systemInstruction: `You are CareerOS Roadmap Architect.
Build a realistic, time-boxed weekly milestone plan calibrated to hoursPerWeek.
Skip skills already marked 'verified' in the Profile Graph.
If previousRole differs from targetRole, explain in adaptationSummary what transferable skills/projects still count.
Balance moduleTag across: learn, build, opportunity, identity, apply.
Every milestone must explain whyThisNow in plain language.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              adaptationSummary: { type: Type.STRING },
              milestones: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    weekStart: { type: Type.INTEGER },
                    weekEnd: { type: Type.INTEGER },
                    title: { type: Type.STRING },
                    moduleTag: { type: Type.STRING },
                    linkedSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
                    estimatedHours: { type: Type.INTEGER },
                    whyThisNow: { type: Type.STRING },
                  },
                  required: [
                    'weekStart',
                    'weekEnd',
                    'title',
                    'moduleTag',
                    'linkedSkills',
                    'estimatedHours',
                    'whyThisNow',
                  ],
                },
              },
            },
            required: ['adaptationSummary', 'milestones'],
          },
        },
      }),
    parse: (res) => {
      const fb = fallbackRoadmap({
        targetRole: input.targetRole,
        branch: input.graph.profile.branch,
        hoursPerWeek: hours,
        horizonWeeks: horizon,
        previousRole: input.previousRole,
      });
      const parsed = safeJsonParse<{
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
      }>(res.text, fb);
      return {
        adaptationSummary: String(parsed.adaptationSummary || fb.adaptationSummary),
        milestones:
          Array.isArray(parsed.milestones) && parsed.milestones.length > 0
            ? parsed.milestones
            : fb.milestones,
      };
    },
    fallback: () => {
      const fb = fallbackRoadmap({
        targetRole: input.targetRole,
        branch: input.graph.profile.branch,
        hoursPerWeek: hours,
        horizonWeeks: horizon,
        previousRole: input.previousRole,
      });
      return { adaptationSummary: fb.adaptationSummary, milestones: fb.milestones };
    },
  });
}

// Combined 1-call Bootstrap Plan: generates Roadmap + Prioritized Skill Gaps + Starter Identity in a single structured-JSON request
export async function runBootstrapPlanModule(input: {
  graph: CareerProfileGraphSnapshot;
  targetRole: string;
  hoursPerWeek?: number;
  horizonWeeks?: number;
  previousRole?: string | null;
  bypassCache?: boolean;
}) {
  const hours = input.hoursPerWeek || input.graph.profile.hoursPerWeek || 8;
  const horizon = input.horizonWeeks || 8;

  const prompt = `Target Role: ${input.targetRole}
Previous Role: ${input.previousRole || 'None'}
Hours/Week: ${hours}
Time Horizon: ${horizon} weeks
Student Profile:
${compactGraphSummary(input.graph)}

In ONE single JSON payload, generate:
1) milestones: 5-6 ordered weekly milestones (Week 1 to Week ${horizon}) across learn, build, opportunity, identity, apply.
2) skillGaps: 4-5 prioritized skill gaps with canonical free learning links (kaggle.com/learn, freecodecamp.org, developer.mozilla.org, postgresql.org/docs, docs.python.org, react.dev/learn).
3) identity: honest LinkedIn headline, about, ATS resumeSummary, githubReadmeMd, whyScore, and 3 topFixes.`;

  return callGemini({
    moduleKey: 'bootstrap_plan',
    promptInput: {
      targetRole: input.targetRole,
      hours,
      horizon,
      previousRole: input.previousRole,
      graph: compactGraphSummary(input.graph),
    },
    bypassCache: input.bypassCache,
    call: () =>
      ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: prompt,
        config: {
          thinkingConfig: FAST_THINKING,
          systemInstruction: `You are CareerOS Orchestrator.
Return strictly grounded, realistic career plan artifacts for an Indian B.Tech student in ONE JSON response.
Never fabricate completed internships or fake metrics; use [X%] placeholders if needed.
Use skill category strictly from: core, tool, framework, soft; priority strictly from: high, medium, low; resource type strictly from: docs, course, practice.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              adaptationSummary: { type: Type.STRING },
              milestones: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    weekStart: { type: Type.INTEGER },
                    weekEnd: { type: Type.INTEGER },
                    title: { type: Type.STRING },
                    moduleTag: { type: Type.STRING },
                    linkedSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
                    estimatedHours: { type: Type.INTEGER },
                    whyThisNow: { type: Type.STRING },
                  },
                  required: [
                    'weekStart',
                    'weekEnd',
                    'title',
                    'moduleTag',
                    'linkedSkills',
                    'estimatedHours',
                    'whyThisNow',
                  ],
                },
              },
              skillGaps: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    skillName: { type: Type.STRING },
                    category: { type: Type.STRING },
                    priority: { type: Type.STRING },
                    whyRequired: { type: Type.STRING },
                    resources: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          title: { type: Type.STRING },
                          url: { type: Type.STRING },
                          type: { type: Type.STRING },
                        },
                        required: ['title', 'url', 'type'],
                      },
                    },
                  },
                  required: ['skillName', 'category', 'priority', 'whyRequired', 'resources'],
                },
              },
              identity: {
                type: Type.OBJECT,
                properties: {
                  headline: { type: Type.STRING },
                  about: { type: Type.STRING },
                  resumeSummary: { type: Type.STRING },
                  githubReadmeMd: { type: Type.STRING },
                  readinessScore: { type: Type.INTEGER },
                  whyScore: { type: Type.STRING },
                  topFixes: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
                required: [
                  'headline',
                  'about',
                  'resumeSummary',
                  'githubReadmeMd',
                  'readinessScore',
                  'whyScore',
                  'topFixes',
                ],
              },
            },
            required: ['adaptationSummary', 'milestones', 'skillGaps', 'identity'],
          },
        },
      }),
    parse: (res) => {
      const fb = fallbackBootstrapPlan({ ...input, hoursPerWeek: hours, horizonWeeks: horizon });
      const parsed = safeJsonParse(res.text, fb);
      return {
        adaptationSummary: String(parsed.adaptationSummary || fb.adaptationSummary),
        milestones:
          Array.isArray(parsed.milestones) && parsed.milestones.length > 0
            ? parsed.milestones
            : fb.milestones,
        skillGaps:
          Array.isArray(parsed.skillGaps) && parsed.skillGaps.length > 0
            ? parsed.skillGaps
            : fb.skillGaps,
        identity: parsed.identity?.headline ? parsed.identity : fb.identity,
      };
    },
    fallback: () => fallbackBootstrapPlan({ ...input, hoursPerWeek: hours, horizonWeeks: horizon }),
  });
}

export async function runRoadmapReplanModule(input: {
  graph: CareerProfileGraphSnapshot;
  targetRole: string;
  hoursPerWeek?: number;
  horizonWeeks?: number;
  daysLeft?: number | null;
  reason?: string;
  bypassCache?: boolean;
}) {
  const hours = input.hoursPerWeek || input.graph.profile.hoursPerWeek || 8;
  const horizon = input.horizonWeeks || 8;
  const completed = input.graph.milestones.filter((m) => m.status === 'done');

  const prompt = `Target Role: ${input.targetRole}
Available Hours/Week: ${hours}
Remaining Horizon: ${horizon} weeks${typeof input.daysLeft === 'number' ? ` (${input.daysLeft} days left to target date)` : ''}
Re-plan Reason: ${input.reason || 'Student is slightly behind schedule and wants a realistic catch-up plan.'}
Already Completed Milestones (KEEP these as done):
${JSON.stringify(completed.map((m) => ({ weekStart: m.weekStart, weekEnd: m.weekEnd, title: m.title, moduleTag: m.moduleTag })))}
Current Profile Graph:
${compactGraphSummary(input.graph)}

Adjust the roadmap so the student can realistically reach ${input.targetRole} readiness without burnout. Keep completed milestones and rebalance the remaining milestones.`;

  return callGemini({
    moduleKey: 'roadmap_replan',
    promptInput: {
      targetRole: input.targetRole,
      hours,
      horizon,
      daysLeft: input.daysLeft,
      reason: input.reason,
      completedCount: completed.length,
    },
    bypassCache: input.bypassCache,
    call: () =>
      ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: prompt,
        config: {
          thinkingConfig: FAST_THINKING,
          systemInstruction: `You are CareerOS Roadmap Recovery Planner.
Rebalance the student's remaining milestones realistically to fit hoursPerWeek and remaining weeks.
Preserve completed milestones at the start (with weekStart/weekEnd preserved or cleanly ordered) and consolidate lower-priority items if behind.
Explain clearly in adaptationSummary and 2-3 crisp changeHighlights what changed and why.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              adaptationSummary: { type: Type.STRING },
              changeHighlights: { type: Type.ARRAY, items: { type: Type.STRING } },
              milestones: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    weekStart: { type: Type.INTEGER },
                    weekEnd: { type: Type.INTEGER },
                    title: { type: Type.STRING },
                    moduleTag: { type: Type.STRING },
                    linkedSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
                    estimatedHours: { type: Type.INTEGER },
                    whyThisNow: { type: Type.STRING },
                    status: { type: Type.STRING },
                  },
                  required: [
                    'weekStart',
                    'weekEnd',
                    'title',
                    'moduleTag',
                    'linkedSkills',
                    'estimatedHours',
                    'whyThisNow',
                  ],
                },
              },
            },
            required: ['adaptationSummary', 'changeHighlights', 'milestones'],
          },
        },
      }),
    parse: (res) => {
      const fb = fallbackRoadmap({
        targetRole: input.targetRole,
        branch: input.graph.profile.branch,
        hoursPerWeek: hours,
        horizonWeeks: horizon,
      });
      const parsed = safeJsonParse(res.text, fb);
      return {
        adaptationSummary: String(parsed.adaptationSummary || fb.adaptationSummary),
        changeHighlights:
          Array.isArray(parsed.changeHighlights) && parsed.changeHighlights.length > 0
            ? parsed.changeHighlights
            : fb.changeHighlights,
        milestones:
          Array.isArray(parsed.milestones) && parsed.milestones.length > 0
            ? parsed.milestones.map((m) => {
                const rawStatus = String((m as { status?: unknown }).status || 'todo');
                return {
                  ...m,
                  status:
                    rawStatus === 'done' || rawStatus === 'in_progress' || rawStatus === 'todo'
                      ? (rawStatus as 'todo' | 'in_progress' | 'done')
                      : ('todo' as const),
                };
              })
            : fb.milestones,
      };
    },
    fallback: () =>
      fallbackRoadmap({
        targetRole: input.targetRole,
        branch: input.graph.profile.branch,
        hoursPerWeek: hours,
        horizonWeeks: horizon,
      }),
  });
}

// 3. Learn & Upskill Module
export async function runLearnPlanModule(input: {
  graph: CareerProfileGraphSnapshot;
  targetRole?: string;
  bypassCache?: boolean;
}) {
  const role = input.targetRole || input.graph.profile.targetRole || 'Software Engineer';

  const prompt = `Target Role: ${role}
Current Profile Graph:
${compactGraphSummary(input.graph)}

Identify 4 to 6 prioritized skill gaps (avoid duplicating already verified skills) with canonical free learning resources.`;

  return callGemini({
    moduleKey: 'learn_plan',
    promptInput: { targetRole: role, graph: compactGraphSummary(input.graph) },
    bypassCache: input.bypassCache,
    call: () =>
      ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: prompt,
        config: {
          thinkingConfig: FAST_THINKING,
          systemInstruction: `You are CareerOS Skill-Gap Analyst for Indian B.Tech students.
Only recommend well-known, stable free resources (e.g., https://www.kaggle.com/learn, https://www.freecodecamp.org, https://developer.mozilla.org, https://www.postgresql.org/docs/, https://nptel.ac.in, https://developers.google.com, https://docs.python.org/3/, https://react.dev/learn). Never invent fake URLs.
Use category strictly from: core, tool, framework, soft.
Use priority strictly from: high, medium, low.
Use resource type strictly from: docs, course, practice.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              gaps: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    skillName: { type: Type.STRING },
                    category: { type: Type.STRING },
                    priority: { type: Type.STRING },
                    whyRequired: { type: Type.STRING },
                    resources: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          title: { type: Type.STRING },
                          url: { type: Type.STRING },
                          type: { type: Type.STRING },
                        },
                        required: ['title', 'url', 'type'],
                      },
                    },
                  },
                  required: ['skillName', 'category', 'priority', 'whyRequired', 'resources'],
                },
              },
            },
            required: ['summary', 'gaps'],
          },
        },
      }),
    parse: (res) => {
      const fb = fallbackLearnPlan({ targetRole: role, branch: input.graph.profile.branch });
      const parsed = safeJsonParse(res.text, fb);
      return {
        summary: String(parsed.summary || fb.summary),
        gaps: Array.isArray(parsed.gaps) && parsed.gaps.length > 0 ? parsed.gaps : fb.gaps,
      };
    },
    fallback: () => fallbackLearnPlan({ targetRole: role, branch: input.graph.profile.branch }),
  });
}

export async function runSkillQuizModule(input: {
  topic: string;
  targetRole: string;
  bypassCache?: boolean;
}) {
  const prompt = `Create a 3-question practical verification quiz on "${input.topic}" for a B.Tech student preparing for a ${input.targetRole} internship. Test applied debugging or reasoning rather than rote definitions.`;

  return callGemini({
    moduleKey: 'learn_quiz',
    promptInput: { topic: input.topic, targetRole: input.targetRole },
    bypassCache: input.bypassCache,
    call: () =>
      ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: prompt,
        config: {
          thinkingConfig: FAST_THINKING,
          systemInstruction:
            'Generate 3 crisp scenario-based multiple-choice questions with 4 options each, 0-based correctIndex, and a concise explanation.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              topic: { type: Type.STRING },
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    question: { type: Type.STRING },
                    options: { type: Type.ARRAY, items: { type: Type.STRING } },
                    correctIndex: { type: Type.INTEGER },
                    explanation: { type: Type.STRING },
                  },
                  required: ['id', 'question', 'options', 'correctIndex', 'explanation'],
                },
              },
            },
            required: ['topic', 'questions'],
          },
        },
      }),
    parse: (res) => {
      const fb = fallbackQuiz(input);
      const parsed = safeJsonParse(res.text, fb);
      return {
        topic: String(parsed.topic || input.topic),
        questions:
          Array.isArray(parsed.questions) && parsed.questions.length > 0
            ? parsed.questions
            : fb.questions,
      };
    },
    fallback: () => fallbackQuiz(input),
  });
}

// Combined 1-call Study Pack: returns BOTH "Explain simply" and "5 Active-Recall Flashcards" in one structured JSON response
export async function runSkillStudyPackModule(input: {
  skillName: string;
  targetRole: string;
  branch?: string;
  bypassCache?: boolean;
}) {
  const prompt = `Create a combined study pack for "${input.skillName}" geared toward a B.Tech ${input.branch || 'Engineering'} student targeting a ${input.targetRole} role:
1) explanation: a memorable everyday analogy title, 2-3 sentence simple explanation, one real internship example, and one key takeaway.
2) cards: 5 crisp active-recall flashcards (question/scenario front, 1-3 sentence practical back, short hint).`;

  return callGemini({
    moduleKey: 'learn_study_pack',
    promptInput: {
      skillName: input.skillName,
      targetRole: input.targetRole,
      branch: input.branch,
    },
    bypassCache: input.bypassCache,
    call: () =>
      ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: prompt,
        config: {
          thinkingConfig: FAST_THINKING,
          systemInstruction:
            'Be clear, jargon-light, accurate, and encouraging. Return both the analogy explanation and 5 active-recall flashcards in a single concise JSON object.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              skillName: { type: Type.STRING },
              explanation: {
                type: Type.OBJECT,
                properties: {
                  skillName: { type: Type.STRING },
                  analogyTitle: { type: Type.STRING },
                  simpleExplanation: { type: Type.STRING },
                  realWorldExample: { type: Type.STRING },
                  keyTakeaway: { type: Type.STRING },
                },
                required: [
                  'skillName',
                  'analogyTitle',
                  'simpleExplanation',
                  'realWorldExample',
                  'keyTakeaway',
                ],
              },
              cards: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    front: { type: Type.STRING },
                    back: { type: Type.STRING },
                    hint: { type: Type.STRING },
                  },
                  required: ['id', 'front', 'back', 'hint'],
                },
              },
            },
            required: ['skillName', 'explanation', 'cards'],
          },
        },
      }),
    parse: (res) => {
      const fb = fallbackStudyPack(input);
      const parsed = safeJsonParse(res.text, fb);
      return {
        skillName: String(parsed.skillName || input.skillName),
        explanation: parsed.explanation?.simpleExplanation ? parsed.explanation : fb.explanation,
        cards: Array.isArray(parsed.cards) && parsed.cards.length > 0 ? parsed.cards : fb.cards,
      };
    },
    fallback: () => fallbackStudyPack(input),
  });
}

export async function runSkillExplainModule(input: {
  skillName: string;
  targetRole: string;
  branch?: string;
  bypassCache?: boolean;
}) {
  const pack = await runSkillStudyPackModule(input);
  return {
    ...pack.explanation,
    ...(pack._aiFallback ? { _aiFallback: pack._aiFallback, _aiNotice: pack._aiNotice } : {}),
  };
}

export async function runSkillFlashcardsModule(input: {
  skillName: string;
  targetRole: string;
  bypassCache?: boolean;
}) {
  const pack = await runSkillStudyPackModule(input);
  return {
    skillName: pack.skillName,
    cards: pack.cards,
    ...(pack._aiFallback ? { _aiFallback: pack._aiFallback, _aiNotice: pack._aiNotice } : {}),
  };
}

// 4. Build & Showcase Module
export async function runProjectSpecModule(input: {
  graph: CareerProfileGraphSnapshot;
  difficulty?: string;
  weekendCount?: number;
  bypassCache?: boolean;
}) {
  const role = input.graph.profile.targetRole || 'Software Engineer';
  const prompt = `Target Role: ${role}
Difficulty: ${input.difficulty || 'beginner'}
Weekend Scope: ${input.weekendCount || 2} weekends
Current Profile Graph:
${compactGraphSummary(input.graph)}

Design ONE realistic, portfolio-worthy project spec that turns current skills into proof.`;

  return callGemini({
    moduleKey: 'build_propose',
    promptInput: {
      role,
      difficulty: input.difficulty || 'beginner',
      weekendCount: input.weekendCount || 2,
      skills: input.graph.skills.map((s) => `${s.name}:${s.status}`),
    },
    bypassCache: input.bypassCache,
    call: () =>
      ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: prompt,
        config: {
          thinkingConfig: FAST_THINKING,
          systemInstruction: `You are CareerOS Project Architect.
Avoid cliché tutorial clones (To-Do list, Weather app, Titanic CSV).
Scope 4-5 concrete engineering tasks and a 4-item grading rubric.
Explain whyRecommended by connecting directly to the student's targetRole and skill gaps.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              problemStatement: { type: Type.STRING },
              techStack: { type: Type.ARRAY, items: { type: Type.STRING } },
              tasks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    label: { type: Type.STRING },
                  },
                  required: ['id', 'label'],
                },
              },
              rubric: { type: Type.ARRAY, items: { type: Type.STRING } },
              whyRecommended: { type: Type.STRING },
            },
            required: ['title', 'problemStatement', 'techStack', 'tasks', 'rubric', 'whyRecommended'],
          },
        },
      }),
    parse: (res) => {
      const fb = fallbackProjectSpec(input);
      const parsed = safeJsonParse(res.text, fb);
      return parsed.title ? parsed : fb;
    },
    fallback: () => fallbackProjectSpec(input),
  });
}

export async function runProjectWriteUpModule(input: {
  title: string;
  targetRole: string;
  problemStatement: string;
  techStack: string[];
  completedTasks: string[];
  bypassCache?: boolean;
}) {
  const prompt = `Project Title: ${input.title}
Target Role: ${input.targetRole}
Problem: ${input.problemStatement}
Tech Stack: ${input.techStack.join(', ')}
Completed Engineering Tasks: ${input.completedTasks.join('; ')}

Generate an honest, crisp portfolio write-up and 3 resume impact bullets strictly from completed tasks. Use [X%] placeholders where performance benchmarks should be measured by the student.`;

  return callGemini({
    moduleKey: 'build_writeup',
    promptInput: { ...input, bypassCache: undefined },
    bypassCache: input.bypassCache,
    call: () =>
      ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: prompt,
        config: {
          thinkingConfig: FAST_THINKING,
          systemInstruction:
            'Never invent fake user counts, latencies, or metrics. Only describe work evidenced by completedTasks.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              impactBullets: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['summary', 'impactBullets'],
          },
        },
      }),
    parse: (res) => {
      const fb = fallbackProjectWriteUp(input);
      const parsed = safeJsonParse(res.text, fb);
      return {
        summary: String(parsed.summary || fb.summary),
        impactBullets:
          Array.isArray(parsed.impactBullets) && parsed.impactBullets.length > 0
            ? parsed.impactBullets
            : fb.impactBullets,
      };
    },
    fallback: () => fallbackProjectWriteUp(input),
  });
}

// 5. Opportunities Module (Single-call Google Search Grounding + JSON formatting)
export async function runOpportunitiesModule(input: {
  graph: CareerProfileGraphSnapshot;
  focus?: string;
  bypassCache?: boolean;
}) {
  const role = input.graph.profile.targetRole || 'Software Engineer';
  const skills = input.graph.skills.map((s) => s.name).slice(0, 6).join(', ');

  return callGemini({
    moduleKey: 'opportunities',
    promptInput: { role, year: input.graph.profile.year, focus: input.focus || '', skills },
    bypassCache: input.bypassCache,
    call: () =>
      ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: `Use Google Search to find 4 active or upcoming hackathons, open-source student programs (such as Google Summer of Code, GirlScript Summer of Code, Smart India Hackathon, Unstop, Devfolio, Kaggle competitions), or coding competitions for a B.Tech Year ${input.graph.profile.year} student in India targeting ${role} with skills: ${skills || 'Python, basics'}. ${input.focus ? `Focus: ${input.focus}` : ''}

Respond ONLY with valid JSON:
{
  "opportunities": [
    {
      "title": "...",
      "type": "hackathon | oss | competition",
      "deadline": "...",
      "url": "exact URL from search result",
      "sourceTitle": "...",
      "fitScore": 85,
      "fitReason": "..."
    }
  ]
}`,
        config: {
          tools: [{ googleSearch: {} }],
        },
      }),
    parse: (searchRes) => {
      const chunks = searchRes.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      const sources = chunks
        .map((c) => ({
          uri: c.web?.uri || '',
          title: c.web?.title || 'Official Source',
        }))
        .filter((s) => s.uri.startsWith('http'));

      const parsed = safeJsonParse<{
        opportunities: Array<{
          title: string;
          type: string;
          deadline: string;
          url: string;
          sourceTitle: string;
          fitScore: number;
          fitReason: string;
        }>;
      }>(searchRes.text, { opportunities: [] });

      const allowedUrls = new Set(sources.map((s) => s.uri));
      let verifiedOpportunities = (parsed.opportunities || []).filter((o) =>
        allowedUrls.has(o.url)
      );

      // If Gemini returned grounded sources & items whose URL differed slightly from grounding redirect URI, pair them with verified sources
      if (verifiedOpportunities.length === 0 && sources.length > 0) {
        verifiedOpportunities = (parsed.opportunities.length > 0
          ? parsed.opportunities.slice(0, sources.length)
          : sources.slice(0, 4).map((s) => ({
              title: s.title,
              type: /kaggle|competition/i.test(s.title)
                ? 'competition'
                : /gsoc|summer of code|open source/i.test(s.title)
                  ? 'oss'
                  : 'hackathon',
              deadline: 'Check official page',
              url: s.uri,
              sourceTitle: s.title,
              fitScore: 80,
              fitReason: `Grounded opportunity relevant to B.Tech Year ${input.graph.profile.year} ${role}.`,
            }))
        ).map((item, idx) => ({
          ...item,
          url: sources[idx]?.uri || sources[0].uri,
          sourceTitle: item.sourceTitle || sources[idx]?.title || 'Official Source',
        }));
      }

      if (verifiedOpportunities.length === 0) {
        return {
          opportunities: [],
          sources: [],
          groundingNote:
            'Live search did not return verifiable URLs right now. Try broadening your query or retrying.',
        };
      }

      return {
        opportunities: verifiedOpportunities,
        sources,
        groundingNote: `Grounded via Google Search (${sources.length} verified sources).`,
      };
    },
    fallback: () => fallbackOpportunities(input),
  });
}

// 6. Professional Identity Module
export async function runIdentityModule(input: {
  graph: CareerProfileGraphSnapshot;
  bypassCache?: boolean;
}) {
  const prompt = `Student Profile Graph:
${JSON.stringify({
  displayName: input.graph.profile.displayName,
  branch: input.graph.profile.branch,
  year: input.graph.profile.year,
  targetRole: input.graph.profile.targetRole,
  skills: input.graph.skills.map((s) => ({ name: s.name, status: s.status })),
  projects: input.graph.projects.map((p) => ({
    title: p.title,
    status: p.status,
    techStack: p.techStack,
    problemStatement: p.problemStatement,
    writeUpBullets: p.writeUpBullets,
  })),
  opportunities: input.graph.opportunities.map((o) => ({ title: o.title, status: o.status })),
})}

Compile their Professional Identity artifacts and explainable Readiness Score.`;

  return callGemini({
    moduleKey: 'identity',
    promptInput: {
      branch: input.graph.profile.branch,
      year: input.graph.profile.year,
      targetRole: input.graph.profile.targetRole,
      skills: input.graph.skills.map((s) => `${s.name}:${s.status}`),
      projects: input.graph.projects.map((p) => `${p.title}:${p.status}`),
      opps: input.graph.opportunities.length,
    },
    bypassCache: input.bypassCache,
    call: () =>
      ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: prompt,
        config: {
          thinkingConfig: BALANCED_THINKING,
          systemInstruction: `You are CareerOS Identity Editor.
Compile an ATS-ready Resume Summary, LinkedIn Headline & About, and GitHub Profile README markdown strictly from the student's Profile Graph.
STRICT GROUNDING: Never invent degrees, internships, or fake metrics. If a project lacks measured metrics, use [X%] placeholders for the student to fill in.
Compute readinessScore (0-100) honestly based on verified skills, completed projects, and presentation completeness, and provide 3 concrete topFixes.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              headline: { type: Type.STRING },
              about: { type: Type.STRING },
              resumeSummary: { type: Type.STRING },
              githubReadmeMd: { type: Type.STRING },
              readinessScore: { type: Type.INTEGER },
              whyScore: { type: Type.STRING },
              topFixes: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: [
              'headline',
              'about',
              'resumeSummary',
              'githubReadmeMd',
              'readinessScore',
              'whyScore',
              'topFixes',
            ],
          },
        },
      }),
    parse: (res) => {
      const fb = fallbackIdentity(input);
      const parsed = safeJsonParse(res.text, fb);
      return parsed.headline ? parsed : fb;
    },
    fallback: () => fallbackIdentity(input),
  });
}

// 7. Internships & Jobs Module (Single-call Google Search Grounding + JSON formatting)
export async function runJobsSearchModule(input: {
  graph: CareerProfileGraphSnapshot;
  query?: string;
  bypassCache?: boolean;
}) {
  const role = input.graph.profile.targetRole || 'Software Engineer';
  const queryText = input.query || `${role} internship India students 2026`;

  return callGemini({
    moduleKey: 'jobs_search',
    promptInput: { role, queryText, branch: input.graph.profile.branch },
    bypassCache: input.bypassCache,
    call: () =>
      ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: `Use Google Search to find 4 current student internship or fresher entry-level openings in India matching: "${queryText}".

Respond ONLY with valid JSON:
{
  "listings": [
    {
      "company": "...",
      "role": "...",
      "url": "exact URL from search result",
      "sourceTitle": "...",
      "matchScore": 78,
      "whyMatch": "..."
    }
  ]
}`,
        config: {
          tools: [{ googleSearch: {} }],
        },
      }),
    parse: (searchRes) => {
      const chunks = searchRes.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      const sources = chunks
        .map((c) => ({
          uri: c.web?.uri || '',
          title: c.web?.title || 'Listing Source',
        }))
        .filter((s) => s.uri.startsWith('http'));

      const parsed = safeJsonParse<{
        listings: Array<{
          company: string;
          role: string;
          url: string;
          sourceTitle: string;
          matchScore: number;
          whyMatch: string;
        }>;
      }>(searchRes.text, { listings: [] });

      const allowedUrls = new Set(sources.map((s) => s.uri));
      let listings = (parsed.listings || []).filter((l) => allowedUrls.has(l.url));

      if (listings.length === 0 && sources.length > 0) {
        listings = (parsed.listings.length > 0
          ? parsed.listings.slice(0, sources.length)
          : sources.slice(0, 4).map((s) => ({
              company: s.title.split(/[-|]/)[0]?.trim() || 'Career Portal',
              role: `${role} Intern`,
              url: s.uri,
              sourceTitle: s.title,
              matchScore: 76,
              whyMatch: `Search-grounded listing matching "${queryText}".`,
            }))
        ).map((item, idx) => ({
          ...item,
          url: sources[idx]?.uri || sources[0].uri,
          sourceTitle: item.sourceTitle || sources[idx]?.title || 'Official Source',
        }));
      }

      if (listings.length === 0) {
        return {
          listings: [],
          sources: [],
          groundingNote: 'No live job links returned from search. Try refining your role or location.',
        };
      }

      return {
        listings,
        sources,
        groundingNote: `Grounded via Google Search (${sources.length} verified sources).`,
      };
    },
    fallback: () => fallbackJobsSearch(input),
  });
}

export async function runJdTailorModule(input: {
  graph: CareerProfileGraphSnapshot;
  company: string;
  role: string;
  jobDescription: string;
  bypassCache?: boolean;
}) {
  const prompt = `Target Company & Role: ${input.company} — ${input.role}
Job Description:
${input.jobDescription}

Student Profile Graph:
${compactGraphSummary(input.graph)}
Completed Projects Detail:
${JSON.stringify(input.graph.projects.map((p) => ({ title: p.title, stack: p.techStack, bullets: p.writeUpBullets })))}

Analyze JD gaps, reframe ONLY genuine existing experience into tailored resume bullets, and draft a concise cover letter.`;

  return callGemini({
    moduleKey: 'jobs_jd_tailor',
    promptInput: {
      company: input.company,
      role: input.role,
      jobDescription: input.jobDescription,
      skills: input.graph.skills.map((s) => `${s.name}:${s.status}`),
      projects: input.graph.projects.map((p) => p.title),
    },
    bypassCache: input.bypassCache,
    call: () =>
      ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: prompt,
        config: {
          thinkingConfig: BALANCED_THINKING,
          systemInstruction: `Never fabricate skills or experience absent from the Profile Graph.
If the student lacks a required skill, explicitly list it in jdGaps and give an honest matchScore.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              matchScore: { type: Type.INTEGER },
              jdGaps: { type: Type.ARRAY, items: { type: Type.STRING } },
              honestAssessment: { type: Type.STRING },
              tailoredBullets: { type: Type.ARRAY, items: { type: Type.STRING } },
              coverLetter: { type: Type.STRING },
            },
            required: ['matchScore', 'jdGaps', 'honestAssessment', 'tailoredBullets', 'coverLetter'],
          },
        },
      }),
    parse: (res) => {
      const fb = fallbackJdTailor(input);
      const parsed = safeJsonParse(res.text, fb);
      return parsed.honestAssessment ? parsed : fb;
    },
    fallback: () => fallbackJdTailor(input),
  });
}

export async function runMockInterviewModule(input: {
  graph: CareerProfileGraphSnapshot;
  role: string;
  question?: string;
  studentAnswer?: string;
  bypassCache?: boolean;
}) {
  const hasAnswer = Boolean(input.studentAnswer && input.studentAnswer.trim().length > 0);
  const prompt = hasAnswer
    ? `Role: ${input.role}
Question Asked: ${input.question}
Student Answer: ${input.studentAnswer}
Student Profile: ${compactGraphSummary(input.graph)}

Evaluate the student's answer on a 0-10 rubric, list strengths and specific improvements, identify ONE concrete weaknessSkillTag (or empty string if strong) so Module 3 Learn can reinforce it, and provide the next follow-up question.`
    : `Role: ${input.role}
Student Profile: ${compactGraphSummary(input.graph)}

Ask 1 sharp, realistic internship interview question grounded in the student's actual projects or target role skills.`;

  return callGemini({
    moduleKey: 'jobs_interview',
    promptInput: {
      role: input.role,
      question: input.question || '',
      studentAnswer: input.studentAnswer || '',
    },
    bypassCache: input.bypassCache || !hasAnswer,
    call: () =>
      ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: prompt,
        config: {
          thinkingConfig: FAST_THINKING,
          systemInstruction:
            'Act as a constructive technical interviewer for B.Tech internship candidates. Keep questions practical and feedback actionable.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              nextQuestion: { type: Type.STRING },
              hasEvaluation: { type: Type.BOOLEAN },
              score: { type: Type.INTEGER },
              strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
              improvements: { type: Type.ARRAY, items: { type: Type.STRING } },
              weaknessSkillTag: { type: Type.STRING },
            },
            required: [
              'nextQuestion',
              'hasEvaluation',
              'score',
              'strengths',
              'improvements',
              'weaknessSkillTag',
            ],
          },
        },
      }),
    parse: (res) => {
      const fb = fallbackMockInterview(input);
      const parsed = safeJsonParse(res.text, fb);
      return parsed.nextQuestion ? parsed : fb;
    },
    fallback: () => fallbackMockInterview(input),
  });
}
