import {
  ArrowRight,
  BookOpen,
  Bot,
  Briefcase,
  CheckCircle2,
  Compass,
  FileBadge2,
  FolderGit2,
  Map,
  ShieldCheck,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { signInWithGoogle } from '../lib/firebase';

interface ModuleNodeInfo {
  id: string;
  number: string;
  title: string;
  question: string;
  description: string;
  graphEffect: string;
  icon: React.ComponentType<{ className?: string }>;
  angleDeg: number;
  accent: string;
}

const MODULE_NODES: ModuleNodeInfo[] = [
  {
    id: 'discover',
    number: '01',
    title: 'Discover',
    question: 'Where should I start?',
    description:
      'Adaptive quiz handles vague interests or zero experience and outputs 3 ranked career paths with plain-language reasons.',
    graphEffect: 'Writes initial interests, hours/week, and chosen target role.',
    icon: Compass,
    angleDeg: -90,
    accent: 'text-teal-300 border-teal-400/40 bg-teal-500/10',
  },
  {
    id: 'roadmap',
    number: '02',
    title: 'Roadmap',
    question: "What's next?",
    description:
      'Builds a realistic weekly milestone plan calibrated to your semester hours and adapts cleanly when you pivot goals.',
    graphEffect: 'Writes time-boxed milestones linked to target skills.',
    icon: Map,
    angleDeg: -45,
    accent: 'text-blue-300 border-blue-400/40 bg-blue-500/10',
  },
  {
    id: 'learn',
    number: '03',
    title: 'Learn & Upskill',
    question: 'What should I learn?',
    description:
      'Diffs your Profile Graph against internship requirements, curates free docs, and verifies mastery via 3-question quizzes.',
    graphEffect: 'Upgrades skill nodes from gap to verified.',
    icon: BookOpen,
    angleDeg: 0,
    accent: 'text-indigo-300 border-indigo-400/40 bg-indigo-500/10',
  },
  {
    id: 'build',
    number: '04',
    title: 'Build & Showcase',
    question: 'What can I create?',
    description:
      'Scopes weekend portfolio projects matched to your verified skills with task checklists, rubrics, and honest write-ups.',
    graphEffect: 'Writes shipped project proof and resume bullets.',
    icon: FolderGit2,
    angleDeg: 45,
    accent: 'text-teal-300 border-teal-400/40 bg-teal-500/10',
  },
  {
    id: 'opportunities',
    number: '05',
    title: 'Opportunities',
    question: 'Where can I participate?',
    description:
      'Uses Google Search grounding to find live hackathons, open-source programs, and contests ranked by roadmap fit.',
    graphEffect: 'Saves grounded event deadlines and participation proof.',
    icon: Trophy,
    angleDeg: 90,
    accent: 'text-blue-300 border-blue-400/40 bg-blue-500/10',
  },
  {
    id: 'identity',
    number: '06',
    title: 'Professional Identity',
    question: 'How do I present myself?',
    description:
      'Compiles an ATS resume, LinkedIn headline/about, GitHub README, and Readiness Score strictly from verified graph nodes.',
    graphEffect: 'Computes explainable Readiness Score and top fixes.',
    icon: FileBadge2,
    angleDeg: 135,
    accent: 'text-indigo-300 border-indigo-400/40 bg-indigo-500/10',
  },
  {
    id: 'jobs',
    number: '07',
    title: 'Internships & Jobs',
    question: 'How do I get selected?',
    description:
      'Matches real listings via Search, analyzes JD gaps, tailors bullets honestly, and loops mock interview weaknesses back to Learn.',
    graphEffect: 'Tracks applications and feeds interview gaps back to 03. Learn.',
    icon: Briefcase,
    angleDeg: 180,
    accent: 'text-teal-300 border-teal-400/40 bg-teal-500/10',
  },
  {
    id: 'agent',
    number: '08',
    title: 'AI Career Agent',
    question: 'Make everything connected.',
    description:
      'Proactive Gemini agent with tool calling across every module, visible reasoning traces, and confirmation gates before pivots.',
    graphEffect: 'Orchestrates multi-step plans and triggers proactive nudges.',
    icon: Bot,
    angleDeg: 225,
    accent: 'text-blue-300 border-blue-400/40 bg-blue-500/10',
  },
];

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Map Your Baseline',
    body: 'Start in 3 minutes even with vague goals or zero internships. Discover turns your branch, interests, and weekly hours into 3 ranked tracks.',
    icon: Compass,
  },
  {
    step: '02',
    title: 'Verify Skills & Ship Proof',
    body: 'Skip tutorial hell. Follow a weekly roadmap, pass 3-question scenario quizzes, and build scoped weekend projects with clear rubrics.',
    icon: CheckCircle2,
  },
  {
    step: '03',
    title: 'Compile Living Identity',
    body: 'Your ATS resume, LinkedIn bio, GitHub README, and 0–100 Readiness Score update automatically from verified proof—never fabricated metrics.',
    icon: FileBadge2,
  },
  {
    step: '04',
    title: 'Apply With Grounded Match',
    body: 'Find real hackathons and internships via Google Search grounding, tailor honestly to any JD, and loop mock interview gaps back to practice.',
    icon: Sparkles,
  },
];

export function AuthLanding() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeNode, setActiveNode] = useState<ModuleNodeInfo>(MODULE_NODES[0]);

  async function handleSignIn() {
    setLoading(true);
    setError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google Sign-In failed.');
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#060A16] text-slate-100 relative overflow-x-hidden scroll-smooth">
      {/* Subtle Animated Network Gradient Mesh Background */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <motion.div
          animate={{ opacity: [0.35, 0.55, 0.35], scale: [1, 1.06, 1] }}
          transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -top-40 -left-32 w-[560px] h-[560px] rounded-full bg-indigo-600/20 blur-[120px]"
        />
        <motion.div
          animate={{ opacity: [0.3, 0.5, 0.3], scale: [1.05, 0.98, 1.05] }}
          transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute top-1/4 -right-32 w-[520px] h-[520px] rounded-full bg-blue-500/20 blur-[120px]"
        />
        <motion.div
          animate={{ opacity: [0.2, 0.4, 0.2] }}
          transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute bottom-0 left-1/3 w-[480px] h-[480px] rounded-full bg-teal-500/15 blur-[130px]"
        />
        <div
          className="absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              'radial-gradient(circle at 1px 1px, rgba(148,163,184,0.8) 1px, transparent 0)',
            backgroundSize: '36px 36px',
          }}
        />
      </div>

      {/* Top Navigation (3-Zone Contract) */}
      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#060A16]/80 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            CareerOS
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-300">
            <a
              href="#network"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Connected Modules
            </a>
            <a
              href="#how-it-works"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              How It Works
            </a>
            <a
              href="#preview"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Analytics Preview
            </a>
            <a
              href="#trust"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Guardrails
            </a>
          </nav>

          <button
            onClick={handleSignIn}
            disabled={loading}
            className="px-4 py-2 text-xs font-semibold bg-gradient-to-r from-indigo-500 via-blue-500 to-teal-500 text-white rounded-lg hover:brightness-110 disabled:opacity-60 transition-all whitespace-nowrap shrink-0 shadow-lg shadow-blue-600/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400"
          >
            {loading ? 'Signing in...' : 'Get Started'}
          </button>
        </div>
      </header>

      <main id="top" className="relative z-10">
        {/* Hero Section */}
        <section className="max-w-7xl mx-auto px-6 pt-16 pb-14 lg:pt-24 lg:pb-20">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55 }}
            className="max-w-3xl mx-auto text-center space-y-6"
          >
            <p className="text-xs font-medium tracking-wide text-teal-300">
              Built for B.Tech Undergraduates · Career Profile Graph · Powered by Gemini
            </p>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-white leading-[1.08] [text-wrap:balance]">
              From career confusion to career clarity
            </h1>
            <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-2xl mx-auto">
              One connected Career Profile Graph where discovery, roadmaps, verified skills,
              projects, and grounded job applications feed each other automatically.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
              <button
                onClick={handleSignIn}
                disabled={loading}
                className="inline-flex items-center gap-2 px-6 py-3.5 text-sm font-semibold bg-gradient-to-r from-indigo-500 via-blue-500 to-teal-500 text-white rounded-xl hover:brightness-110 disabled:opacity-60 transition-all shadow-xl shadow-indigo-600/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400"
              >
                <span>{loading ? 'Connecting Workspace...' : 'Get Started with Google'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <a
                href="#network"
                className="inline-flex items-center gap-2 px-5 py-3.5 text-sm font-medium text-slate-200 bg-slate-900/80 border border-slate-700/80 rounded-xl hover:border-slate-500 transition-colors"
              >
                Explore 8-Module Network
              </a>
            </div>

            {error && (
              <div className="max-w-md mx-auto p-3 bg-red-950/60 border border-red-500/40 rounded-xl text-sm text-red-200">
                {error}
              </div>
            )}
          </motion.div>
        </section>

        {/* Interactive 8-Module Connected Network Visualization */}
        <section id="network" className="max-w-7xl mx-auto px-6 py-12 lg:py-16">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-80px' }}
            transition={{ duration: 0.5 }}
            className="bg-slate-900/70 border border-slate-800 rounded-2xl p-6 lg:p-10 shadow-2xl shadow-indigo-950/30"
          >
            <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-blue-300">
                  Interactive Architecture · Hover or Tap Any Node
                </p>
                <h2 className="text-2xl lg:text-3xl font-bold text-white">
                  Eight modules connected by one AI Career Core
                </h2>
              </div>
              <p className="text-xs text-slate-400 max-w-sm">
                Every action updates your Career Profile Graph so output from one step drives the
                next.
              </p>
            </div>

            <div className="grid lg:grid-cols-12 gap-8 items-center">
              {/* Orbital SVG + Node Buttons (Desktop radial + Mobile clean grid) */}
              <div className="lg:col-span-7">
                {/* Desktop Radial Orbital Diagram */}
                <div className="hidden sm:block relative mx-auto w-full max-w-[520px] aspect-square">
                  <svg
                    viewBox="0 0 500 500"
                    className="w-full h-full"
                    aria-hidden="true"
                  >
                    <defs>
                      <radialGradient id="coreGlow" cx="50%" cy="50%" r="50%">
                        <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.35" />
                        <stop offset="100%" stopColor="#0F172A" stopOpacity="0" />
                      </radialGradient>
                      <linearGradient id="lineGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#6366F1" />
                        <stop offset="50%" stopColor="#3B82F6" />
                        <stop offset="100%" stopColor="#14B8A6" />
                      </linearGradient>
                    </defs>

                    <circle cx="250" cy="250" r="195" fill="none" stroke="#1E293B" strokeDasharray="5 6" />
                    <circle cx="250" cy="250" r="115" fill="url(#coreGlow)" />

                    {MODULE_NODES.map((node) => {
                      const rad = (node.angleDeg * Math.PI) / 180;
                      const x2 = 250 + Math.cos(rad) * 185;
                      const y2 = 250 + Math.sin(rad) * 185;
                      const isActive = activeNode.id === node.id;
                      return (
                        <g key={node.id}>
                          <line
                            x1="250"
                            y1="250"
                            x2={x2}
                            y2={y2}
                            stroke={isActive ? 'url(#lineGrad)' : '#334155'}
                            strokeWidth={isActive ? 2.5 : 1.25}
                            strokeOpacity={isActive ? 1 : 0.7}
                          />
                          {isActive && (
                            <circle cx={(250 + x2) / 2} cy={(250 + y2) / 2} r="4" fill="#2DD4BF" />
                          )}
                        </g>
                      );
                    })}
                  </svg>

                  {/* Central AI Core */}
                  <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-36 h-36 rounded-full bg-slate-950/95 border border-indigo-400/50 shadow-[0_0_40px_rgba(59,130,246,0.35)] flex flex-col items-center justify-center text-center p-3">
                    <Sparkles className="w-5 h-5 text-teal-300 mb-1" />
                    <span className="text-xs font-bold text-white leading-tight">
                      AI Career Core
                    </span>
                    <span className="text-[11px] text-slate-400 mt-0.5">Profile Graph</span>
                  </div>

                  {/* 8 Orbiting Module Nodes */}
                  {MODULE_NODES.map((node) => {
                    const Icon = node.icon;
                    const rad = (node.angleDeg * Math.PI) / 180;
                    const leftPct = 50 + Math.cos(rad) * 37;
                    const topPct = 50 + Math.sin(rad) * 37;
                    const isActive = activeNode.id === node.id;
                    return (
                      <button
                        key={node.id}
                        type="button"
                        onMouseEnter={() => setActiveNode(node)}
                        onFocus={() => setActiveNode(node)}
                        onClick={() => setActiveNode(node)}
                        style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                        className={`-translate-x-1/2 -translate-y-1/2 absolute px-3 py-2 rounded-xl border backdrop-blur-md transition-all duration-200 flex items-center gap-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 ${
                          isActive
                            ? 'bg-slate-800 border-teal-400 text-white shadow-lg shadow-teal-500/20 scale-105 z-20'
                            : 'bg-slate-900/90 border-slate-700/80 text-slate-300 hover:border-slate-500 z-10'
                        }`}
                      >
                        <Icon className="w-4 h-4 text-teal-300 shrink-0" />
                        <span className="text-xs font-semibold whitespace-nowrap">
                          {node.number}. {node.title}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Mobile Fallback Grid */}
                <div className="grid grid-cols-2 gap-2.5 sm:hidden">
                  {MODULE_NODES.map((node) => {
                    const Icon = node.icon;
                    const isActive = activeNode.id === node.id;
                    return (
                      <button
                        key={node.id}
                        type="button"
                        onClick={() => setActiveNode(node)}
                        className={`p-3 rounded-xl border text-left transition-colors ${
                          isActive
                            ? 'bg-slate-800 border-teal-400 text-white'
                            : 'bg-slate-950/60 border-slate-800 text-slate-300'
                        }`}
                      >
                        <div className="flex items-center gap-2 mb-1">
                          <Icon className="w-4 h-4 text-teal-300 shrink-0" />
                          <span className="text-xs font-semibold truncate">{node.title}</span>
                        </div>
                        <p className="text-[11px] text-slate-400 truncate">{node.question}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Active Node Inspector Card */}
              <div className="lg:col-span-5 bg-slate-950/80 border border-slate-800 rounded-2xl p-6 space-y-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-teal-300">
                    Module {activeNode.number} / 08
                  </span>
                  <span className="text-xs text-slate-400">{activeNode.question}</span>
                </div>

                <div className="flex items-center gap-3">
                  <div className={`p-3 rounded-xl border ${activeNode.accent}`}>
                    <activeNode.icon className="w-6 h-6" />
                  </div>
                  <h3 className="text-xl font-bold text-white">{activeNode.title}</h3>
                </div>

                <p className="text-sm text-slate-300 leading-relaxed">{activeNode.description}</p>

                <div className="pt-4 border-t border-slate-800 space-y-1.5">
                  <p className="text-xs font-semibold text-indigo-300">
                    Career Profile Graph Connection
                  </p>
                  <p className="text-xs text-slate-400 leading-relaxed">{activeNode.graphEffect}</p>
                </div>

                <button
                  onClick={handleSignIn}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 rounded-xl transition-colors"
                >
                  <span>Try {activeNode.title} in CareerOS</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </motion.div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="max-w-7xl mx-auto px-6 py-12 lg:py-16 space-y-8">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-medium text-teal-300">How It Works</p>
            <h2 className="text-2xl lg:text-3xl font-bold text-white">
              One continuous loop instead of disconnected tabs
            </h2>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {HOW_IT_WORKS.map((item, idx) => {
              const Icon = item.icon;
              return (
                <motion.div
                  key={item.step}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: '-40px' }}
                  transition={{ duration: 0.4, delay: idx * 0.08 }}
                  className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 space-y-4 hover:border-indigo-500/40 transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <div className="p-2.5 rounded-xl bg-indigo-500/10 border border-indigo-400/30 text-indigo-300">
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-xs font-mono text-slate-500">{item.step}</span>
                  </div>
                  <h3 className="text-base font-semibold text-white">{item.title}</h3>
                  <p className="text-xs text-slate-400 leading-relaxed">{item.body}</p>
                </motion.div>
              );
            })}
          </div>
        </section>

        {/* Visual Dashboard & Analytics Preview */}
        <section id="preview" className="max-w-7xl mx-auto px-6 py-12 lg:py-16">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ duration: 0.5 }}
            className="bg-gradient-to-br from-slate-900/90 to-slate-950 border border-slate-800 rounded-2xl p-6 lg:p-10 grid lg:grid-cols-12 gap-8 items-center"
          >
            <div className="lg:col-span-5 space-y-4">
              <p className="text-xs font-medium text-blue-300">Live Progress Analytics</p>
              <h2 className="text-2xl lg:text-3xl font-bold text-white">
                See exactly where you stand—and what moves the needle
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                Your dashboard tracks readiness, target role skill gaps, weekly study velocity, and
                application funnels in real time, pairing every chart with a plain-language next
                step.
              </p>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3.5">
                  <p className="text-xs text-slate-400">Sample Readiness</p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-teal-300 mt-1">
                    74%
                  </p>
                </div>
                <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3.5">
                  <p className="text-xs text-slate-400">Starter Sprint</p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-blue-300 mt-1">
                    8 wks
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-5">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div>
                  <p className="text-xs text-slate-400">Sample Student · B.Tech ECE Year 2</p>
                  <p className="text-sm font-semibold text-white">Target: Data Analyst Intern</p>
                </div>
                <span className="text-xs font-mono tabular-nums text-teal-300">
                  Readiness 74/100
                </span>
              </div>

              <div className="grid sm:grid-cols-3 gap-3 text-xs">
                <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3.5 space-y-1">
                  <p className="text-slate-400">Skills Verified</p>
                  <p className="text-lg font-bold font-mono tabular-nums text-white">4 / 6</p>
                  <p className="text-teal-300">SQL · Pandas · EDA</p>
                </div>
                <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3.5 space-y-1">
                  <p className="text-slate-400">Projects Shipped</p>
                  <p className="text-lg font-bold font-mono tabular-nums text-white">2</p>
                  <p className="text-blue-300">Rubric & README verified</p>
                </div>
                <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3.5 space-y-1">
                  <p className="text-slate-400">Next Best Action</p>
                  <p className="text-sm font-semibold text-white">Pass Tableau Quiz</p>
                  <p className="text-indigo-300">+12% readiness boost</p>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>8-Week Roadmap Completion</span>
                  <span className="font-mono tabular-nums text-slate-200">68%</span>
                </div>
                <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                  <div className="h-full w-[68%] bg-gradient-to-r from-indigo-500 via-blue-500 to-teal-400 rounded-full" />
                </div>
              </div>
            </div>
          </motion.div>
        </section>

        {/* Guardrails & Final CTA */}
        <section id="trust" className="max-w-7xl mx-auto px-6 py-12 pb-20">
          <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 lg:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="flex items-center gap-2 text-xs font-semibold text-teal-300">
                <ShieldCheck className="w-4 h-4" />
                <span>Explainable & Responsible by Design</span>
              </div>
              <h2 className="text-xl font-bold text-white">
                Zero fabricated jobs, zero invented resume claims, and student-editable outputs.
              </h2>
              <p className="text-xs text-slate-400">
                External opportunities and internships are grounded with Google Search citations, and
                your Career Profile Graph stays isolated to your verified Google account.
              </p>
            </div>

            <button
              onClick={handleSignIn}
              disabled={loading}
              className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold bg-white text-slate-950 rounded-xl hover:bg-slate-200 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
            >
              <span>{loading ? 'Signing in...' : 'Get Started Now'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>
      </main>

      <footer className="relative z-10 border-t border-slate-800/80 bg-[#060A16]">
        <div className="max-w-7xl mx-auto px-6 py-5 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <span>CareerOS · AI-Powered Career Operating System</span>
          <span>Google Search grounded opportunities · Built with Gemini</span>
        </div>
      </footer>
    </div>
  );
}
