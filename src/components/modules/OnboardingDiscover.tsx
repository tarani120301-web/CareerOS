import { Check, Compass, Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { formatFriendlyError } from '../../lib/callGemini';
import {
  starterInterestsForBranch,
  starterStrengthsForBranch,
} from '../../lib/profileDefaults';
import type { DiscoveredPath, UserProfile } from '../../types/career';
import { AiBusyBanner } from '../AiBusyBanner';
import { EmptyStateCard } from '../EmptyStateCard';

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
  const [branch, setBranch] = useState(profile.branch || 'CSE');
  const [year, setYear] = useState(profile.year || 2);
  const [hoursPerWeek, setHoursPerWeek] = useState(profile.hoursPerWeek || 8);
  const [interestsRaw, setInterestsRaw] = useState(
    profile.interests.join(', ') || starterInterestsForBranch(profile.branch || 'CSE')
  );
  const [strengthsRaw, setStrengthsRaw] = useState(
    profile.strengths.join(', ') || starterStrengthsForBranch(profile.branch || 'CSE', profile.year || 2)
  );
  const [constraintsText, setConstraintsText] = useState(
    profile.constraintsText || 'No prior internships yet; looking for a realistic starter path.'
  );
  const [targetDeadline, setTargetDeadline] = useState(profile.targetDeadline || '2027-03-01');

  const [loading, setLoading] = useState(false);
  const [locking, setLocking] = useState<string | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string>('');
  const [paths, setPaths] = useState<DiscoveredPath[]>(profile.discoveredPaths || []);

  useEffect(() => {
    const nextBranch = profile.branch || 'CSE';
    const nextYear = profile.year || 2;
    setBranch(nextBranch);
    setYear(nextYear);
    setHoursPerWeek(profile.hoursPerWeek || 8);
    setInterestsRaw(profile.interests.join(', ') || starterInterestsForBranch(nextBranch));
    setStrengthsRaw(profile.strengths.join(', ') || starterStrengthsForBranch(nextBranch, nextYear));
    setConstraintsText(
      profile.constraintsText || 'No prior internships yet; looking for a realistic starter path.'
    );
    setTargetDeadline(profile.targetDeadline || '2027-03-01');
    setPaths(profile.discoveredPaths || []);
  }, [
    profile.uid,
    profile.branch,
    profile.year,
    profile.hoursPerWeek,
    profile.interests,
    profile.strengths,
    profile.constraintsText,
    profile.targetDeadline,
    profile.discoveredPaths,
  ]);

  function applyVaguePreset() {
    setInterestsRaw('Unsure yet, maybe data or AI, want a stable tech internship');
    setStrengthsRaw('Only 1st/2nd year college coursework, no projects yet');
    setConstraintsText('Zero experience, limited to 8 hours per week around college exams');
    setHoursPerWeek(8);
  }

  async function handleAnalyze(e?: React.FormEvent, bypassCache = false) {
    e?.preventDefault();
    if (loading || locking) return;
    setLoading(true);
    setError(null);
    setAiBusy(false);
    try {
      const interests = interestsRaw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const strengths = strengthsRaw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await api.discover(
        {
          branch,
          year,
          hoursPerWeek,
          interests,
          strengths,
          constraintsText,
        },
        { bypassCache }
      );

      setAiBusy(Boolean(res._isSampleFallback));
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
      setError(formatFriendlyError(err, 'Could not run discovery analysis. Please try again.'));
    } finally {
      setLoading(false);
    }
  }

  async function handleLockPath(path: DiscoveredPath) {
    if (loading || locking) return;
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
      setError(formatFriendlyError(err, 'Failed to lock target career path. Please try again.'));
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
          disabled={loading || Boolean(locking)}
          className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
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
                placeholder={`e.g., ${starterInterestsForBranch(branch)}`}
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
                placeholder={`e.g., ${starterStrengthsForBranch(branch, year)}`}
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

        <AiBusyBanner
          visible={aiBusy}
          loading={loading}
          onRetry={() => void handleAnalyze(undefined, true)}
        />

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
            disabled={loading || Boolean(locking)}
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

      {paths.length === 0 ? (
        <EmptyStateCard
          variant="discover"
          title={`Discover your best-fit B.Tech ${branch} Year ${year} tracks`}
          description="Submit your interests, coursework strengths, and weekly hours above to get 3 ranked career paths—locking a role automatically seeds your Roadmap, Skill Gaps, and Identity."
          actionLabel={loading ? 'Analyzing Profile...' : 'Find Top 3 Paths'}
          onAction={() => {
            if (!loading && !locking) {
              void handleAnalyze();
            }
          }}
          icon={Compass}
        />
      ) : (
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
                  disabled={loading || Boolean(locking)}
                  className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap disabled:opacity-60 ${
                    isSelected
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-900 text-white hover:bg-slate-800'
                  }`}
                >
                  {locking === p.role ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Building Roadmap &amp; Skills...</span>
                    </>
                  ) : isSelected ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Active Track (Rebuild Roadmap)</span>
                    </>
                  ) : (
                    <span>Lock Role &amp; Auto-Build Plan</span>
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
