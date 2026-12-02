import { AlertTriangle, Check, CheckCircle2, Eye, FileBadge2, Loader2, Printer, RefreshCw, ShieldCheck } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { api } from '../../lib/api';
import { formatFriendlyError } from '../../lib/callGemini';
import { computeReadinessScore } from '../../lib/firestoreGraph';
import { defaultRoleForBranch, placeholderHeadline } from '../../lib/profileDefaults';
import type { CareerProfileGraphSnapshot } from '../../types/career';
import { AiBusyBanner } from '../AiBusyBanner';
import { EmptyStateCard } from '../EmptyStateCard';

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
  const [savingManual, setSavingManual] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setHeadline(profile.identityHeadline);
    setAbout(profile.identityAbout);
    setResumeSummary(profile.identityResumeSummary);
    setGithubReadme(profile.identityGithubReadme);
    setWhyScore(profile.identityWhyScore);
    setTopFixes(profile.identityTopFixes);
    setScore(profile.readinessScore);
  }, [
    profile.identityHeadline,
    profile.identityAbout,
    profile.identityResumeSummary,
    profile.identityGithubReadme,
    profile.identityWhyScore,
    profile.identityTopFixes,
    profile.readinessScore,
  ]);

  const atsReport = useMemo(() => {
    const verifiedSkills = skills.filter((s) => s.status === 'verified');
    const allBullets = projects.flatMap((p) =>
      p.writeUpBullets.length > 0 ? p.writeUpBullets : p.problemStatement ? [p.problemStatement] : []
    );
    const hasMetricsOrActionVerbs = allBullets.some((b) =>
      /\d+%|\[\s*x\s*%?\]|built|designed|implemented|optimized|reduced|automated|analyzed|queried/i.test(
        b
      )
    );
    const hasTargetKeywords =
      Boolean(profile.targetRole) &&
      (`${resumeSummary} ${headline}`.toLowerCase().includes((profile.targetRole || '').toLowerCase()) ||
        verifiedSkills.some((s) => resumeSummary.toLowerCase().includes(s.name.toLowerCase())));

    const checks = [
      {
        id: 'header',
        label: 'Contact, Branch & Target Role Header',
        points: profile.email && profile.targetRole ? 20 : profile.targetRole ? 12 : 5,
        maxPoints: 20,
        passed: Boolean(profile.email && profile.targetRole),
        tip: profile.targetRole
          ? 'Target role and academic branch are structured cleanly for ATS parsers.'
          : 'Lock a Target Role in 01. Discover so recruiters see immediate role alignment.',
      },
      {
        id: 'summary',
        label: 'Keyword-Aligned ATS Summary',
        points: resumeSummary.trim().length >= 50 ? (hasTargetKeywords ? 20 : 14) : 0,
        maxPoints: 20,
        passed: resumeSummary.trim().length >= 50 && hasTargetKeywords,
        tip:
          resumeSummary.trim().length >= 50
            ? hasTargetKeywords
              ? 'Summary includes your target role and verified stack keywords.'
              : 'Mention your target role and 1-2 core verified skills inside ATS Resume Summary.'
            : 'Click "Compile from Profile Graph" or write a 2-3 sentence ATS summary in the Editor.',
      },
      {
        id: 'skills',
        label: 'Verified Technical Skills Section',
        points: Math.min(25, verifiedSkills.length * 8 + skills.length * 2),
        maxPoints: 25,
        passed: verifiedSkills.length >= 2,
        tip:
          verifiedSkills.length >= 2
            ? `${verifiedSkills.length} verified skills and ${skills.length} total skill nodes ready for ATS matching.`
            : 'Verify at least 2 core skills via quizzes in 03. Learn & Upskill.',
      },
      {
        id: 'projects',
        label: 'Project Impact Bullets & Metrics',
        points:
          projects.length === 0
            ? 0
            : Math.min(25, (allBullets.length >= 2 ? 15 : 8) + (hasMetricsOrActionVerbs ? 10 : 0)),
        maxPoints: 25,
        passed: projects.length > 0 && allBullets.length >= 2 && hasMetricsOrActionVerbs,
        tip:
          projects.length === 0
            ? 'Ship a scoped project in 04. Build & Showcase to generate resume bullets.'
            : hasMetricsOrActionVerbs
              ? 'Action-oriented bullets with measurable outcome markers detected.'
              : 'Generate a Portfolio Write-Up in 04. Build & Showcase to add strong action verbs and [X%] metrics.',
      },
      {
        id: 'extras',
        label: 'Single-Column Structure & Proof Links',
        points: opportunities.length > 0 || githubReadme.trim().length > 40 ? 10 : 6,
        maxPoints: 10,
        passed: opportunities.length > 0 || githubReadme.trim().length > 40,
        tip: 'Clean single-column typography avoids ATS table/column parsing drops.',
      },
    ];

    const totalScore = Math.min(
      100,
      checks.reduce((sum, item) => sum + item.points, 0)
    );
    const tier =
      totalScore >= 80
        ? 'Strong ATS Fit'
        : totalScore >= 55
          ? 'Competitive Draft'
          : 'Needs Key Sections';

    return { totalScore, tier, checks };
  }, [
    skills,
    projects,
    opportunities.length,
    profile.email,
    profile.targetRole,
    resumeSummary,
    headline,
    githubReadme,
  ]);

  async function handleCompile(bypassCache = false) {
    if (loading || savingManual) return;
    setLoading(true);
    setError(null);
    setAiBusy(false);
    try {
      const res = await api.identity({ graph }, { bypassCache });
      setAiBusy(Boolean(res._isSampleFallback));
      const syncedScore = computeReadinessScore({
        skills,
        projects,
        profile: { ...profile, identityResumeSummary: res.resumeSummary },
      });
      setHeadline(res.headline);
      setAbout(res.about);
      setResumeSummary(res.resumeSummary);
      setGithubReadme(res.githubReadmeMd);
      setWhyScore(res.whyScore);
      setTopFixes(res.topFixes);
      setScore(syncedScore);
      await onSaveIdentity({
        identityHeadline: res.headline,
        identityAbout: res.about,
        identityResumeSummary: res.resumeSummary,
        identityGithubReadme: res.githubReadmeMd,
        identityWhyScore: res.whyScore,
        identityTopFixes: res.topFixes,
        readinessScore: syncedScore,
      });
    } catch (err) {
      setError(formatFriendlyError(err, 'Failed to compile Professional Identity. Please try again.'));
    } finally {
      setLoading(false);
    }
  }

  async function handleManualSave() {
    if (loading || savingManual) return;
    setSavingManual(true);
    setError(null);
    try {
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
    } catch (err) {
      setError(formatFriendlyError(err, 'Failed to save identity edits. Please try again.'));
    } finally {
      setSavingManual(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">Module 06 · How do I present myself?</p>
          <h1 className="text-2xl font-bold text-slate-900">Professional Identity & Portfolio</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 max-w-full">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto max-w-full">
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
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap inline-flex items-center gap-1.5 ${
                tab === 'resume' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              <span>ATS Resume Preview</span>
              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-200/80 text-slate-800 tabular-nums">
                {atsReport.totalScore}
              </span>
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
            onClick={() => void handleCompile()}
            disabled={loading || savingManual}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap"
          >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
            <span>Compile from Profile Graph</span>
          </button>
        </div>
      </div>

      <div className="no-print">
        <AiBusyBanner
          visible={aiBusy}
          loading={loading}
          onRetry={() => void handleCompile(true)}
        />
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
        <div className="space-y-4">
          {!headline && !about && !resumeSummary && (
            <EmptyStateCard
              variant="identity"
              title="No compiled identity artifacts yet"
              description={`Compile your LinkedIn headline, ATS resume summary, and GitHub README directly from your B.Tech ${profile.branch} (Year ${profile.year}) Profile Graph—zero fabricated claims.`}
              actionLabel={loading ? 'Compiling Identity...' : 'Compile from Profile Graph'}
              onAction={() => {
                if (!loading) void handleCompile();
              }}
              icon={FileBadge2}
            />
          )}

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700">LinkedIn Headline</span>
              <input
                type="text"
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                placeholder={placeholderHeadline(profile.branch, profile.year, profile.targetRole)}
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

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <span className="text-xs text-slate-500">
              All artifacts are grounded strictly in verified Profile Graph nodes and editable anytime.
            </span>
            <button
              onClick={() => void handleManualSave()}
              disabled={loading || savingManual}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap"
            >
              {savedToast ? <Check className="w-3.5 h-3.5" /> : <FileBadge2 className="w-3.5 h-3.5" />}
              <span>{savingManual ? 'Saving...' : savedToast ? 'Saved to Graph' : 'Save Edits'}</span>
            </button>
          </div>
        </div>
        </div>
      )}

      {tab === 'resume' && (
        <div className="space-y-4">
          <div className="no-print bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <div
                  className={`w-12 h-12 rounded-xl flex items-center justify-center font-mono font-bold text-lg tabular-nums border ${
                    atsReport.totalScore >= 80
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : atsReport.totalScore >= 55
                        ? 'bg-blue-50 text-blue-700 border-blue-200'
                        : 'bg-amber-50 text-amber-700 border-amber-200'
                  }`}
                >
                  {atsReport.totalScore}
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-blue-600" />
                    <h2 className="text-sm font-bold text-slate-900">
                      ATS Compatibility Score · {atsReport.tier}
                    </h2>
                  </div>
                  <p className="text-xs text-slate-500">
                    Scored deterministically from your verified Profile Graph, project bullets, and keyword coverage.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => setTab('editor')}
                  className="px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 whitespace-nowrap"
                >
                  Edit Summary
                </button>
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 whitespace-nowrap"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print / Save as PDF</span>
                </button>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {atsReport.checks.map((chk) => (
                <div
                  key={chk.id}
                  className={`p-3 rounded-lg border text-xs space-y-1 ${
                    chk.passed
                      ? 'bg-emerald-50/50 border-emerald-200'
                      : 'bg-amber-50/50 border-amber-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 font-semibold text-slate-800">
                    <span className="inline-flex items-center gap-1">
                      {chk.passed ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      ) : (
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      )}
                      <span className="line-clamp-1">{chk.label}</span>
                    </span>
                    <span className="font-mono text-[11px] tabular-nums shrink-0">
                      {chk.points}/{chk.maxPoints}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">{chk.tip}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="print-only-area bg-white border border-slate-200 rounded-xl p-6 sm:p-8 max-w-3xl mx-auto space-y-6">
            <div className="border-b border-slate-200 pb-4">
              <h2 className="text-2xl font-bold text-slate-900">{profile.displayName}</h2>
              <p className="text-sm text-slate-600 mt-1">
                {profile.email} · B.Tech {profile.branch} (Year {profile.year}) · Target:{' '}
                {profile.targetRole || defaultRoleForBranch(profile.branch)}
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
            {projects.length === 0 ? (
              <EmptyStateCard
                variant="identity"
                title="No featured builds yet"
                description="Ship your first scoped project in 04. Build & Showcase to automatically populate your public portfolio and ATS resume bullets."
                icon={FileBadge2}
              />
            ) : (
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
            )}
          </div>
        </div>
      )}
    </div>
  );
}
