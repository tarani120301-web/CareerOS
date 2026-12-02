import { ArrowRight, Compass, GitBranch, Layers, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { signInWithGoogle } from '../lib/firebase';

export function AuthLanding() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between">
      <header className="border-b border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            CareerOS
          </span>
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a href="#connected-graph" className="hover:text-slate-900 whitespace-nowrap shrink-0">
              Profile Graph
            </a>
            <a href="#modules" className="hover:text-slate-900 whitespace-nowrap shrink-0">
              Eight Modules
            </a>
            <a href="#agent" className="hover:text-slate-900 whitespace-nowrap shrink-0">
              Proactive Agent
            </a>
          </nav>
          <button
            onClick={handleSignIn}
            disabled={loading}
            className="px-4 py-2 text-xs font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
          >
            {loading ? 'Signing in...' : 'Sign in with Google'}
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-16 grid lg:grid-cols-12 gap-12 items-center">
        <div className="lg:col-span-7 space-y-6">
          <p className="text-xs font-medium text-slate-500">
            Built for B.Tech Undergraduates · Single Shared Memory · Explainable AI
          </p>
          <h1 className="text-4xl lg:text-5xl font-bold tracking-tight text-slate-900 leading-tight max-w-2xl">
            From career confusion to application-ready in one connected system.
          </h1>
          <p className="text-base text-slate-600 leading-relaxed max-w-xl">
            Stop juggling disconnected job boards, generic chatbots, and static resume templates.
            CareerOS links your skills, roadmap, projects, hackathons, and resume through a single
            living Career Profile Graph.
          </p>

          <div className="flex flex-wrap items-center gap-4 pt-2">
            <button
              onClick={handleSignIn}
              disabled={loading}
              className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors"
            >
              <span>{loading ? 'Connecting Workspace...' : 'Continue with Google'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <span className="text-xs text-slate-500">
              Every recommendation shows why · Every output is editable
            </span>
          </div>

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
              {error}
            </div>
          )}
        </div>

        <div
          id="connected-graph"
          className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5"
        >
          <div className="border-b border-slate-100 pb-4">
            <h2 className="text-sm font-semibold text-slate-900">
              One Loop: Where you are → What&apos;s next → Why
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Output from every step automatically drives the next module.
            </p>
          </div>

          <div className="space-y-4 text-sm">
            <div className="flex items-start gap-3">
              <Compass className="w-4 h-4 text-blue-600 mt-0.5 shrink-0" />
              <div>
                <p className="font-medium text-slate-900">01. Discover → Roadmap</p>
                <p className="text-xs text-slate-600">
                  Adaptive onboarding handles vague interests or zero experience and builds a
                  weekly time-boxed plan.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Layers className="w-4 h-4 text-blue-600 mt-0.5 shrink-0" />
              <div>
                <p className="font-medium text-slate-900">02. Learn & Build → Verified Proof</p>
                <p className="text-xs text-slate-600">
                  3-question skill quizzes and scoped projects upgrade skills from gap to verified.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <GitBranch className="w-4 h-4 text-blue-600 mt-0.5 shrink-0" />
              <div>
                <p className="font-medium text-slate-900">03. Identity & Jobs ← Grounded Search</p>
                <p className="text-xs text-slate-600">
                  Compiles Resume, LinkedIn, and README from verified proof and matches live
                  internships.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <ShieldCheck className="w-4 h-4 text-blue-600 mt-0.5 shrink-0" />
              <div>
                <p className="font-medium text-slate-900">04. Proactive Agent With Guardrails</p>
                <p className="text-xs text-slate-600">
                  Plans across modules using tool calling and asks confirmation before major
                  pivots.
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer id="modules" className="border-t border-slate-200 bg-white">
        <div
          id="agent"
          className="max-w-6xl mx-auto px-6 py-4 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500"
        >
          <span>CareerOS · Connected Career Operating System</span>
          <span>Google Search grounded opportunities · No fabricated listings</span>
        </div>
      </footer>
    </div>
  );
}
