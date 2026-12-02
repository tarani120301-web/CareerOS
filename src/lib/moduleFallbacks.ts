import type {
  AgentToolTrace,
  CareerProfileGraphSnapshot,
  DiscoveredPath,
  ProposedGraphMutation,
} from '../types/career.ts';
import { defaultRoleForBranch, placeholderHeadline } from './profileDefaults.ts';

function pickRole(branch?: string | null, targetRole?: string | null): string {
  return (targetRole || '').trim() || defaultRoleForBranch(branch);
}

export function fallbackDiscover(input: {
  branch: string;
  year: number;
  hoursPerWeek: number;
  interests?: string[];
}): { interpretationNote: string; topPaths: DiscoveredPath[] } {
  const branch = input.branch || 'CSE';
  const primary = defaultRoleForBranch(branch);
  const hours = input.hoursPerWeek || 8;
  const weeksBase = Math.max(6, Math.round(64 / Math.max(4, hours)));

  const catalog: Record<string, DiscoveredPath[]> = {
    'Backend Engineer': [
      {
        role: 'Backend Engineer',
        matchScore: 91,
        whyFit: `Strong alignment with B.Tech ${branch} Year ${input.year} programming and systems coursework at ${hours} hrs/week.`,
        branchLeverage: `${branch} problem solving, OS/DBMS concepts, and modular coding transfer directly into REST APIs and databases.`,
        timeToReadyWeeks: weeksBase,
        coreSkillsPreview: ['SQL & PostgreSQL', 'Node.js / Express or Python APIs', 'Git & Auth Basics', 'Docker / Testing'],
        firstStep: 'Design a 3-table PostgreSQL schema and expose 2 authenticated REST endpoints.',
      },
      {
        role: 'Data Analyst',
        matchScore: 84,
        whyFit: 'High internship demand for structured SQL + Python analysis with a fast 6–8 week ramp.',
        branchLeverage: 'Analytical debugging and discrete logic make SQL joins, window functions, and metrics clear.',
        timeToReadyWeeks: Math.max(6, weeksBase - 1),
        coreSkillsPreview: ['SQL Window Functions', 'Python (Pandas)', 'Tableau / Power BI', 'Exploratory Data Analysis'],
        firstStep: 'Write 5 SQL queries using GROUP BY, JOIN, and RANK() on an e-commerce dataset.',
      },
      {
        role: 'AI/ML Engineer',
        matchScore: 77,
        whyFit: 'Builds on Python + linear algebra foundations toward applied RAG and ML pipelines.',
        branchLeverage: `${branch} math and software engineering help you deploy real inference APIs.`,
        timeToReadyWeeks: weeksBase + 2,
        coreSkillsPreview: ['Python (NumPy & Pandas)', 'Scikit-Learn', 'FastAPI Model Serving', 'Evaluation Metrics'],
        firstStep: 'Train a baseline Scikit-Learn classifier and wrap predictions in a FastAPI endpoint.',
      },
    ],
    'Data Analyst': [
      {
        role: 'Data Analyst',
        matchScore: 92,
        whyFit: `Ideal starter track for B.Tech ${branch} Year ${input.year} at ${hours} hrs/week with fast, demonstrable portfolio proof.`,
        branchLeverage: `${branch} quantitative coursework and structured troubleshooting transfer cleanly into SQL and KPI dashboards.`,
        timeToReadyWeeks: weeksBase,
        coreSkillsPreview: ['SQL (Joins & Windows)', 'Python (Pandas)', 'Tableau / Power BI', 'Statistical Metrics'],
        firstStep: 'Load a real CSV into Pandas, clean null values, and summarize 3 actionable KPIs.',
      },
      {
        role: 'Backend Engineer',
        matchScore: 83,
        whyFit: 'Solid engineering track if you enjoy building APIs, data schemas, and backend logic.',
        branchLeverage: 'Coursework in C/Python and system architecture translates into API engineering.',
        timeToReadyWeeks: weeksBase + 1,
        coreSkillsPreview: ['Python / Node.js APIs', 'SQL Schema Design', 'REST & Auth', 'Git Workflows'],
        firstStep: 'Build a clean JSON API with input validation and SQLite/Postgres persistence.',
      },
      {
        role: 'Product Analyst',
        matchScore: 79,
        whyFit: 'Combines SQL metrics with user funnel analysis and product intuition.',
        branchLeverage: 'Systems thinking helps break user journeys into measurable conversion funnels.',
        timeToReadyWeeks: weeksBase,
        coreSkillsPreview: ['SQL Funnel Queries', 'A/B Testing Basics', 'Dashboard Storytelling', 'Excel / Sheets Modeling'],
        firstStep: 'Map a 4-step signup funnel in SQL and compute step-by-step drop-off rates.',
      },
    ],
  };

  const selected =
    catalog[primary] || [
      {
        role: primary,
        matchScore: 90,
        whyFit: `Calibrated to B.Tech ${branch} Year ${input.year} with ${hours} hrs/week availability.`,
        branchLeverage: `Your ${branch} foundation gives you structured engineering habits that accelerate applied projects.`,
        timeToReadyWeeks: weeksBase,
        coreSkillsPreview: ['Python / Core Language', 'SQL & Data Modeling', 'API & Git Basics', 'Capstone Case Study'],
        firstStep: `Complete a 45-minute starter tutorial in ${primary} core tools and push your notes to GitHub.`,
      },
      ...catalog['Backend Engineer'].filter((p) => p.role !== primary).slice(0, 2),
    ];

  return {
    interpretationNote: `Tailored for B.Tech ${branch} (Year ${input.year}, ${hours} hrs/week) focusing on realistic internship readiness.`,
    topPaths: selected,
  };
}

export function fallbackRoadmap(input: {
  targetRole?: string;
  branch?: string;
  hoursPerWeek?: number;
  horizonWeeks?: number;
  previousRole?: string | null;
}) {
  const role = pickRole(input.branch, input.targetRole);
  const hours = Math.max(4, input.hoursPerWeek || 8);
  const horizon = Math.max(4, input.horizonWeeks || 8);
  const mid = Math.max(2, Math.floor(horizon / 2));

  const isData = /data|analyst|ai|ml/i.test(role);
  const milestones = [
    {
      weekStart: 1,
      weekEnd: Math.min(2, horizon),
      title: isData ? 'Master Core SQL & Relational Queries' : `Master Core ${role} Fundamentals & Git`,
      moduleTag: 'learn',
      linkedSkills: isData ? ['SQL (Joins & Windows)'] : ['Core Language & Git', 'SQL & Data Modeling'],
      estimatedHours: hours * 2,
      whyThisNow: `Establishes the foundational ${role} syntax tested in nearly every internship screen.`,
      status: 'todo' as const,
    },
    {
      weekStart: Math.min(3, horizon),
      weekEnd: mid,
      title: isData ? 'Python (Pandas) Data Cleaning & Analysis' : 'Build Core API & Data Persistence Layer',
      moduleTag: 'learn',
      linkedSkills: isData ? ['Python (Pandas)'] : ['REST APIs & Backend Logic'],
      estimatedHours: hours * 2,
      whyThisNow: 'Turns raw technical theory into repeatable engineering workflows.',
      status: 'todo' as const,
    },
    {
      weekStart: Math.min(mid + 1, horizon),
      weekEnd: Math.min(mid + 2, horizon),
      title: `Ship Scoped ${role} Portfolio Capstone`,
      moduleTag: 'build',
      linkedSkills: isData ? ['SQL (Joins & Windows)', 'Python (Pandas)'] : ['REST APIs & Backend Logic', 'Core Language & Git'],
      estimatedHours: hours * 2,
      whyThisNow: 'Verified project proof raises recruiter confidence far more than coursework alone.',
      status: 'todo' as const,
    },
    {
      weekStart: Math.max(mid + 2, horizon - 1),
      weekEnd: horizon - 1,
      title: 'Join 1 Hackathon / Open-Source Sprint & Compile Identity',
      moduleTag: 'opportunity',
      linkedSkills: [],
      estimatedHours: hours,
      whyThisNow: 'Adds external team proof and compiles your ATS resume before applications.',
      status: 'todo' as const,
    },
    {
      weekStart: horizon,
      weekEnd: horizon,
      title: `Tailor Applications & Mock Interview for ${role}`,
      moduleTag: 'apply',
      linkedSkills: [],
      estimatedHours: hours,
      whyThisNow: 'Converts your verified skills and shipped project into internship interviews.',
      status: 'todo' as const,
    },
  ];

  return {
    adaptationSummary: input.previousRole && input.previousRole !== role
      ? `Adapted your ${horizon}-week plan from ${input.previousRole} to ${role} at ${hours} hrs/week, keeping transferable engineering fundamentals.`
      : `Built a realistic ${horizon}-week ${role} roadmap paced at ${hours} hrs/week.`,
    changeHighlights: [
      `Prioritized highest-leverage ${role} proof within ${hours} hrs/week.`,
      'Ordered Learn → Build → Opportunities → Apply so prerequisites unlock smoothly.',
    ],
    milestones,
  };
}

export function fallbackLearnPlan(input: { targetRole?: string; branch?: string }) {
  const role = pickRole(input.branch, input.targetRole);
  const isData = /data|analyst|ai|ml/i.test(role);

  const gaps = isData
    ? [
        {
          skillName: 'SQL (Joins & Windows)',
          category: 'core',
          priority: 'high',
          whyRequired: `Essential for querying relational datasets and technical screens in ${role} internships.`,
          resources: [
            { title: 'Kaggle Intro & Advanced SQL', url: 'https://www.kaggle.com/learn/intro-to-sql', type: 'course' },
            { title: 'PostgreSQL Window Functions Docs', url: 'https://www.postgresql.org/docs/current/tutorial-window.html', type: 'docs' },
          ],
        },
        {
          skillName: 'Python (Pandas)',
          category: 'core',
          priority: 'high',
          whyRequired: 'Standard toolkit for cleaning messy datasets, exploratory analysis, and metric pipelines.',
          resources: [
            { title: 'Kaggle Pandas Micro-Course', url: 'https://www.kaggle.com/learn/pandas', type: 'course' },
            { title: 'Official Python Tutorial', url: 'https://docs.python.org/3/tutorial/', type: 'docs' },
          ],
        },
        {
          skillName: 'Data Visualization & Dashboards',
          category: 'tool',
          priority: 'medium',
          whyRequired: 'Communicates insights clearly to product and business stakeholders.',
          resources: [
            { title: 'Kaggle Data Visualization', url: 'https://www.kaggle.com/learn/data-visualization', type: 'practice' },
          ],
        },
        {
          skillName: 'Git & Technical Case Write-Ups',
          category: 'soft',
          priority: 'medium',
          whyRequired: 'Makes every notebook and SQL script reviewable by hiring managers.',
          resources: [
            { title: 'freeCodeCamp Relational & Git Curriculum', url: 'https://www.freecodecamp.org/learn', type: 'practice' },
          ],
        },
      ]
    : [
        {
          skillName: 'REST APIs & Backend Logic',
          category: 'framework',
          priority: 'high',
          whyRequired: `Core production skill expected in ${role} internships.`,
          resources: [
            { title: 'MDN Web Docs: HTTP & APIs', url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP', type: 'docs' },
            { title: 'freeCodeCamp Back End Development', url: 'https://www.freecodecamp.org/learn', type: 'course' },
          ],
        },
        {
          skillName: 'SQL & Data Modeling',
          category: 'core',
          priority: 'high',
          whyRequired: 'Every real backend/software role relies on clean relational schemas and indexed queries.',
          resources: [
            { title: 'PostgreSQL Official Tutorial', url: 'https://www.postgresql.org/docs/current/tutorial.html', type: 'docs' },
            { title: 'Kaggle SQL Practice', url: 'https://www.kaggle.com/learn/intro-to-sql', type: 'practice' },
          ],
        },
        {
          skillName: 'Core Language & Git',
          category: 'tool',
          priority: 'high',
          whyRequired: 'Clean version control, testing, and debugging discipline for team codebases.',
          resources: [
            { title: 'Python Official Docs', url: 'https://docs.python.org/3/', type: 'docs' },
          ],
        },
        {
          skillName: 'System Design & Debugging',
          category: 'soft',
          priority: 'medium',
          whyRequired: 'Helps you reason about latency, edge cases, and clear technical trade-offs.',
          resources: [
            { title: 'Google Developers Technical Guides', url: 'https://developers.google.com/', type: 'docs' },
          ],
        },
      ];

  return {
    summary: `Prioritized ${gaps.length} high-impact skill gaps for ${role} with free, canonical study links.`,
    gaps,
  };
}

export function fallbackIdentity(input: { graph: CareerProfileGraphSnapshot }) {
  const { profile, skills, projects, opportunities } = input.graph;
  const role = pickRole(profile.branch, profile.targetRole);
  const verifiedNames = skills.filter((s) => s.status === 'verified').map((s) => s.name);
  const stackLine =
    verifiedNames.length > 0
      ? verifiedNames.slice(0, 4).join(' · ')
      : skills
          .slice(0, 3)
          .map((s) => s.name)
          .join(' · ') || 'Python · SQL · Problem Solving';

  const shippedProjects = projects.filter((p) => p.status === 'completed');
  const activeProjects = projects.length;

  return {
    headline: placeholderHeadline(profile.branch, profile.year, role).replace(
      'Projects & Core Stack',
      stackLine
    ),
    about: `B.Tech ${profile.branch} (Year ${profile.year}) student focused on ${role} internships. Dedicating ${profile.hoursPerWeek} hours/week to verified skill mastery (${verifiedNames.length} verified so far) and practical, testable engineering builds.`,
    resumeSummary: `B.Tech ${profile.branch} Year ${profile.year} candidate targeting ${role} roles with hands-on skills in ${stackLine}${activeProjects > 0 ? ` and ${activeProjects} scoped portfolio project(s)` : ''}.`,
    githubReadmeMd: `# Hi, I'm ${profile.displayName}\n\n- Academic Track: B.Tech ${profile.branch} (Year ${profile.year})\n- Target Role: ${role}\n- Verified & Active Skills: ${stackLine}\n- Portfolio Projects: ${projects.map((p) => p.title).join(', ') || 'Scoping first project'}\n- Opportunities: ${opportunities.map((o) => o.title).join(', ') || 'Exploring hackathons & OSS'}`,
    readinessScore: Math.max(
      profile.readinessScore,
      Math.min(100, verifiedNames.length * 10 + shippedProjects.length * 22 + 20)
    ),
    whyScore: `Based on ${verifiedNames.length} quiz-verified skills, ${shippedProjects.length} shipped project(s), and compiled resume artifacts.`,
    topFixes: [
      verifiedNames.length < 2
        ? 'Verify at least 2 core skills via 3-question quizzes in 03. Learn & Upskill.'
        : 'Keep verifying advanced tools to widen your ATS keyword match.',
      shippedProjects.length === 0
        ? 'Complete and ship 1 scoped project in 04. Build & Showcase with measured [X%] outcomes.'
        : 'Add measurable latency/accuracy benchmarks to your project bullets.',
      opportunities.length === 0
        ? 'Participate in 1 hackathon or open-source sprint from 05. Opportunities.'
        : 'Tailor 2 internship applications in 07. Internships & Jobs.',
    ],
  };
}

export function fallbackBootstrapPlan(input: {
  graph: CareerProfileGraphSnapshot;
  targetRole: string;
  hoursPerWeek?: number;
  horizonWeeks?: number;
  previousRole?: string | null;
}) {
  const rm = fallbackRoadmap({
    targetRole: input.targetRole,
    branch: input.graph.profile.branch,
    hoursPerWeek: input.hoursPerWeek || input.graph.profile.hoursPerWeek,
    horizonWeeks: input.horizonWeeks || 8,
    previousRole: input.previousRole,
  });
  const learn = fallbackLearnPlan({
    targetRole: input.targetRole,
    branch: input.graph.profile.branch,
  });
  const identity = fallbackIdentity({
    graph: {
      ...input.graph,
      profile: {
        ...input.graph.profile,
        targetRole: input.targetRole,
      },
    },
  });

  return {
    adaptationSummary: rm.adaptationSummary,
    milestones: rm.milestones,
    skillGaps: learn.gaps,
    identity,
  };
}

export function fallbackQuiz(input: { topic: string; targetRole: string }) {
  const topic = input.topic || 'Core Technical Skill';
  const lower = topic.toLowerCase();

  if (lower.includes('sql')) {
    return {
      topic,
      questions: [
        {
          id: 'q1',
          question: 'Which clause filters grouped aggregate results (e.g., COUNT(*) > 5) after GROUP BY runs?',
          options: ['WHERE', 'HAVING', 'ORDER BY', 'DISTINCT'],
          correctIndex: 1,
          explanation: 'WHERE filters individual rows before grouping; HAVING filters aggregated groups after GROUP BY.',
        },
        {
          id: 'q2',
          question: 'You want to keep every row from the left `students` table even if no match exists in `projects`. Which join do you use?',
          options: ['INNER JOIN', 'LEFT JOIN', 'CROSS JOIN', 'SELF JOIN'],
          correctIndex: 1,
          explanation: 'LEFT JOIN preserves all rows from the left table and fills unmatched right-table columns with NULL.',
        },
        {
          id: 'q3',
          question: 'Which window function assigns consecutive ranks without gaps when two rows tie for the same value?',
          options: ['ROW_NUMBER()', 'RANK()', 'DENSE_RANK()', 'NTILE(4)'],
          correctIndex: 2,
          explanation: 'DENSE_RANK() assigns identical ranks on ties without skipping subsequent rank numbers.',
        },
      ],
    };
  }

  if (lower.includes('python') || lower.includes('pandas')) {
    return {
      topic,
      questions: [
        {
          id: 'q1',
          question: 'In Pandas, which method safely aggregates a numeric column by category while ignoring NaN values by default?',
          options: ['df.groupby("cat")["val"].mean()', 'df.sort_values("cat")', 'df.pivot("cat")', 'df.dropna().T'],
          correctIndex: 0,
          explanation: 'groupby().mean() groups rows by category and skips NaNs automatically unless skipna=False.',
        },
        {
          id: 'q2',
          question: 'Why are vectorized Pandas/NumPy operations preferred over Python `for` loops on 500k rows?',
          options: [
            'They skip type checks completely',
            'They execute in compiled C loops over contiguous arrays',
            'They automatically distribute across GPUs',
            'They convert all floats to strings',
          ],
          correctIndex: 1,
          explanation: 'Vectorized operations push iteration into optimized C loops, avoiding Python interpreter overhead per row.',
        },
        {
          id: 'q3',
          question: 'What is the safest first step before merging two tables on `user_id`?',
          options: [
            'Delete every second row',
            'Check uniqueness, dtype parity, and whitespace/null keys',
            'Convert user_id to float64',
            'Use an outer cross join immediately',
          ],
          correctIndex: 1,
          explanation: 'Duplicate keys or mismatched dtypes (e.g. int vs string) cause silent row explosions or dropped matches.',
        },
      ],
    };
  }

  return {
    topic,
    questions: [
      {
        id: 'q1',
        question: `When applying ${topic} in a ${input.targetRole} project, what should you validate first before optimizing performance?`,
        options: [
          'Correctness on edge cases and representative inputs',
          'Rewriting everything in assembly',
          'Adding micro-caches without measuring bottlenecks',
          'Skipping error handling',
        ],
        correctIndex: 0,
        explanation: 'Verifying correctness and edge cases with real tests prevents optimizing buggy behavior.',
      },
      {
        id: 'q2',
        question: `Which habit makes your ${topic} code easiest for an internship mentor to review?`,
        options: [
          'Single 800-line file with single-letter variables',
          'Small modular functions, clear naming, and reproducible setup steps',
          'Committing node_modules or large binary outputs',
          'Hardcoding secrets directly inside source files',
        ],
        correctIndex: 1,
        explanation: 'Clean modularity, readable names, and reproducible setup instructions demonstrate production readiness.',
      },
      {
        id: 'q3',
        question: `If an automated check in ${topic} fails unexpectedly, what is the strongest debugging approach?`,
        options: [
          'Guess randomly until the error disappears',
          'Reproduce with a minimal input, inspect actual vs. expected state, and isolate the boundary',
          'Disable the failing assertion',
          'Ignore logs and restart from scratch',
        ],
        correctIndex: 1,
        explanation: 'Minimal reproduction and comparing actual vs. expected state pinpoints root causes systematically.',
      },
    ],
  };
}

export function fallbackStudyPack(input: {
  skillName: string;
  targetRole: string;
  branch?: string;
}) {
  const skill = input.skillName || 'Core Skill';
  return {
    skillName: skill,
    explanation: {
      skillName: skill,
      analogyTitle: `${skill}: The Organized Workshop Model`,
      simpleExplanation: `Think of ${skill} like setting up clear labeled stations in a workshop instead of piling parts on one table. For a ${input.targetRole}, it gives you a repeatable way to process inputs cleanly, catch mistakes early, and ship reliable results.`,
      realWorldExample: `During a ${input.targetRole} internship, you apply ${skill} when turning messy raw requirements or data into predictable outputs that teammates can test and reuse.`,
      keyTakeaway: `Master the core mental model of ${skill} on a small concrete example before memorizing advanced flags.`,
    },
    cards: [
      {
        id: 'fc1',
        front: `Why do ${input.targetRole} teams rely on ${skill} in production?`,
        back: `${skill} keeps workflows predictable, testable, and scalable as data or user requests grow.`,
        hint: 'Think reliability and team maintainability.',
      },
      {
        id: 'fc2',
        front: `What is a common beginner mistake when working with ${skill}?`,
        back: 'Skipping input/edge-case validation (nulls, empty arrays, boundary values) before running downstream logic.',
        hint: 'Consider dirty or unexpected inputs.',
      },
      {
        id: 'fc3',
        front: `How do you prove ${skill} competence on a student portfolio?`,
        back: `Ship one focused project using ${skill}, include test cases or sample outputs, and document trade-offs in your README.`,
        hint: 'Proof > passive tutorials.',
      },
      {
        id: 'fc4',
        front: `In a technical interview, how should you structure a ${skill} troubleshooting answer?`,
        back: 'Restate constraints, reproduce on a small example, verify assumptions step by step, and explain complexity or failure modes.',
        hint: 'Problem → Reproduction → Isolation → Fix.',
      },
      {
        id: 'fc5',
        front: `What should your 30-minute daily drill for ${skill} focus on?`,
        back: `Build or debug one realistic mini-scenario rather than passively re-reading documentation.`,
        hint: 'Active recall & practice.',
      },
    ],
  };
}

export function fallbackProjectSpec(input: {
  graph: CareerProfileGraphSnapshot;
  difficulty?: string;
  weekendCount?: number;
}) {
  const role = pickRole(input.graph.profile.branch, input.graph.profile.targetRole);
  const isData = /data|analyst|ai|ml/i.test(role);
  const weekends = input.weekendCount || 2;
  const knownSkills = input.graph.skills.slice(0, 3).map((s) => s.name);

  if (isData) {
    return {
      title: 'E-Commerce Funnel & Retention Diagnostics Engine',
      problemStatement:
        'Analyze multi-stage user session events in SQL and Python to pinpoint checkout drop-offs, cohort retention curves, and high-value product categories.',
      techStack: knownSkills.length ? [...new Set([...knownSkills, 'SQL', 'Python (Pandas)'])] : ['SQL', 'Python (Pandas)', 'Tableau / Charts'],
      tasks: [
        { id: 't1', label: 'Model normalized users, orders, and session_events tables in SQL with foreign keys' },
        { id: 't2', label: 'Write window-function queries to compute 7-day & 30-day cohort retention' },
        { id: 't3', label: 'Clean event anomalies in Pandas and output repeatable KPI summary tables' },
        { id: 't4', label: 'Publish an executive summary README with methodology, SQL snippets, and chart insights' },
      ],
      rubric: [
        'Zero duplicate-join inflation across cohort SQL queries',
        'Reproducible Python cleaning pipeline with documented assumptions',
        'Clear executive KPI visual showing conversion bottleneck',
        'Structured GitHub README with sample query results',
      ],
      whyRecommended: `Matches your ${role} target and ${weekends}-weekend scope while turning SQL + Python directly into recruiter-verifiable proof.`,
    };
  }

  return {
    title: 'Rate-Limited Campus Event & Submission API Service',
    problemStatement: `Build a structured backend/full-stack service for ${role} practice featuring input validation, relational storage, and automated integration tests.`,
    techStack: knownSkills.length ? [...new Set([...knownSkills, 'TypeScript / Python', 'PostgreSQL / SQLite'])] : ['Node.js / Express', 'PostgreSQL', 'REST APIs'],
    tasks: [
      { id: 't1', label: 'Design relational schema and seed deterministic sample records' },
      { id: 't2', label: 'Implement CRUD & search endpoints with schema validation and clear HTTP status codes' },
      { id: 't3', label: 'Add automated endpoint tests covering happy paths and invalid inputs' },
      { id: 't4', label: 'Document architecture, API contract, and setup instructions in README.md' },
    ],
    rubric: [
      'Clean separation between routes, validation, and data layer',
      'All error paths return consistent JSON messages without crashing',
      'Automated test suite passes cleanly from a single command',
      'Concise README with curl examples and schema diagram',
    ],
    whyRecommended: `Fits a ${weekends}-weekend sprint for B.Tech ${input.graph.profile.branch} and demonstrates production API habits for ${role} internships.`,
  };
}

export function fallbackProjectWriteUp(input: {
  title: string;
  targetRole: string;
  problemStatement: string;
  techStack: string[];
  completedTasks: string[];
}) {
  const stack = input.techStack.join(', ') || 'core stack';
  const tasks = input.completedTasks.length
    ? input.completedTasks
    : [input.problemStatement || `Implemented core ${input.title} architecture`];
  return {
    summary: `Built ${input.title} for a ${input.targetRole} portfolio using ${stack}, focusing on clean architecture, validation, and reproducible execution.`,
    impactBullets: [
      `Engineered ${input.title} with ${stack} to solve: ${input.problemStatement.slice(0, 120)}`,
      ...tasks.slice(0, 2).map((t) => `Implemented ${t.replace(/\.$/, '')}, verifying behavior across edge cases ([X%] latency/accuracy benchmark).`),
    ],
  };
}

export function fallbackOpportunities(input: { graph: CareerProfileGraphSnapshot }) {
  const role = pickRole(input.graph.profile.branch, input.graph.profile.targetRole);
  const sources = [
    { uri: 'https://www.sih.gov.in/', title: 'Smart India Hackathon Official' },
    { uri: 'https://gssoc.girlscript.tech/', title: 'GirlScript Summer of Code' },
    { uri: 'https://www.kaggle.com/competitions', title: 'Kaggle Competitions' },
    { uri: 'https://unstop.com/hackathons', title: 'Unstop Student Hackathons' },
  ];

  return {
    opportunities: [
      {
        title: 'Smart India Hackathon (SIH) Student Edition',
        type: 'hackathon',
        deadline: 'Rolling campus nominations',
        url: 'https://www.sih.gov.in/',
        sourceTitle: 'Smart India Hackathon Official',
        fitScore: 86,
        fitReason: `Team-based national problem statements well suited for B.Tech ${input.graph.profile.branch} Year ${input.graph.profile.year} builders targeting ${role}.`,
      },
      {
        title: 'GirlScript Summer of Code (GSSoC)',
        type: 'oss',
        deadline: 'Upcoming seasonal cohort',
        url: 'https://gssoc.girlscript.tech/',
        sourceTitle: 'GirlScript Summer of Code',
        fitScore: 84,
        fitReason: 'Beginner-friendly Indian open-source cohort ideal for building verifiable GitHub PR history.',
      },
      {
        title: 'Kaggle Getting-Started & Playground Competitions',
        type: 'competition',
        deadline: 'Monthly rolling challenges',
        url: 'https://www.kaggle.com/competitions',
        sourceTitle: 'Kaggle Competitions',
        fitScore: 80,
        fitReason: 'Hands-on tabular & analytical challenges with public notebooks you can showcase.',
      },
      {
        title: 'Unstop Campus & Tech Hackathons',
        type: 'hackathon',
        deadline: 'Weekly active tracks',
        url: 'https://unstop.com/hackathons',
        sourceTitle: 'Unstop Student Hackathons',
        fitScore: 78,
        fitReason: 'Fast weekend problem statements hosted by engineering teams across India.',
      },
    ],
    sources,
    groundingNote: 'Showing curated sample opportunities while AI search is busy.',
  };
}

export function fallbackJobsSearch(input: {
  graph: CareerProfileGraphSnapshot;
  query?: string;
}) {
  const role = pickRole(input.graph.profile.branch, input.graph.profile.targetRole);
  const sources = [
    { uri: 'https://internship.aicte-india.org/', title: 'AICTE Internship Portal' },
    { uri: 'https://internshala.com/internships/', title: 'Internshala Tech Internships' },
    { uri: 'https://unstop.com/internships', title: 'Unstop Engineering Internships' },
  ];

  return {
    listings: [
      {
        company: 'AICTE National Internship Portal',
        role: `${role} Intern Track`,
        url: 'https://internship.aicte-india.org/',
        sourceTitle: 'AICTE Internship Portal',
        matchScore: 82,
        whyMatch: `Official government & industry student internship listings suited for B.Tech ${input.graph.profile.branch} Year ${input.graph.profile.year}.`,
      },
      {
        company: 'Internshala Verified Startups',
        role: `${role} (Remote / Hybrid Intern)`,
        url: 'https://internshala.com/internships/',
        sourceTitle: 'Internshala Tech Internships',
        matchScore: 78,
        whyMatch: `Active entry-level ${role} internship postings accepting B.Tech students with portfolio projects.`,
      },
      {
        company: 'Unstop Early-Career Challenges',
        role: `${role} Hiring Track`,
        url: 'https://unstop.com/internships',
        sourceTitle: 'Unstop Engineering Internships',
        matchScore: 75,
        whyMatch: 'Includes coding/case-study hiring sprints that value verified skills over prior experience.',
      },
    ],
    sources,
    groundingNote: 'Showing sample student internship portals while AI search is busy.',
  };
}

export function fallbackJdTailor(input: {
  graph: CareerProfileGraphSnapshot;
  company: string;
  role: string;
  jobDescription: string;
}) {
  const verified = input.graph.skills.filter((s) => s.status === 'verified').map((s) => s.name);
  const jdLower = input.jobDescription.toLowerCase();
  const candidates = ['sql', 'python', 'react', 'node', 'docker', 'aws', 'tableau', 'git', 'typescript'];
  const mentioned = candidates.filter((c) => jdLower.includes(c));
  const missing = mentioned.filter(
    (m) => !input.graph.skills.some((s) => s.name.toLowerCase().includes(m))
  );
  const projBullets = input.graph.projects.flatMap((p) =>
    p.writeUpBullets.length > 0 ? p.writeUpBullets : [p.problemStatement]
  );

  return {
    matchScore: Math.min(92, Math.max(48, 52 + verified.length * 9 + input.graph.projects.length * 8 - missing.length * 5)),
    jdGaps: missing.length > 0 ? missing.map((m) => m.toUpperCase()) : ['Domain-specific production exposure'],
    honestAssessment: `Honest comparison against your ${input.graph.profile.branch} Profile Graph: you bring ${verified.length} verified skill(s) and ${input.graph.projects.length} project(s). Focus your resume on genuine completed work while closing any missing JD tools.`,
    tailoredBullets:
      projBullets.length > 0
        ? projBullets.slice(0, 3)
        : [
            `Applied ${verified.join(', ') || input.graph.profile.branch + ' coursework'} toward structured ${input.role} deliverables.`,
            'Built modular, documented technical workflows with clear verification checks ([X%] reliability improvement).',
          ],
    coverLetter: `Dear ${input.company} Hiring Team,\n\nI am a B.Tech ${input.graph.profile.branch} (Year ${input.graph.profile.year}) student excited to apply for the ${input.role} internship. Through verified practice in ${verified.join(', ') || 'core engineering fundamentals'}${input.graph.projects[0] ? ` and building "${input.graph.projects[0].title}"` : ''}, I enjoy turning clear problem statements into tested deliverables.\n\nThank you for considering my application.\n\nBest regards,\n${input.graph.profile.displayName}`,
  };
}

export function fallbackMockInterview(input: {
  graph: CareerProfileGraphSnapshot;
  role: string;
  question?: string;
  studentAnswer?: string;
}) {
  const hasAnswer = Boolean(input.studentAnswer && input.studentAnswer.trim().length > 0);
  const topProject = input.graph.projects[0]?.title;
  const gapSkill = input.graph.skills.find((s) => s.status !== 'verified')?.name || 'SQL & Debugging';

  if (!hasAnswer) {
    return {
      nextQuestion: topProject
        ? `Walk me through "${topProject}": what was the trickiest technical bug or data bottleneck you hit, and how did you verify your fix?`
        : `For a ${input.role} internship, imagine an endpoint or query suddenly slows down 10x on realistic input—what 3 checks do you run first?`,
      hasEvaluation: false,
      score: 0,
      strengths: [],
      improvements: [],
      weaknessSkillTag: '',
    };
  }

  const wordCount = (input.studentAnswer || '').trim().split(/\s+/).length;
  const score = wordCount >= 35 ? 8 : wordCount >= 15 ? 6 : 4;

  return {
    nextQuestion: `Follow-up for ${input.role}: how would you test edge cases (nulls, timeouts, or duplicate inputs) before deploying that solution?`,
    hasEvaluation: true,
    score,
    strengths: [
      'Addressed the core prompt directly with a practical engineering mindset.',
      wordCount >= 20 ? 'Provided concrete context instead of a one-line reply.' : 'Clear concise summary.',
    ],
    improvements: [
      'Include one specific metric, complexity trade-off, or validation step to make the answer stand out.',
      `Connect your answer to a verified build or ${gapSkill} test case.`,
    ],
    weaknessSkillTag: score < 7 ? gapSkill : '',
  };
}

export function fallbackAgentChat(input: {
  message: string;
  graph: CareerProfileGraphSnapshot;
}): {
  reply: string;
  toolTrace: AgentToolTrace[];
  proposedMutations: ProposedGraphMutation[];
} {
  const { profile, skills, milestones, projects } = input.graph;
  const role = pickRole(profile.branch, profile.targetRole);
  const verified = skills.filter((s) => s.status === 'verified').map((s) => s.name);
  const nextGap = skills.find((s) => s.status !== 'verified');
  const nextMilestone = milestones.find((m) => m.status !== 'done');

  return {
    reply: `AI is currently busy, so I ran a local Profile Graph check for your B.Tech ${profile.branch} (Year ${profile.year}) ${role} track.\n\n• Readiness: ${profile.readinessScore}/100 (${verified.length}/${skills.length} skills verified, ${projects.length} project(s))\n• Priority Next Step: ${nextGap ? `Verify "${nextGap.name}" in 03. Learn & Upskill` : nextMilestone ? `Complete "${nextMilestone.title}" in 02. Roadmap` : `Compile Identity or apply to ${role} internships`}.\n\nClick Retry above if you'd like me to re-run live AI tool orchestration.`,
    toolTrace: [
      {
        tool: 'Profile Graph',
        fnName: 'get_profile_graph',
        summary: `Inspected ${skills.length} skills, ${milestones.length} milestones, and ${projects.length} projects locally`,
      },
    ],
    proposedMutations: [],
  };
}
