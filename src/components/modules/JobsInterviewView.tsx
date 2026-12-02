import { Briefcase, ExternalLink, Loader2, MessageSquare, Search } from 'lucide-react';
import { useState } from 'react';
import { api } from '../../lib/api';
import type { CareerProfileGraphSnapshot } from '../../types/career';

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

export function JobsInterviewView({
  graph,
  onSaveApplication,
  onRecordInterviewWeakness,
}: JobsInterviewViewProps) {
  const [tab, setTab] = useState<'search' | 'tailor' | 'interview'>('search');

  // Search state
  const [query, setQuery] = useState(
    `${graph.profile.targetRole || 'Data Analyst'} internship India 2026`
  );
  const [searching, setSearching] = useState(false);
  const [groundingNote, setGroundingNote] = useState('');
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

  // JD Tailor state
  const [company, setCompany] = useState('');
  const [roleTitle, setRoleTitle] = useState(graph.profile.targetRole || 'Data Analyst Intern');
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
  const [interviewRole, setInterviewRole] = useState(
    graph.profile.targetRole || 'Data Analyst Intern'
  );
  const [question, setQuestion] = useState('');
  const [studentAnswer, setStudentAnswer] = useState('');
  const [interviewLoading, setInterviewLoading] = useState(false);
  const [feedback, setFeedback] = useState<{
    score: number;
    strengths: string[];
    improvements: string[];
    weaknessSkillTag: string;
  } | null>(null);

  const [error, setError] = useState<string | null>(null);

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    setSearching(true);
    setError(null);
    try {
      const res = await api.jobsSearch({ graph, query });
      setListings(res.listings);
      setGroundingNote(res.groundingNote || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Job search failed.');
    } finally {
      setSearching(false);
    }
  }

  async function handleTailor(e: React.FormEvent) {
    e.preventDefault();
    if (!jdText.trim()) return;
    setTailoring(true);
    setError(null);
    try {
      const res = await api.jdTailor({
        graph,
        company: company.trim() || 'Target Company',
        role: roleTitle.trim() || 'Intern',
        jobDescription: jdText,
      });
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
      setError(err instanceof Error ? err.message : 'JD analysis failed.');
    } finally {
      setTailoring(false);
    }
  }

  async function handleStartOrSubmitInterview() {
    setInterviewLoading(true);
    setError(null);
    try {
      const res = await api.mockInterview({
        graph,
        role: interviewRole,
        question: question || undefined,
        studentAnswer: question ? studentAnswer : undefined,
      });
      if (res.hasEvaluation) {
        setFeedback({
          score: res.score,
          strengths: res.strengths,
          improvements: res.improvements,
          weaknessSkillTag: res.weaknessSkillTag,
        });
        if (res.weaknessSkillTag) {
          await onRecordInterviewWeakness(res.weaknessSkillTag);
        }
      }
      setQuestion(res.nextQuestion);
      setStudentAnswer('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Mock interview failed.');
    } finally {
      setInterviewLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">Module 07 · How do I get selected?</p>
          <h1 className="text-2xl font-bold text-slate-900">Internships, JD Tailoring & Mock Interview</h1>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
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
                      <span className="font-mono tabular-nums">Match {item.matchScore}%</span>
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

                  <button
                    onClick={() =>
                      onSaveApplication({
                        company: item.company,
                        role: item.role,
                        url: item.url,
                        sourceTitle: item.sourceTitle,
                        matchScore: item.matchScore,
                        status: 'saved',
                      })
                    }
                    className="px-3 py-2 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 whitespace-nowrap"
                  >
                    Save to Tracker
                  </button>
                </div>
              ))}
            </div>
          )}

          {graph.applications.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <h2 className="text-sm font-semibold text-slate-900">Saved Applications</h2>
              <div className="divide-y divide-slate-100 text-xs">
                {graph.applications.map((app) => (
                  <div key={app.id} className="py-2.5 flex items-center justify-between gap-4">
                    <div>
                      <p className="font-semibold text-slate-900">
                        {app.role} — {app.company}
                      </p>
                      <p className="text-slate-500">
                        Match {app.matchScore}% · Status: {app.status}
                      </p>
                    </div>
                    {app.url && (
                      <a
                        href={app.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-blue-600 hover:underline"
                      >
                        Listing →
                      </a>
                    )}
                  </div>
                ))}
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
                  placeholder="e.g., Razorpay / Swiggy"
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
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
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
              <div>
                <h3 className="text-xs font-semibold text-slate-800 mb-1">
                  Tailored Resume Bullets (Grounded in Your Projects)
                </h3>
                <ul className="list-disc pl-5 text-xs text-slate-700 space-y-1">
                  {tailorResult.tailoredBullets.map((b, i) => (
                    <li key={i}>{b}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="text-xs font-semibold text-slate-800 mb-1">Draft Cover Letter</h3>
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
              disabled={interviewLoading}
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
              <p className="text-xs font-semibold text-blue-700">Interviewer Question</p>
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
                <span className="font-semibold text-slate-900">Rubric Score</span>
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
        </div>
      )}
    </div>
  );
}
