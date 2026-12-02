import { Type } from '@google/genai';
import type { Content, FunctionDeclaration } from '@google/genai';
import {
  ai,
  FAST_THINKING,
  GEMINI_MODEL,
  sanitizeAiErrorMessage,
  withRetry,
} from '../gemini.ts';
import {
  runDiscoverModule,
  runIdentityModule,
  runJobsSearchModule,
  runLearnPlanModule,
  runOpportunitiesModule,
  runProjectSpecModule,
  runRoadmapModule,
} from './modules.ts';
import { fallbackAgentChat } from '../../src/lib/moduleFallbacks.ts';
import type {
  AgentToolTrace,
  CareerProfileGraphSnapshot,
  ProposedGraphMutation,
} from '../../src/types/career.ts';

const AGENT_TOOLS: FunctionDeclaration[] = [
  {
    name: 'get_profile_graph',
    description:
      'Inspect the student Career Profile Graph (academic background, target role, verified/gap skills, milestones, projects, readiness score).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        section: {
          type: Type.STRING,
          description: 'all | skills | roadmap | projects | identity',
        },
      },
    },
  },
  {
    name: 'run_discover_analysis',
    description:
      'Module 1 (Discover): Analyze interests, branch, and constraints to recommend top 3 career paths with match scores and reasons.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        interests: { type: Type.ARRAY, items: { type: Type.STRING } },
        strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
        constraintsText: { type: Type.STRING },
      },
    },
  },
  {
    name: 'generate_or_adapt_roadmap',
    description:
      'Module 2 (Roadmap): Generate or adapt a time-boxed weekly milestone plan for a targetRole. Requires user confirmation if changing an existing targetRole.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        targetRole: { type: Type.STRING },
        horizonWeeks: { type: Type.INTEGER },
        hoursPerWeek: { type: Type.INTEGER },
      },
      required: ['targetRole'],
    },
  },
  {
    name: 'analyze_skill_gaps_and_plan',
    description:
      'Module 3 (Learn & Upskill): Compare current Profile Graph skills against targetRole and return prioritized skill gaps with curated free resources.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        targetRole: { type: Type.STRING },
      },
      required: ['targetRole'],
    },
  },
  {
    name: 'propose_portfolio_project',
    description:
      'Module 4 (Build & Showcase): Design a scoped portfolio project matched to the student verified/learning skills and targetRole.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        difficulty: { type: Type.STRING, description: 'beginner | intermediate' },
        weekendCount: { type: Type.INTEGER },
      },
    },
  },
  {
    name: 'search_live_opportunities',
    description:
      'Module 5 (Opportunities): Search live hackathons, open-source programs, and competitions grounded via Google Search.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        focus: { type: Type.STRING },
      },
    },
  },
  {
    name: 'compile_professional_identity',
    description:
      'Module 6 (Professional Identity): Generate Resume summary, LinkedIn headline/about, GitHub README, and explainable Readiness Score from the Profile Graph.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        reason: { type: Type.STRING },
      },
    },
  },
  {
    name: 'search_internships',
    description:
      'Module 7 (Internships & Jobs): Search real current internship openings in India grounded via Google Search.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING },
      },
    },
  },
];

export async function runCareerAgentChat(input: {
  message: string;
  history: Array<{ role: 'user' | 'assistant'; text: string }>;
  graph: CareerProfileGraphSnapshot;
}) {
  if (!process.env.GEMINI_API_KEY) {
    return {
      ...fallbackAgentChat(input),
      _aiFallback: true,
      _aiNotice: 'AI is busy, showing sample results',
    };
  }

  const systemInstruction = `You are the CareerOS Agent, a proactive career architect for B.Tech students in India.
You operate over one shared memory—the Career Profile Graph—and invoke module tools to turn student goals into connected, measurable progress.

CURRENT PROFILE GRAPH SUMMARY:
${JSON.stringify({
  displayName: input.graph.profile.displayName,
  branch: input.graph.profile.branch,
  year: input.graph.profile.year,
  hoursPerWeek: input.graph.profile.hoursPerWeek,
  targetRole: input.graph.profile.targetRole,
  targetDeadline: input.graph.profile.targetDeadline,
  readinessScore: input.graph.profile.readinessScore,
  skillsCount: input.graph.skills.length,
  verifiedSkills: input.graph.skills.filter((s) => s.status === 'verified').map((s) => s.name),
  milestonesDone: input.graph.milestones.filter((m) => m.status === 'done').length,
  milestonesTotal: input.graph.milestones.length,
  projectsCount: input.graph.projects.length,
})}

RULES:
1. Always call tools instead of giving vague generic advice when the student asks to plan, pivot, learn, build, find hackathons/internships, or update their resume.
2. Always explain WHY based on facts from the Profile Graph.
3. If changing targetRole or replacing an existing roadmap, call generate_or_adapt_roadmap and clearly tell the student an approval card is ready so they can confirm before overwriting.
4. Never invent job listings, hackathon URLs, or unverified skills.
5. Keep your final response crisp, structured, and end with one clear "What's next" step.`;

  const contents: Content[] = [
    ...input.history.slice(-6).map((h) => ({
      role: h.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: h.text }],
    })),
    { role: 'user', parts: [{ text: input.message }] },
  ];

  const toolTrace: AgentToolTrace[] = [];
  const proposedMutations: ProposedGraphMutation[] = [];

  try {
    for (let step = 0; step < 4; step++) {
      const response = await withRetry(() =>
        ai.models.generateContent({
          model: GEMINI_MODEL,
          contents,
          config: {
            thinkingConfig: FAST_THINKING,
            systemInstruction,
            tools: [{ functionDeclarations: AGENT_TOOLS }],
          },
        })
      );

      const functionCalls = response.functionCalls;
      const modelContent = response.candidates?.[0]?.content;

      if (!functionCalls || functionCalls.length === 0) {
        return {
          reply: response.text || 'I updated your CareerOS plan based on your Profile Graph.',
          toolTrace,
          proposedMutations,
        };
      }

      if (modelContent) {
        contents.push(modelContent);
      }

      const responseParts = [];

      for (const call of functionCalls) {
        const args = (call.args || {}) as Record<string, unknown>;
        let result: unknown = {};

        if (call.name === 'get_profile_graph') {
          const section = String(args.section || 'all');
          result =
            section === 'skills'
              ? input.graph.skills
              : section === 'roadmap'
                ? input.graph.milestones
                : section === 'projects'
                  ? input.graph.projects
                  : input.graph;
          toolTrace.push({
            tool: 'Profile Graph',
            fnName: call.name,
            summary: `Inspected ${section} state (${input.graph.skills.length} skills, ${input.graph.projects.length} projects)`,
          });
        } else if (call.name === 'run_discover_analysis') {
          const data = await runDiscoverModule({
            branch: input.graph.profile.branch,
            year: input.graph.profile.year,
            hoursPerWeek: input.graph.profile.hoursPerWeek,
            interests: Array.isArray(args.interests)
              ? args.interests.map(String)
              : input.graph.profile.interests,
            strengths: Array.isArray(args.strengths)
              ? args.strengths.map(String)
              : input.graph.profile.strengths,
            constraintsText: String(args.constraintsText || input.graph.profile.constraintsText || ''),
          });
          result = data;
          toolTrace.push({
            tool: '1. Discover',
            fnName: call.name,
            summary: `Ranked ${data.topPaths.length} matching career paths`,
          });
          if (data.topPaths[0]) {
            proposedMutations.push({
              id: `mut_role_${Date.now()}`,
              type: 'set_target_role',
              title: `Set Target Role: ${data.topPaths[0].role}`,
              why: data.topPaths[0].whyFit,
              requiresConfirmation: Boolean(input.graph.profile.targetRole),
              payload: { targetRole: data.topPaths[0].role, discoveredPaths: data.topPaths },
            });
          }
        } else if (call.name === 'generate_or_adapt_roadmap') {
          const defaultBranchRole =
            input.graph.profile.branch === 'CSE' || input.graph.profile.branch === 'IT'
              ? 'Backend Engineer'
              : 'Data Analyst';
          const targetRole = String(
            args.targetRole || input.graph.profile.targetRole || defaultBranchRole
          );
          const isPivot =
            Boolean(input.graph.profile.targetRole) &&
            input.graph.profile.targetRole !== targetRole;
          const data = await runRoadmapModule({
            graph: input.graph,
            targetRole,
            hoursPerWeek: Number(args.hoursPerWeek || input.graph.profile.hoursPerWeek || 8),
            horizonWeeks: Number(args.horizonWeeks || 8),
            previousRole: input.graph.profile.targetRole,
          });
          result = data;
          toolTrace.push({
            tool: '2. Roadmap',
            fnName: call.name,
            summary: `Generated ${data.milestones.length} milestones for ${targetRole}`,
          });
          proposedMutations.push({
            id: `mut_roadmap_${Date.now()}`,
            type: 'replace_roadmap',
            title: isPivot
              ? `Approval Required: Pivot to ${targetRole} & Replace Roadmap`
              : `Approval Required: Apply ${data.milestones.length}-Milestone Roadmap for ${targetRole}`,
            why:
              data.adaptationSummary ||
              `Time-boxed for ${input.graph.profile.hoursPerWeek} hrs/week.`,
            requiresConfirmation: true,
            payload: { targetRole, milestones: data.milestones },
          });
        } else if (call.name === 'analyze_skill_gaps_and_plan') {
          const defaultBranchRole =
            input.graph.profile.branch === 'CSE' || input.graph.profile.branch === 'IT'
              ? 'Backend Engineer'
              : 'Data Analyst';
          const targetRole = String(
            args.targetRole || input.graph.profile.targetRole || defaultBranchRole
          );
          const data = await runLearnPlanModule({ graph: input.graph, targetRole });
          result = data;
          toolTrace.push({
            tool: '3. Learn & Upskill',
            fnName: call.name,
            summary: `Identified ${data.gaps.length} skill gaps for ${targetRole}`,
          });
          if (data.gaps.length > 0) {
            proposedMutations.push({
              id: `mut_skills_${Date.now()}`,
              type: 'add_skill_gaps',
              title: `Add ${data.gaps.length} Skill Gaps to Graph`,
              why: data.summary,
              requiresConfirmation: false,
              payload: { gaps: data.gaps },
            });
          }
        } else if (call.name === 'propose_portfolio_project') {
          const data = await runProjectSpecModule({
            graph: input.graph,
            difficulty: String(args.difficulty || 'beginner'),
            weekendCount: Number(args.weekendCount || 2),
          });
          result = data;
          toolTrace.push({
            tool: '4. Build & Showcase',
            fnName: call.name,
            summary: `Scoped project "${data.title}"`,
          });
          if (data.title) {
            proposedMutations.push({
              id: `mut_project_${Date.now()}`,
              type: 'add_project',
              title: `Add Project: ${data.title}`,
              why: data.whyRecommended,
              requiresConfirmation: false,
              payload: { project: data },
            });
          }
        } else if (call.name === 'search_live_opportunities') {
          const data = await runOpportunitiesModule({
            graph: input.graph,
            focus: args.focus ? String(args.focus) : undefined,
          });
          result = data;
          toolTrace.push({
            tool: '5. Opportunities',
            fnName: call.name,
            summary: `Found ${data.opportunities.length} search-grounded events`,
            sources: (data.sources || []).slice(0, 4),
          });
          if (data.opportunities.length > 0) {
            proposedMutations.push({
              id: `mut_opp_${Date.now()}`,
              type: 'save_opportunities',
              title: `Save ${data.opportunities.length} Grounded Opportunities`,
              why: data.groundingNote || 'Matched to your current roadmap stage.',
              requiresConfirmation: false,
              payload: { opportunities: data.opportunities },
            });
          }
        } else if (call.name === 'compile_professional_identity') {
          const data = await runIdentityModule({ graph: input.graph });
          result = data;
          toolTrace.push({
            tool: '6. Identity',
            fnName: call.name,
            summary: `Compiled Resume/LinkedIn/README (Readiness ${data.readinessScore}/100)`,
          });
          proposedMutations.push({
            id: `mut_identity_${Date.now()}`,
            type: 'update_identity',
            title: `Update Identity & Readiness (${data.readinessScore}/100)`,
            why: data.whyScore,
            requiresConfirmation: false,
            payload: { identity: data },
          });
        } else if (call.name === 'search_internships') {
          const data = await runJobsSearchModule({
            graph: input.graph,
            query: args.query ? String(args.query) : undefined,
          });
          result = data;
          toolTrace.push({
            tool: '7. Internships & Jobs',
            fnName: call.name,
            summary: `Found ${data.listings.length} grounded openings`,
            sources: (data.sources || []).slice(0, 4),
          });
          data.listings.slice(0, 3).forEach((listing, idx) => {
            proposedMutations.push({
              id: `mut_app_${Date.now()}_${idx}`,
              type: 'save_application',
              title: `Save Listing: ${listing.role} @ ${listing.company}`,
              why: `Match ${listing.matchScore}% — ${listing.whyMatch}`,
              requiresConfirmation: false,
              payload: {
                application: {
                  company: listing.company,
                  role: listing.role,
                  url: listing.url,
                  sourceTitle: listing.sourceTitle,
                  matchScore: listing.matchScore,
                  status: 'saved',
                },
              },
            });
          });
        }

        responseParts.push({
          functionResponse: {
            id: call.id,
            name: call.name,
            response: { result },
          },
        });
      }

      contents.push({
        role: 'user',
        parts: responseParts,
      });
    }

    return {
      reply:
        'I have gathered updates across your CareerOS modules. Review and apply the suggested Profile Graph updates below.',
      toolTrace,
      proposedMutations,
    };
  } catch (err) {
    console.warn('[Gemini agent_chat] Using fallback:', sanitizeAiErrorMessage(err));
    const fb = fallbackAgentChat(input);
    return {
      reply: fb.reply,
      toolTrace: toolTrace.length > 0 ? toolTrace : fb.toolTrace,
      proposedMutations,
      _aiFallback: true,
      _aiNotice: 'AI is busy, showing sample results',
    };
  }
}
