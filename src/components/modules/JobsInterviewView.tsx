import {
  Briefcase,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Link2,
  Loader2,
  MessageSquare,
  Search,
  Sparkles,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { formatFriendlyError } from '../../lib/callGemini';
import { defaultRoleForBranch } from '../../lib/profileDefaults';
import type { CareerProfileGraphSnapshot, JobApplication } from '../../types/career';
import { AiBusyBanner } from '../AiBusyBanner';
import { EmptyStateCard } from '../EmptyStateCard';

interface JobsInterviewViewProps {
  graph: CareerProfileGraphSnapshot;
  onSaveApplication: (app: {
    company: string;
    role: string;
    url: string;
    sourceTitle: string;
    matchScore: number;
    jdGaps?: string[];
    tailoredBullets?: string[];
    coverLetter?: string;
    status?: 'saved' | 'tailored' | 'applied';
  }) => Promise<void>;
  onRecordInterviewWeakness: (skillTag: string) => Promise<void>;
}

interface InterviewTurn {
  question: string;
  answer: string;
  score: number;
  strengths: string[];
  improvements: string[];
  weaknessSkillTag: string;
}

export function JobsInterviewView({
  graph,
  onSaveApplication,
  onRecordInterviewWeakness,
}: JobsInterviewViewProps) {
  const defaultRole = graph.profile.targetRole || defaultRoleForBranch(graph.profile.branch);
  const [tab, setTab] = useState<'search' | 'tailor' | 'interview'>('search');

  // Search state
  const [query, setQuery] = useState(`${defaultRole} internship India 2026`);
  const [searching, setSearching] = useState(false);
  const [groundingNote, setGroundingNote] = useState('');
  const [sources, setSources] = useState<Array<{ uri: string; title: string }>>([]);
  const [listings, setListings] = useState<
    Array<{
      company: string;
      role: string;
      url: string;
      sourceTitle: string;
      matchScore: number;
      whyMatch: string;
    }>
  >([]);

  // Saved Applications UI state
  const [expandedAppId, setExpandedAppId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [updatingAppId, setUpdatingAppId] = useState<string | null>(null);

  // JD Tailor state
  const [company, setCompany] = useState('');
  const [roleTitle, setRoleTitle] = useState(`${defaultRole} Intern`);
  const [jdText, setJdText] = useState('');
  const [tailoring, setTailoring] = useState(false);
  const [tailorResult, setTailorResult] = useState<{
    matchScore: number;
    jdGaps: string[];
    honestAssessment: string;
    tailoredBullets: string[];
    coverLetter: string;
  } | null>(null);

  // Mock Interview state
  const [interviewRole, setInterviewRole] = useState(`${defaultRole} Intern`);
  const [question, setQuestion] = useState('');
  const [studentAnswer, setStudentAnswer] = useState('');
  const [interviewLoading, setInterviewLoading] = useState(false);
  const [feedback, setFeedback] = useState<{
    score: number;
    strengths: string[];
    improvements: string[];
    weaknessSkillTag: string;
  } | null>(null);
  const [interviewHistory, setInterviewHistory] = useState<InterviewTurn[]>([]);

  const [savingListingIdx, setSavingListingIdx] = useState<number | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [retryAiAction, setRetryAiAction] = useState<(() => void) | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const nextRole = graph.profile.targetRole || defaultRoleForBranch(graph.profile.branch);
    setQuery(`${nextRole} internship India 2026`);
    setRoleTitle(`${nextRole} Intern`);
    setInterviewRole(`${nextRole} Intern`);
  }, [graph.profile.targetRole, graph.profile.branch]);

  async function copyToClipboard(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      // Clipboard fallback ignored silently in restricted iframes
    }
  }

  async function runSearch(bypassCache = false) {
    if (searching) return;
    setSearching(true);
    setError(null);
    setAiBusy(false);
    setRetryAiAction(() => () => void runSearch(true));
    try {
      const res = await api.jobsSearch({ graph, query }, { bypassCache });
      setAiBusy(Boolean(res._isSampleFallback));
      setListings(res.listings);
      setSources(res.sources || []);
      setGroundingNote(res.groundingNote || '');
    } catch (err) {
      setError(formatFriendlyError(err, 'Job search failed. Please try again.'));
    } finally {
      setSearching(false);
    }
  }

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    await runSearch();
  }

  function handleTailorFromListing(item: { company: string; role: string }) {
    setCompany(item.company);
    setRoleTitle(item.role);
    setTab('tailor');
  }

  async function handleStatusChange(
    app: JobApplication,
    nextStatus: 'saved' | 'tailored' | 'applied'
  ) {
    setUpdatingAppId(app.id);
    setError(null);
    try {
      await onSaveApplication({
        company: app.company,
        role: app.role,
        url: app.url,
        sourceTitle: app.sourceTitle,
        matchScore: app.matchScore,
        status: nextStatus,
      });
    } catch (err) {
      setError(formatFriendlyError(err, 'Failed to update application status.'));
    } finally {
      setUpdatingAppId(null);
    }
  }

  async function handleSaveListing(
    item: {
      company: string;
      role: string;
      url: string;
      sourceTitle: string;
      matchScore: number;
    },
    idx: number
  ) {
    if (savingListingIdx !== null) return;
    setSavingListingIdx(idx);
    setError(null);
    try {
      await onSaveApplication({
        company: item.company,
        role: item.role,
        url: item.url,
        sourceTitle: item.sourceTitle,
        matchScore: item.matchScore,
        status: 'saved',
      });
    } catch (err) {
      setError(formatFriendlyError(err, 'Could not save listing to tracker.'));
    } finally {
      setSavingListingIdx(null);
    }
  }

  async function handleTailor(e?: React.FormEvent, bypassCache = false) {
    e?.preventDefault();
    if (tailoring || !jdText.trim()) return;
    setTailoring(true);
    setError(null);
    setAiBusy(false);
    setRetryAiAction(() => () => void handleTailor(undefined, true));
    try {
      const res = await api.jdTailor(
        {
          graph,
          company: company.trim() || 'Target Company',
          role: roleTitle.trim() || 'Intern',
          jobDescription: jdText,
        },
        { bypassCache }
      );
      setAiBusy(Boolean(res._isSampleFallback));
      setTailorResult(res);
      await onSaveApplication({
        company: company.trim() || 'Target Company',
        role: roleTitle.trim() || 'Intern',
        url: '',
        sourceTitle: 'JD Tailored',
        matchScore: res.matchScore,
        jdGaps: res.jdGaps,
        tailoredBullets: res.tailoredBullets,
        coverLetter: res.coverLetter,
        status: 'tailored',
      });
    } catch (err) {
      setError(formatFriendlyError(err, 'JD analysis failed. Please try again.'));
    } finally {
      setTailoring(false);
    }
  }

  async function runInterviewStep(
    prevQuestion: string,
    prevAnswer: string,
    bypassCache = false
  ) {
    if (interviewLoading || (prevQuestion && !prevAnswer)) return;
    setInterviewLoading(true);
    setError(null);
    setAiBusy(false);
    setRetryAiAction(() => () => void runInterviewStep(prevQuestion, prevAnswer, true));
    try {
      const res = await api.mockInterview(
        {
          graph,
          role: interviewRole,
          question: prevQuestion || undefined,
          studentAnswer: prevQuestion ? prevAnswer : undefined,
        },
        { bypassCache }
      );
      setAiBusy(Boolean(res._isSampleFallback));
      if (res.hasEvaluation) {
        const evalResult = {
          score: res.score,
          strengths: res.strengths,
          improvements: res.improvements,
          weaknessSkillTag: res.weaknessSkillTag,
        };
        setFeedback(evalResult);
        if (prevQuestion) {
          setInterviewHistory((prev) => [
            {
              question: prevQuestion,
              answer: prevAnswer,
              ...evalResult,
            },
            ...prev,
          ]);
        }
        if (res.weaknessSkillTag) {
          await onRecordInterviewWeakness(res.weaknessSkillTag);
        }
      }
      setQuestion(res.nextQuestion);
      setStudentAnswer('');
    } catch (err) {
      setError(formatFriendlyError(err, 'Mock interview failed. Please try again.'));
    } finally {
      setInterviewLoading(false);
    }
  }

  async function handleStartOrSubmitInterview() {
    await runInterviewStep(question, studentAnswer.trim(), false);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">Module 07 · How do I get selected?</p>
          <h1 className="text-2xl font-bold text-slate-900">
            Internships, JD Tailoring & Mock Interview
          </h1>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto max-w-full">
          <button
            onClick={() => setTab('search')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
              tab === 'search' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            Grounded Listings
          </button>
          <button
            onClick={() => setTab('tailor')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
              tab === 'tailor' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            JD Gap & Tailor
          </button>
          <button
            onClick={() => setTab('interview')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
              tab === 'interview' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            Mock Interview
          </button>
        </div>
      </div>

      <AiBusyBanner
        visible={aiBusy}
        loading={searching || tailoring || interviewLoading}
        onRetry={() => retryAiAction?.()}
      />

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
        </div>
      )}

      {tab === 'search' && (
        <div className="space-y-5">
          <form
            onSubmit={handleSearch}
            className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-end gap-4"
          >
            <label className="flex-1 min-w-[220px] space-y-1">
              <span className="text-xs font-medium text-slate-700">
                Live Internship Search Query (Google Search Grounded)
              </span>
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </label>
            <button
              type="submit"
              disabled={searching}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap"
            >
              {searching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
              <span>Find Grounded Internships</span>
            </button>
          </form>

          {groundingNote && <p className="text-xs text-slate-500">{groundingNote}</p>}

          {sources.length > 0 && (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2">
              <p className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                <Link2 className="w-3.5 h-3.5 text-blue-600" />
                <span>Verified Google Search Grounding Citations ({sources.length})</span>
              </p>
              <div className="flex flex-wrap gap-2">
                {sources.map((src, idx) => (
                  <a
                    key={idx}
                    href={src.uri}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-slate-200 rounded-md text-xs text-blue-600 hover:underline max-w-xs"
                  >
                    <span className="truncate">{src.title || src.uri}</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                ))}
              </div>
            </div>
          )}

          {listings.length === 0 && graph.applications.length === 0 && (
            <EmptyStateCard
              variant="jobs"
              title="No internships searched or saved yet"
              description={`Search Google-grounded ${defaultRole} listings tailored to your verified B.Tech ${graph.profile.branch} skills, then tailor your resume and practice mock interviews.`}
              actionLabel={searching ? 'Searching Listings...' : 'Find Grounded Internships'}
              onAction={() => {
                if (!searching) void runSearch();
              }}
              icon={Briefcase}
            />
          )}

          {listings.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
              {listings.map((item, idx) => (
                <div
                  key={idx}
                  className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span>{item.company}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums font-semibold text-blue-700">
                        Match {item.matchScore}%
                      </span>
                    </div>
                    <h3 className="text-sm font-semibold text-slate-900">{item.role}</h3>
                    <p className="text-xs text-slate-600">{item.whyMatch}</p>
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline"
                    >
                      <span>{item.sourceTitle || 'Official Listing'}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleTailorFromListing(item)}
                      className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200 rounded-lg hover:bg-blue-100 whitespace-nowrap"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Tailor JD</span>
                    </button>
                    <button
                      type="button"
                      disabled={savingListingIdx === idx}
                      onClick={() => void handleSaveListing(item, idx)}
                      className="px-3 py-2 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap"
                    >
                      {savingListingIdx === idx ? 'Saving...' : 'Save to Tracker'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {graph.applications.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-slate-900">
                  Saved Applications ({graph.applications.length})
                </h2>
                <span className="text-xs text-slate-500">
                  Update status to Applied to sync your Overview Funnel & KPIs
                </span>
              </div>
              <div className="divide-y divide-slate-100 text-xs">
                {graph.applications.map((app) => {
                  const isExpanded = expandedAppId === app.id;
                  const hasTailoredContent =
                    app.jdGaps.length > 0 || app.tailoredBullets.length > 0 || Boolean(app.coverLetter);

                  return (
                    <div key={app.id} className="py-3 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="space-y-0.5">
                          <p className="font-semibold text-slate-900">
                            {app.role} — {app.company}
                          </p>
                          <p className="text-slate-500">
                            Match <span className="font-mono tabular-nums">{app.matchScore}%</span>
                            {app.jdGaps.length > 0 && ` · ${app.jdGaps.length} JD gaps`}
                            {app.tailoredBullets.length > 0 &&
                              ` · ${app.tailoredBullets.length} tailored bullets`}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            aria-label={`Application status for ${app.role} at ${app.company}`}
                            value={app.status}
                            disabled={updatingAppId === app.id}
                            onChange={(e) =>
                              void handleStatusChange(
                                app,
                                e.target.value as 'saved' | 'tailored' | 'applied'
                              )
                            }
                            className="px-2.5 py-1.5 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg"
                          >
                            <option value="saved">Saved</option>
                            <option value="tailored">Tailored</option>
                            <option value="applied">Applied</option>
                          </select>

                          <button
                            type="button"
                            onClick={() => handleTailorFromListing({ company: app.company, role: app.role })}
                            className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap"
                          >
                            Tailor
                          </button>

                          {hasTailoredContent && (
                            <button
                              type="button"
                              onClick={() => setExpandedAppId(isExpanded ? null : app.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg whitespace-nowrap"
                            >
                              <span>{isExpanded ? 'Hide Details' : 'View Tailoring'}</span>
                              {isExpanded ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                            </button>
                          )}

                          {app.url && (
                            <a
                              href={app.url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-blue-600 hover:underline whitespace-nowrap"
                            >
                              <span>Listing</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      </div>

                      {isExpanded && hasTailoredContent && (
                        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-3">
                          {app.jdGaps.length > 0 && (
                            <div>
                              <p className="font-semibold text-slate-800 mb-1">Missing JD Gaps</p>
                              <p className="text-red-700">{app.jdGaps.join(' · ')}</p>
                            </div>
                          )}
                          {app.tailoredBullets.length > 0 && (
                            <div className="space-y-1">
                              <div className="flex items-center justify-between gap-2">
                                <p className="font-semibold text-slate-800">Tailored Resume Bullets</p>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void copyToClipboard(
                                      `bullets_${app.id}`,
                                      app.tailoredBullets.map((b) => `• ${b}`).join('\n')
                                    )
                                  }
                                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium bg-white border border-slate-200 rounded hover:bg-slate-100"
                                >
                                  {copiedKey === `bullets_${app.id}` ? (
                                    <Check className="w-3 h-3 text-emerald-600" />
                                  ) : (
                                    <Copy className="w-3 h-3" />
                                  )}
                                  <span>
                                    {copiedKey === `bullets_${app.id}` ? 'Copied' : 'Copy Bullets'}
                                  </span>
                                </button>
                              </div>
                              <ul className="list-disc pl-5 text-slate-700 space-y-1">
                                {app.tailoredBullets.map((b, i) => (
                                  <li key={i}>{b}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                          {app.coverLetter && (
                            <div className="space-y-1">
                              <div className="flex items-center justify-between gap-2">
                                <p className="font-semibold text-slate-800">Cover Letter</p>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void copyToClipboard(`cover_${app.id}`, app.coverLetter)
                                  }
                                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium bg-white border border-slate-200 rounded hover:bg-slate-100"
                                >
                                  {copiedKey === `cover_${app.id}` ? (
                                    <Check className="w-3 h-3 text-emerald-600" />
                                  ) : (
                                    <Copy className="w-3 h-3" />
                                  )}
                                  <span>
                                    {copiedKey === `cover_${app.id}` ? 'Copied' : 'Copy Cover Letter'}
                                  </span>
                                </button>
                              </div>
                              <p className="text-slate-700 whitespace-pre-wrap bg-white p-2.5 rounded border border-slate-200">
                                {app.coverLetter}
                              </p>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'tailor' && (
        <div className="space-y-5">
          <form
            onSubmit={handleTailor}
            className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
          >
            <div className="grid sm:grid-cols-2 gap-4">
              <label className="space-y-1">
                <span className="text-xs font-medium text-slate-700">Company</span>
                <input
                  type="text"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="e.g., Target Tech Company"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-medium text-slate-700">Role Title</span>
                <input
                  type="text"
                  value={roleTitle}
                  onChange={(e) => setRoleTitle(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </label>
            </div>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700">
                Paste Job Description (we only reframe verified experience—never fabricate)
              </span>
              <textarea
                rows={4}
                value={jdText}
                onChange={(e) => setJdText(e.target.value)}
                placeholder="Paste internship requirements here..."
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </label>
            <button
              type="submit"
              disabled={tailoring || !jdText.trim()}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-60"
            >
              {tailoring ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Briefcase className="w-4 h-4" />
              )}
              <span>Analyze JD Gap & Tailor Resume</span>
            </button>
          </form>

          {tailorResult && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <h2 className="text-base font-bold text-slate-900">Honest JD Analysis</h2>
                <span className="font-mono font-bold tabular-nums text-blue-700">
                  {tailorResult.matchScore}% Match
                </span>
              </div>
              <p className="text-sm text-slate-700">{tailorResult.honestAssessment}</p>
              <div>
                <h3 className="text-xs font-semibold text-slate-800 mb-1">Missing JD Gaps</h3>
                <p className="text-xs text-red-700">
                  {tailorResult.jdGaps.join(' · ') || 'No major gaps identified.'}
                </p>
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-slate-800">
                    Tailored Resume Bullets (Grounded in Your Projects)
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      void copyToClipboard(
                        'tailor_bullets',
                        tailorResult.tailoredBullets.map((b) => `• ${b}`).join('\n')
                      )
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md"
                  >
                    {copiedKey === 'tailor_bullets' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedKey === 'tailor_bullets' ? 'Copied' : 'Copy Bullets'}</span>
                  </button>
                </div>
                <ul className="list-disc pl-5 text-xs text-slate-700 space-y-1">
                  {tailorResult.tailoredBullets.map((b, i) => (
                    <li key={i}>{b}</li>
                  ))}
                </ul>
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-slate-800">Draft Cover Letter</h3>
                  <button
                    type="button"
                    onClick={() => void copyToClipboard('tailor_cover', tailorResult.coverLetter)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md"
                  >
                    {copiedKey === 'tailor_cover' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedKey === 'tailor_cover' ? 'Copied' : 'Copy Cover Letter'}</span>
                  </button>
                </div>
                <p className="text-xs text-slate-700 whitespace-pre-wrap bg-slate-50 p-3 rounded-lg">
                  {tailorResult.coverLetter}
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'interview' && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-end gap-4">
            <label className="flex-1 min-w-[200px] space-y-1">
              <span className="text-xs font-medium text-slate-700">Mock Interview Role</span>
              <input
                type="text"
                value={interviewRole}
                onChange={(e) => setInterviewRole(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </label>
            <button
              onClick={handleStartOrSubmitInterview}
              disabled={interviewLoading || (Boolean(question) && !studentAnswer.trim())}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-60"
            >
              {interviewLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <MessageSquare className="w-4 h-4" />
              )}
              <span>{question ? 'Submit Answer & Next Question' : 'Start Mock Question'}</span>
            </button>
          </div>

          {question && (
            <div className="space-y-3 border-t border-slate-100 pt-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-blue-700">
                  Interviewer Question #{interviewHistory.length + 1}
                </p>
                {!studentAnswer.trim() && (
                  <span className="text-[11px] text-slate-400">
                    Write your response below to get rubric scoring
                  </span>
                )}
              </div>
              <p className="text-sm font-medium text-slate-900">{question}</p>
              <textarea
                rows={4}
                value={studentAnswer}
                onChange={(e) => setStudentAnswer(e.target.value)}
                placeholder="Write your technical answer or project walkthrough..."
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
          )}

          {feedback && (
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-900">Latest Rubric Score</span>
                <span className="font-mono font-bold tabular-nums text-slate-900">
                  {feedback.score}/10
                </span>
              </div>
              <p className="text-emerald-800">
                <span className="font-semibold">Strengths: </span>
                {feedback.strengths.join(' · ')}
              </p>
              <p className="text-slate-700">
                <span className="font-semibold">Improvements: </span>
                {feedback.improvements.join(' · ')}
              </p>
              {feedback.weaknessSkillTag && (
                <p className="text-amber-800 font-medium">
                  Reverse Loop Triggered: Added &quot;{feedback.weaknessSkillTag}&quot; to 03.
                  Learn & Upskill as a priority practice gap.
                </p>
              )}
            </div>
          )}

          {interviewHistory.length > 1 && (
            <div className="border-t border-slate-100 pt-4 space-y-3">
              <p className="text-xs font-semibold text-slate-700">
                Session Transcript ({interviewHistory.length} answered)
              </p>
              <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                {interviewHistory.slice(1).map((turn, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-800">Q: {turn.question}</span>
                      <span className="font-mono font-semibold text-slate-700 shrink-0">
                        {turn.score}/10
                      </span>
                    </div>
                    <p className="text-slate-600 line-clamp-2">A: {turn.answer}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
