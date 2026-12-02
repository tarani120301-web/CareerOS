import { Check, Compass, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { api } from '../../lib/api';
import type { DiscoveredPath, UserProfile } from '../../types/career';

interface OnboardingDiscoverProps {
  profile: UserProfile;
  onSaveDiscoverResults: (patch: {
    branch: string;
    year: number;
    hoursPerWeek: number;
    interests: string[];
    strengths: string[];
    constraintsText: string;
    discoveredPaths: DiscoveredPath[];
    chosenPath: DiscoveredPath | null;
    targetDeadline: string;
  }) => Promise<void>;
}

const BRANCH_OPTIONS = ['CSE', 'IT', 'ECE', 'EEE', 'Mechanical', 'Civil', 'AI & Data Science'];

export function OnboardingDiscover({
  profile,
  onSaveDiscoverResults,
}: OnboardingDiscoverProps) {
  const [branch, setBranch] = useState(profile.branch || 'ECE');
  const [year, setYear] = useState(profile.year || 2);
  const [hoursPerWeek, setHoursPerWeek] = useState(profile.hoursPerWeek || 8);
  const [interestsRaw, setInterestsRaw] = useState(
    profile.interests.join(', ') || 'Problem solving, data patterns'
  );
  const [strengthsRaw, setStrengthsRaw] = useState(
    profile.strengths.join(', ') || 'Basic C/Python from coursework'
  );
  const [constraintsText, setConstraintsText] = useState(
    profile.constraintsText || 'No prior internships yet; looking for a realistic starter path.'
  );
  const [targetDeadline, setTargetDeadline] = useState(profile.targetDeadline || '2027-03-01');

  const [loading, setLoading] = useState(false);
  const [locking, setLocking] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string>('');
  const [paths, setPaths] = useState<DiscoveredPath[]>(profile.discoveredPaths || []);

  function applyVaguePreset() {
    setInterestsRaw('Unsure yet, maybe data or AI, want a stable tech internship');
    setStrengthsRaw('Only 1st/2nd year college coursework, no projects yet');
    setConstraintsText('Zero experience, limited to 8 hours per week around college exams');
    setHoursPerWeek(8);
  }

  async function handleAnalyze(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const interests = interestsRaw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const strengths = strengthsRaw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await api.discover({
        branch,
        year,
        hoursPerWeek,
        interests,
        strengths,
        constraintsText,
      });

      setNote(res.interpretationNote);
      setPaths(res.topPaths);
      await onSaveDiscoverResults({
        branch,
        year,
        hoursPerWeek,
        interests,
        strengths,
        constraintsText,
        discoveredPaths: res.topPaths,
        chosenPath: null,
        targetDeadline,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not run discovery analysis.');
    } finally {
      setLoading(false);
    }
  }

  async function handleLockPath(path: DiscoveredPath) {
    setLocking(path.role);
    setError(null);
    try {
      const interests = interestsRaw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const strengths = strengthsRaw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      await onSaveDiscoverResults({
        branch,
        year,
        hoursPerWeek,
        interests,
        strengths,
        constraintsText,
        discoveredPaths: paths,
        chosenPath: path,
        targetDeadline,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to lock target career path.');
    } finally {
      setLocking(null);
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">Module 01 · Where should I start?</p>
          <h1 className="text-2xl font-bold text-slate-900">Discover Your Best-Fit Career Path</h1>
        </div>
        <button
          type="button"
          onClick={applyVaguePreset}
          className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
        >
          Test &quot;Unsure / Zero Experience&quot; Input
        </button>
      </div>

      <form
        onSubmit={handleAnalyze}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
      >
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700">B.Tech Branch</span>
            <select
              value={branch}
              onChange={(e) => setBranch(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              {BRANCH_OPTIONS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700">Academic Year</span>
            <select
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value={1}>1st Year</option>
              <option value={2}>2nd Year</option>
              <option value={3}>3rd Year</option>
              <option value={4}>4th Year</option>
            </select>
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700">Hours / Week Available</span>
            <input
              type="number"
              min={2}
              max={40}
              value={hoursPerWeek}
              onChange={(e) => setHoursPerWeek(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700">Target Internship Date</span>
            <input
              type="date"
              value={targetDeadline}
              onChange={(e) => setTargetDeadline(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </label>
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700">
              Interests (comma-separated, vague is totally fine)
            </span>
            <input
              type="text"
              value={interestsRaw}
              onChange={(e) => setInterestsRaw(e.target.value)}
              placeholder="e.g., puzzles, data, backend APIs, unsure"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700">
              Current Strengths / Coursework
            </span>
            <input
              type="text"
              value={strengthsRaw}
              onChange={(e) => setStrengthsRaw(e.target.value)}
              placeholder="e.g., Basic Python, C, Engineering Math"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </label>
        </div>

        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-slate-700">Constraints & Goals</span>
          <textarea
            rows={2}
            value={constraintsText}
            onChange={(e) => setConstraintsText(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </label>

        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <span className="text-xs text-slate-500">
            Writes directly to your Profile Graph and seeds Module 02 (Roadmap)
          </span>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Compass className="w-4 h-4" />}
            <span>{loading ? 'Analyzing Profile...' : 'Find Top 3 Paths'}</span>
          </button>
        </div>
      </form>

      {note && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 text-sm text-slate-700">
          <span className="font-semibold text-slate-900">How CareerOS interpreted your input: </span>
          {note}
        </div>
      )}

      {paths.length > 0 && (
        <div className="grid md:grid-cols-3 gap-5">
          {paths.map((p) => {
            const isSelected = profile.targetRole === p.role;
            return (
              <div
                key={p.role}
                className={`bg-white border rounded-xl p-5 flex flex-col justify-between gap-4 ${
                  isSelected ? 'border-blue-600 ring-1 ring-blue-600' : 'border-slate-200'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-base font-bold text-slate-900">{p.role}</h3>
                    <span className="text-sm font-mono font-semibold tabular-nums text-blue-700">
                      {p.matchScore}%
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 font-mono tabular-nums">
                    ~{p.timeToReadyWeeks} weeks to internship baseline
                  </p>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    <span className="font-semibold">Why it fits: </span>
                    {p.whyFit}
                  </p>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    <span className="font-semibold">Branch leverage: </span>
                    {p.branchLeverage}
                  </p>
                  <p className="text-xs text-slate-500">
                    Core stack: {p.coreSkillsPreview.join(' · ')}
                  </p>
                  <p className="text-xs text-slate-700 bg-slate-50 p-2.5 rounded-lg">
                    <span className="font-semibold">30-min starter: </span>
                    {p.firstStep}
                  </p>
                </div>

                <button
                  onClick={() => handleLockPath(p)}
                  disabled={Boolean(locking)}
                  className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                    isSelected
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-900 text-white hover:bg-slate-800'
                  }`}
                >
                  {locking === p.role ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Building Roadmap...</span>
                    </>
                  ) : isSelected ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Active Track (Rebuild Roadmap)</span>
                    </>
                  ) : (
                    <span>Lock Role & Generate Roadmap</span>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
