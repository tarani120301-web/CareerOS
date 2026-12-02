import { Check, Eye, FileBadge2, Loader2, Printer, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { api } from '../../lib/api';
import type { CareerProfileGraphSnapshot } from '../../types/career';

interface IdentityViewProps {
  graph: CareerProfileGraphSnapshot;
  onSaveIdentity: (identity: {
    identityHeadline: string;
    identityAbout: string;
    identityResumeSummary: string;
    identityGithubReadme: string;
    identityWhyScore: string;
    identityTopFixes: string[];
    readinessScore: number;
  }) => Promise<void>;
}

export function IdentityView({ graph, onSaveIdentity }: IdentityViewProps) {
  const { profile, skills, projects, opportunities } = graph;
  const [headline, setHeadline] = useState(profile.identityHeadline);
  const [about, setAbout] = useState(profile.identityAbout);
  const [resumeSummary, setResumeSummary] = useState(profile.identityResumeSummary);
  const [githubReadme, setGithubReadme] = useState(profile.identityGithubReadme);
  const [whyScore, setWhyScore] = useState(profile.identityWhyScore);
  const [topFixes, setTopFixes] = useState<string[]>(profile.identityTopFixes);
  const [score, setScore] = useState(profile.readinessScore);

  const [tab, setTab] = useState<'editor' | 'resume' | 'portfolio'>('editor');
  const [loading, setLoading] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCompile() {
    setLoading(true);
    setError(null);
    try {
      const res = await api.identity({ graph });
      setHeadline(res.headline);
      setAbout(res.about);
      setResumeSummary(res.resumeSummary);
      setGithubReadme(res.githubReadmeMd);
      setWhyScore(res.whyScore);
      setTopFixes(res.topFixes);
      setScore(res.readinessScore);
      await onSaveIdentity({
        identityHeadline: res.headline,
        identityAbout: res.about,
        identityResumeSummary: res.resumeSummary,
        identityGithubReadme: res.githubReadmeMd,
        identityWhyScore: res.whyScore,
        identityTopFixes: res.topFixes,
        readinessScore: res.readinessScore,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to compile Professional Identity.');
    } finally {
      setLoading(false);
    }
  }

  async function handleManualSave() {
    setError(null);
    await onSaveIdentity({
      identityHeadline: headline,
      identityAbout: about,
      identityResumeSummary: resumeSummary,
      identityGithubReadme: githubReadme,
      identityWhyScore: whyScore,
      identityTopFixes: topFixes,
      readinessScore: score,
    });
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2000);
  }

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">Module 06 · How do I present myself?</p>
          <h1 className="text-2xl font-bold text-slate-900">Professional Identity & Portfolio</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              onClick={() => setTab('editor')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                tab === 'editor' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Artifacts Editor
            </button>
            <button
              onClick={() => setTab('resume')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                tab === 'resume' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              ATS Resume Preview
            </button>
            <button
              onClick={() => setTab('portfolio')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                tab === 'portfolio' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Public Portfolio View
            </button>
          </div>

          <button
            onClick={handleCompile}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap"
          >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
            <span>Compile from Profile Graph</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="no-print p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Readiness Score Explanation */}
      <section className="no-print bg-white border border-slate-200 rounded-xl p-5 grid md:grid-cols-12 gap-6 items-start">
        <div className="md:col-span-4 space-y-1">
          <p className="text-xs text-slate-500">Readiness Score</p>
          <p className="text-3xl font-bold font-mono tabular-nums text-slate-900">
            {score}
            <span className="text-base font-normal text-slate-400">/100</span>
          </p>
          <p className="text-xs text-slate-600 leading-relaxed">
            {whyScore ||
              'Click "Compile from Profile Graph" to synthesize your verified skills and projects into an explainable score.'}
          </p>
        </div>

        <div className="md:col-span-8 space-y-2">
          <p className="text-xs font-semibold text-slate-800">Top Fixes to Raise Your Score</p>
          {topFixes.length === 0 ? (
            <p className="text-xs text-slate-500">No fixes generated yet.</p>
          ) : (
            <ul className="space-y-1.5 text-xs text-slate-700">
              {topFixes.map((f, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="font-mono text-slate-400">0{i + 1}.</span>
                  <span>{f}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {tab === 'editor' && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700">LinkedIn Headline</span>
            <input
              type="text"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              placeholder="B.Tech ECE | Aspiring Data Analyst | SQL · Python"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700">ATS Resume Summary</span>
            <textarea
              rows={3}
              value={resumeSummary}
              onChange={(e) => setResumeSummary(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700">LinkedIn About Section</span>
            <textarea
              rows={4}
              value={about}
              onChange={(e) => setAbout(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700">GitHub Profile README.md</span>
            <textarea
              rows={6}
              value={githubReadme}
              onChange={(e) => setGithubReadme(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg"
            />
          </label>

          <div className="flex items-center justify-between pt-2">
            <span className="text-xs text-slate-500">
              All artifacts are grounded strictly in verified Profile Graph nodes and editable anytime.
            </span>
            <button
              onClick={handleManualSave}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 whitespace-nowrap"
            >
              {savedToast ? <Check className="w-3.5 h-3.5" /> : <FileBadge2 className="w-3.5 h-3.5" />}
              <span>{savedToast ? 'Saved to Graph' : 'Save Edits'}</span>
            </button>
          </div>
        </div>
      )}

      {tab === 'resume' && (
        <div className="space-y-4">
          <div className="no-print flex justify-end">
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / Save as PDF</span>
            </button>
          </div>

          <div className="print-only-area bg-white border border-slate-200 rounded-xl p-8 max-w-3xl mx-auto space-y-6">
            <div className="border-b border-slate-200 pb-4">
              <h2 className="text-2xl font-bold text-slate-900">{profile.displayName}</h2>
              <p className="text-sm text-slate-600 mt-1">
                {profile.email} · B.Tech {profile.branch} (Year {profile.year}) · Target:{' '}
                {profile.targetRole || 'Software / Data Intern'}
              </p>
            </div>

            {resumeSummary && (
              <div className="space-y-1">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Summary
                </h3>
                <p className="text-sm text-slate-800 leading-relaxed">{resumeSummary}</p>
              </div>
            )}

            <div className="space-y-1.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Skills (Profile Graph Verified & Learning)
              </h3>
              <p className="text-sm text-slate-800">
                <span className="font-semibold">Verified: </span>
                {skills
                  .filter((s) => s.status === 'verified')
                  .map((s) => s.name)
                  .join(' · ') || 'Complete quizzes in 03. Learn to verify skills'}
              </p>
              {skills.some((s) => s.status === 'learning') && (
                <p className="text-sm text-slate-600">
                  <span className="font-semibold">Currently Learning: </span>
                  {skills
                    .filter((s) => s.status === 'learning')
                    .map((s) => s.name)
                    .join(' · ')}
                </p>
              )}
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Projects
              </h3>
              {projects.length === 0 ? (
                <p className="text-sm text-slate-500">
                  Ship a project in 04. Build & Showcase to populate verified bullets here.
                </p>
              ) : (
                projects.map((p) => (
                  <div key={p.id} className="space-y-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-900">{p.title}</p>
                      <span className="text-xs text-slate-500">{p.techStack.join(' · ')}</span>
                    </div>
                    <ul className="list-disc pl-5 text-xs text-slate-700 space-y-1">
                      {(p.writeUpBullets.length > 0
                        ? p.writeUpBullets
                        : [p.problemStatement]
                      ).map((b, idx) => (
                        <li key={idx}>{b}</li>
                      ))}
                    </ul>
                  </div>
                ))
              )}
            </div>

            {opportunities.length > 0 && (
              <div className="space-y-1.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Hackathons & Programs
                </h3>
                <ul className="list-disc pl-5 text-xs text-slate-700 space-y-1">
                  {opportunities.map((o) => (
                    <li key={o.id}>
                      {o.title} ({o.status})
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'portfolio' && (
        <div className="bg-white border border-slate-200 rounded-xl p-8 max-w-4xl mx-auto space-y-8">
          <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-6">
            <div className="space-y-1">
              <p className="text-xs text-slate-500 flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5" />
                <span>Public Portfolio Preview · Auto-synced from Profile Graph</span>
              </p>
              <h2 className="text-2xl font-bold text-slate-900">{profile.displayName}</h2>
              <p className="text-sm font-medium text-blue-700">
                {headline || `B.Tech ${profile.branch} · ${profile.targetRole || 'Builder'}`}
              </p>
            </div>
          </div>

          <p className="text-sm text-slate-700 leading-relaxed">
            {about || resumeSummary || 'Compile your identity above to publish your narrative.'}
          </p>

          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-slate-900">Featured Builds</h3>
            <div className="grid md:grid-cols-2 gap-4">
              {projects.map((p) => (
                <div key={p.id} className="border border-slate-200 rounded-lg p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-semibold text-slate-900">{p.title}</h4>
                    <span className="text-xs text-slate-500 capitalize">{p.status}</span>
                  </div>
                  <p className="text-xs text-slate-600">{p.writeUpSummary || p.problemStatement}</p>
                  <p className="text-xs text-slate-500">{p.techStack.join(' · ')}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
