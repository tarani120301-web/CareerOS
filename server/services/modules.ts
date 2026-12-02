import { Type } from '@google/genai';
import {
  ai,
  BALANCED_THINKING,
  ensureGeminiConfigured,
  FAST_THINKING,
  GEMINI_MODEL,
  safeJsonParse,
  withRetry,
} from '../gemini.ts';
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
}) {
  ensureGeminiConfigured();
  const prompt = `Student Input:
- Branch: ${input.branch}
- Year: B.Tech Year ${input.year}
- Weekly Study Capacity: ${input.hoursPerWeek} hours/week
- Interests: ${input.interests.join(', ') || 'Unsure / exploring'}
- Strengths: ${input.strengths.join(', ') || 'Basic coursework only'}
- Notes & Constraints: ${input.constraintsText || 'None provided'}

Recommend the top 3 realistic career paths for an Indian B.Tech student.`;

  const res = await withRetry(() =>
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
    })
  );

  const parsed = safeJsonParse<{
    interpretationNote: string;
    topPaths: Array<{
      role: string;
      matchScore: number;
      whyFit: string;
      branchLeverage: string;
      timeToReadyWeeks: number;
      coreSkillsPreview: string[];
      firstStep: string;
    }>;
  }>(res.text, { interpretationNote: '', topPaths: [] });
  return {
    interpretationNote: String(parsed.interpretationNote || ''),
    topPaths: Array.isArray(parsed.topPaths) ? parsed.topPaths : [],
  };
}

// 2. Roadmap Module
export async function runRoadmapModule(input: {
  graph: CareerProfileGraphSnapshot;
  targetRole: string;
  hoursPerWeek?: number;
  horizonWeeks?: number;
  previousRole?: string | null;
}) {
  ensureGeminiConfigured();
  const hours = input.hoursPerWeek || input.graph.profile.hoursPerWeek || 8;
  const horizon = input.horizonWeeks || 8;

  const prompt = `Target Role: ${input.targetRole}
Previous Role (if pivoting): ${input.previousRole || 'None'}
Available Hours/Week: ${hours}
Time Horizon: ${horizon} weeks
Current Profile Graph:
${compactGraphSummary(input.graph)}

Generate a practical, time-boxed weekly milestone plan (5 to 7 milestones) from Week 1 to Week ${horizon}.`;

  const res = await withRetry(() =>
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
    })
  );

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
  }>(res.text, { adaptationSummary: '', milestones: [] });
  return {
    adaptationSummary: String(parsed.adaptationSummary || ''),
    milestones: Array.isArray(parsed.milestones) ? parsed.milestones : [],
  };
}

export async function runRoadmapReplanModule(input: {
  graph: CareerProfileGraphSnapshot;
  targetRole: string;
  hoursPerWeek?: number;
  horizonWeeks?: number;
  daysLeft?: number | null;
  reason?: string;
}) {
  ensureGeminiConfigured();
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

  const res = await withRetry(() =>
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
    })
  );

  const parsed = safeJsonParse<{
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
      status?: string;
    }>;
  }>(res.text, { adaptationSummary: '', changeHighlights: [], milestones: [] });

  return {
    adaptationSummary: String(parsed.adaptationSummary || ''),
    changeHighlights: Array.isArray(parsed.changeHighlights) ? parsed.changeHighlights : [],
    milestones: Array.isArray(parsed.milestones)
      ? parsed.milestones.map((m) => ({
          ...m,
          status:
            m.status === 'done' || m.status === 'in_progress' || m.status === 'todo'
              ? m.status
              : 'todo',
        }))
      : [],
  };
}

// 3. Learn & Upskill Module
export async function runLearnPlanModule(input: {
  graph: CareerProfileGraphSnapshot;
  targetRole?: string;
}) {
  ensureGeminiConfigured();
  const role = input.targetRole || input.graph.profile.targetRole || 'Software Engineer';

  const prompt = `Target Role: ${role}
Current Profile Graph:
${compactGraphSummary(input.graph)}

Identify 4 to 6 prioritized skill gaps (avoid duplicating already verified skills) with canonical free learning resources.`;

  const res = await withRetry(() =>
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
    })
  );

  return safeJsonParse<{
    summary: string;
    gaps: Array<{
      skillName: string;
      category: string;
      priority: string;
      whyRequired: string;
      resources: Array<{ title: string; url: string; type: string }>;
    }>;
  }>(res.text, { summary: '', gaps: [] });
}

export async function runSkillQuizModule(input: { topic: string; targetRole: string }) {
  ensureGeminiConfigured();
  const prompt = `Create a 3-question practical verification quiz on "${input.topic}" for a B.Tech student preparing for a ${input.targetRole} internship. Test applied debugging or reasoning rather than rote definitions.`;

  const res = await withRetry(() =>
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
    })
  );

  return safeJsonParse<{
    topic: string;
    questions: Array<{
      id: string;
      question: string;
      options: string[];
      correctIndex: number;
      explanation: string;
    }>;
  }>(res.text, { topic: input.topic, questions: [] });
}

export async function runSkillExplainModule(input: {
  skillName: string;
  targetRole: string;
  branch?: string;
}) {
  ensureGeminiConfigured();
  const prompt = `Explain "${input.skillName}" simply for a B.Tech ${input.branch || 'Engineering'} student preparing for a ${input.targetRole} role.
Include a memorable everyday analogy, a plain-language core explanation (2-3 sentences), one concrete technical/internship example, and one key takeaway.`;

  const res = await withRetry(() =>
    ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
      config: {
        thinkingConfig: FAST_THINKING,
        systemInstruction:
          'Be clear, jargon-light, accurate, and encouraging. Avoid long essays—keep each field crisp and scannable.',
        responseMimeType: 'application/json',
        responseSchema: {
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
      },
    })
  );

  return safeJsonParse<{
    skillName: string;
    analogyTitle: string;
    simpleExplanation: string;
    realWorldExample: string;
    keyTakeaway: string;
  }>(res.text, {
    skillName: input.skillName,
    analogyTitle: `${input.skillName} Mental Model`,
    simpleExplanation: '',
    realWorldExample: '',
    keyTakeaway: '',
  });
}

export async function runSkillFlashcardsModule(input: {
  skillName: string;
  targetRole: string;
}) {
  ensureGeminiConfigured();
  const prompt = `Generate 5 high-yield active-recall flashcards for "${input.skillName}" geared toward ${input.targetRole} internship interviews and practical tasks.`;

  const res = await withRetry(() =>
    ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
      config: {
        thinkingConfig: FAST_THINKING,
        systemInstruction:
          'Keep fronts concise (question or scenario) and backs practical and clear (1-3 sentences), plus a short hint.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            skillName: { type: Type.STRING },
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
          required: ['skillName', 'cards'],
        },
      },
    })
  );

  const parsed = safeJsonParse<{
    skillName: string;
    cards: Array<{ id: string; front: string; back: string; hint: string }>;
  }>(res.text, { skillName: input.skillName, cards: [] });

  return {
    skillName: String(parsed.skillName || input.skillName),
    cards: Array.isArray(parsed.cards) ? parsed.cards : [],
  };
}

// 4. Build & Showcase Module
export async function runProjectSpecModule(input: {
  graph: CareerProfileGraphSnapshot;
  difficulty?: string;
  weekendCount?: number;
}) {
  ensureGeminiConfigured();
  const role = input.graph.profile.targetRole || 'Software Engineer';
  const prompt = `Target Role: ${role}
Difficulty: ${input.difficulty || 'beginner'}
Weekend Scope: ${input.weekendCount || 2} weekends
Current Profile Graph:
${compactGraphSummary(input.graph)}

Design ONE realistic, portfolio-worthy project spec that turns current skills into proof.`;

  const res = await withRetry(() =>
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
    })
  );

  return safeJsonParse<{
    title: string;
    problemStatement: string;
    techStack: string[];
    tasks: Array<{ id: string; label: string }>;
    rubric: string[];
    whyRecommended: string;
  }>(res.text, {
    title: '',
    problemStatement: '',
    techStack: [],
    tasks: [],
    rubric: [],
    whyRecommended: '',
  });
}

export async function runProjectWriteUpModule(input: {
  title: string;
  targetRole: string;
  problemStatement: string;
  techStack: string[];
  completedTasks: string[];
}) {
  ensureGeminiConfigured();
  const prompt = `Project Title: ${input.title}
Target Role: ${input.targetRole}
Problem: ${input.problemStatement}
Tech Stack: ${input.techStack.join(', ')}
Completed Engineering Tasks: ${input.completedTasks.join('; ')}

Generate an honest, crisp portfolio write-up and 3 resume impact bullets strictly from completed tasks. Use [X%] placeholders where performance benchmarks should be measured by the student.`;

  const res = await withRetry(() =>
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
    })
  );

  return safeJsonParse<{ summary: string; impactBullets: string[] }>(res.text, {
    summary: '',
    impactBullets: [],
  });
}

// 5. Opportunities Module (Two-stage Google Search Grounding)
export async function runOpportunitiesModule(input: {
  graph: CareerProfileGraphSnapshot;
  focus?: string;
}) {
  ensureGeminiConfigured();
  const role = input.graph.profile.targetRole || 'Software Engineer';
  const skills = input.graph.skills.map((s) => s.name).slice(0, 6).join(', ');

  const searchRes = await withRetry(() =>
    ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: `Find 4 active or upcoming hackathons, open-source student programs (such as Google Summer of Code, GirlScript Summer of Code, Smart India Hackathon, Unstop, Devfolio, Kaggle competitions), or coding competitions suitable for a B.Tech Year ${input.graph.profile.year} student in India targeting ${role} with skills: ${skills || 'Python, basics'}. ${input.focus ? `Focus: ${input.focus}` : ''} Include official registration links and deadlines.`,
      config: {
        tools: [{ googleSearch: {} }],
      },
    })
  );

  const chunks = searchRes.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
  const sources = chunks
    .map((c) => ({
      uri: c.web?.uri || '',
      title: c.web?.title || 'Official Source',
    }))
    .filter((s) => s.uri.startsWith('http'));

  if (sources.length === 0) {
    return {
      opportunities: [],
      groundingNote:
        'Live search did not return verifiable URLs right now. Try broadening your query or retrying.',
    };
  }

  const extractRes = await withRetry(() =>
    ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: `Grounded Search Notes:\n${searchRes.text || ''}\n\nVerified Grounding URLs (MUST pick url verbatim from this list):\n${JSON.stringify(sources)}\n\nStudent Stage: B.Tech Year ${input.graph.profile.year}, Target Role: ${role}.`,
      config: {
        thinkingConfig: FAST_THINKING,
        systemInstruction: `Convert ONLY verified opportunities from the search notes into JSON.
CRITICAL: Every url field MUST be copied verbatim from the Verified Grounding URLs list. Never invent URLs.
Set type strictly to one of: hackathon, oss, competition.
Explain fitReason clearly against the student's current stage.`,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            opportunities: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  type: { type: Type.STRING },
                  deadline: { type: Type.STRING },
                  url: { type: Type.STRING },
                  sourceTitle: { type: Type.STRING },
                  fitScore: { type: Type.INTEGER },
                  fitReason: { type: Type.STRING },
                },
                required: [
                  'title',
                  'type',
                  'deadline',
                  'url',
                  'sourceTitle',
                  'fitScore',
                  'fitReason',
                ],
              },
            },
          },
          required: ['opportunities'],
        },
      },
    })
  );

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
  }>(extractRes.text, { opportunities: [] });

  const allowedUrls = new Set(sources.map((s) => s.uri));
  const verifiedOpportunities = parsed.opportunities.filter((o) => allowedUrls.has(o.url));

  return {
    opportunities: verifiedOpportunities,
    sources,
    groundingNote: `Grounded via Google Search (${sources.length} verified sources).`,
  };
}

// 6. Professional Identity Module
export async function runIdentityModule(input: { graph: CareerProfileGraphSnapshot }) {
  ensureGeminiConfigured();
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

  const res = await withRetry(() =>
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
    })
  );

  return safeJsonParse<{
    headline: string;
    about: string;
    resumeSummary: string;
    githubReadmeMd: string;
    readinessScore: number;
    whyScore: string;
    topFixes: string[];
  }>(res.text, {
    headline: '',
    about: '',
    resumeSummary: '',
    githubReadmeMd: '',
    readinessScore: input.graph.profile.readinessScore,
    whyScore: '',
    topFixes: [],
  });
}

// 7. Internships & Jobs Module
export async function runJobsSearchModule(input: {
  graph: CareerProfileGraphSnapshot;
  query?: string;
}) {
  ensureGeminiConfigured();
  const role = input.graph.profile.targetRole || 'Software Engineer';
  const queryText = input.query || `${role} internship India students 2026`;

  const searchRes = await withRetry(() =>
    ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: `Search for 4 current student internship or fresher entry-level openings in India matching: "${queryText}". Include company, role, location, and official career/job listing URLs.`,
      config: {
        tools: [{ googleSearch: {} }],
      },
    })
  );

  const chunks = searchRes.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
  const sources = chunks
    .map((c) => ({
      uri: c.web?.uri || '',
      title: c.web?.title || 'Listing Source',
    }))
    .filter((s) => s.uri.startsWith('http'));

  if (sources.length === 0) {
    return {
      listings: [],
      groundingNote: 'No live job links returned from search. Try refining your role or location.',
    };
  }

  const extractRes = await withRetry(() =>
    ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: `Grounded Search Notes:\n${searchRes.text || ''}\n\nVerified Grounding URLs (MUST pick url verbatim):\n${JSON.stringify(sources)}\n\nStudent Profile:\n${compactGraphSummary(input.graph)}`,
      config: {
        thinkingConfig: FAST_THINKING,
        systemInstruction: `Extract ONLY job/internship listings supported by the search notes.
CRITICAL: Every url MUST appear verbatim in Verified Grounding URLs. Never fabricate company openings or URLs.
Score matchScore (0-100) honestly against the student's current verified skills and projects.`,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            listings: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  company: { type: Type.STRING },
                  role: { type: Type.STRING },
                  url: { type: Type.STRING },
                  sourceTitle: { type: Type.STRING },
                  matchScore: { type: Type.INTEGER },
                  whyMatch: { type: Type.STRING },
                },
                required: ['company', 'role', 'url', 'sourceTitle', 'matchScore', 'whyMatch'],
              },
            },
          },
          required: ['listings'],
        },
      },
    })
  );

  const parsed = safeJsonParse<{
    listings: Array<{
      company: string;
      role: string;
      url: string;
      sourceTitle: string;
      matchScore: number;
      whyMatch: string;
    }>;
  }>(extractRes.text, { listings: [] });

  const allowedUrls = new Set(sources.map((s) => s.uri));
  return {
    listings: parsed.listings.filter((l) => allowedUrls.has(l.url)),
    sources,
    groundingNote: `Grounded via Google Search (${sources.length} verified sources).`,
  };
}

export async function runJdTailorModule(input: {
  graph: CareerProfileGraphSnapshot;
  company: string;
  role: string;
  jobDescription: string;
}) {
  ensureGeminiConfigured();
  const prompt = `Target Company & Role: ${input.company} — ${input.role}
Job Description:
${input.jobDescription}

Student Profile Graph:
${compactGraphSummary(input.graph)}
Completed Projects Detail:
${JSON.stringify(input.graph.projects.map((p) => ({ title: p.title, stack: p.techStack, bullets: p.writeUpBullets })))}

Analyze JD gaps, reframe ONLY genuine existing experience into tailored resume bullets, and draft a concise cover letter.`;

  const res = await withRetry(() =>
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
    })
  );

  return safeJsonParse<{
    matchScore: number;
    jdGaps: string[];
    honestAssessment: string;
    tailoredBullets: string[];
    coverLetter: string;
  }>(res.text, {
    matchScore: 50,
    jdGaps: [],
    honestAssessment: '',
    tailoredBullets: [],
    coverLetter: '',
  });
}

export async function runMockInterviewModule(input: {
  graph: CareerProfileGraphSnapshot;
  role: string;
  question?: string;
  studentAnswer?: string;
}) {
  ensureGeminiConfigured();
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

  const res = await withRetry(() =>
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
    })
  );

  return safeJsonParse<{
    nextQuestion: string;
    hasEvaluation: boolean;
    score: number;
    strengths: string[];
    improvements: string[];
    weaknessSkillTag: string;
  }>(res.text, {
    nextQuestion: '',
    hasEvaluation: false,
    score: 0,
    strengths: [],
    improvements: [],
    weaknessSkillTag: '',
  });
}
