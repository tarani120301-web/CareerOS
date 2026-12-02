import type { ActivityFeedItem, AgentChatMessage } from '../types/career';

const ACTIVITY_KEY = (uid: string) => `careeros_activity_${uid}`;
const AGENT_HISTORY_KEY = (uid: string) => `careeros_agent_history_${uid}`;
const LEARN_STATE_KEY = (uid: string) => `careeros_learn_state_${uid}`;

export function readActivityFeed(uid: string): ActivityFeedItem[] {
  try {
    const raw = localStorage.getItem(ACTIVITY_KEY(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ActivityFeedItem[]) : [];
  } catch {
    return [];
  }
}

export function appendActivityFeed(
  uid: string,
  item: Omit<ActivityFeedItem, 'id' | 'timestamp'>
): ActivityFeedItem[] {
  const prev = readActivityFeed(uid);
  const next: ActivityFeedItem[] = [
    {
      id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: Date.now(),
      ...item,
    },
    ...prev,
  ].slice(0, 12);
  try {
    localStorage.setItem(ACTIVITY_KEY(uid), JSON.stringify(next));
  } catch {
    // ignore storage limits
  }
  return next;
}

export function readAgentHistory(uid: string): AgentChatMessage[] | null {
  try {
    const raw = localStorage.getItem(AGENT_HISTORY_KEY(uid));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? (parsed as AgentChatMessage[]) : null;
  } catch {
    return null;
  }
}

export function writeAgentHistory(uid: string, messages: AgentChatMessage[]): void {
  try {
    localStorage.setItem(AGENT_HISTORY_KEY(uid), JSON.stringify(messages.slice(-20)));
  } catch {
    // ignore storage limits
  }
}

export function seedDemoLocalCaches(uid: string): void {
  const now = Date.now();
  const demoFeed: ActivityFeedItem[] = [
    {
      id: 'demo_act_3',
      timestamp: now - 1000 * 60 * 15,
      chain: 'Tailored Razorpay & Swiggy JDs → Marked Razorpay Applied → Funnel synced (1/3)',
      detail: 'Application tracker updated Overview Applications Sent and funnel stages.',
      module: 'jobs',
    },
    {
      id: 'demo_act_2',
      timestamp: now - 1000 * 60 * 45,
      chain: 'Verified Python (Pandas) → Roadmap Step 1 done → Resume updated → Readiness 38 → 54',
      detail: 'Quiz verification unlocked Milestone 1 and recompiled ATS Resume bullets.',
      module: 'identity',
    },
    {
      id: 'demo_act_1',
      timestamp: now - 1000 * 60 * 90,
      chain: 'Locked Data Analyst → 4-step Roadmap & 4 Skill Gaps seeded → Identity compiled',
      detail: 'Discover connected Module 01 directly into Roadmap, Learn, and Identity.',
      module: 'roadmap',
    },
  ];
  try {
    localStorage.setItem(ACTIVITY_KEY(uid), JSON.stringify(demoFeed));
  } catch {
    // ignore
  }

  const demoAgentMessages: AgentChatMessage[] = [
    {
      id: 'demo_welcome',
      role: 'assistant',
      text: 'I am your CareerOS Agent. I read your full Career Profile Graph and can run Discover, Roadmap, Learn, Build, Opportunities, Identity, and Internship tools on your behalf—always showing each tool call and asking approval before modifying your roadmap.',
    },
    {
      id: 'demo_u1',
      role: 'user',
      text: 'Check my B.Tech CSE skill gaps for Data Analyst, keep my 10h/wk roadmap realistic, and find 2 matching hackathons & internships.',
    },
    {
      id: 'demo_a1',
      role: 'assistant',
      text: 'I inspected your B.Tech CSE Year 2 Profile Graph, mapped your core Data Analyst gaps (SQL Window Functions and Tableau dashboards), confirmed your 4-step 10h/week roadmap, and surfaced live hackathons plus India internship openings.\n\nWhat\'s next: Complete the SQL Window Functions quiz in 03. Learn & Upskill to unlock Project Task 3 and push Readiness past 65%.',
      toolTrace: [
        {
          tool: 'Profile Graph',
          fnName: 'get_profile_graph',
          summary: 'Inspected all state (4 skills, 1 active project, 54/100 readiness)',
        },
        {
          tool: '3. Learn & Upskill',
          fnName: 'analyze_skill_gaps_and_plan',
          summary: 'Identified SQL Window Functions (high) and Tableau / Power BI (medium)',
        },
        {
          tool: '5. Opportunities',
          fnName: 'search_live_opportunities',
          summary: 'Found 2 search-grounded programs (Smart India Hackathon & GSSoC)',
          sources: [
            { title: 'Smart India Hackathon Official', uri: 'https://www.sih.gov.in/' },
            { title: 'GirlScript Summer of Code', uri: 'https://gssoc.girlscript.tech/' },
          ],
        },
        {
          tool: '7. Internships & Jobs',
          fnName: 'search_internships',
          summary: 'Matched 3 Data Analyst internships (Razorpay, Swiggy, Zepto)',
        },
      ],
      proposedMutations: [
        {
          id: 'demo_mut_1',
          type: 'save_opportunities',
          title: 'Save 2 Grounded Opportunities',
          why: 'Added Smart India Hackathon 2026 and GirlScript Summer of Code to 05. Opportunities.',
          requiresConfirmation: false,
          payload: {},
        },
        {
          id: 'demo_mut_2',
          type: 'save_application',
          title: 'Save Listing: Data Analyst Intern @ Razorpay',
          why: 'Match 82% — aligns with your verified Python (Pandas) & SQL track.',
          requiresConfirmation: false,
          payload: {},
        },
      ],
      mutationStatus: {
        demo_mut_1: 'applied',
        demo_mut_2: 'applied',
      },
    },
  ];
  writeAgentHistory(uid, demoAgentMessages);

  try {
    localStorage.setItem(
      LEARN_STATE_KEY(uid),
      JSON.stringify({
        scoreHistoryBySkill: {
          python_pandas: [{ attempt: '#1', scorePct: 100 }],
          sql_basics_joins: [{ attempt: '#1', scorePct: 100 }],
        },
        focusMinutesBySkill: {
          python_pandas: 50,
          sql_window_functions: 25,
        },
        completedPlannerDays: ['Mon', 'Tue', 'Wed', 'Thu'],
        streakDays: 4,
        xpBonus: 85,
      })
    );
  } catch {
    // ignore
  }
}

export function clearLocalCareerCaches(uid: string): void {
  try {
    localStorage.removeItem(ACTIVITY_KEY(uid));
    localStorage.removeItem(AGENT_HISTORY_KEY(uid));
    localStorage.removeItem(LEARN_STATE_KEY(uid));
  } catch {
    // ignore
  }
}
