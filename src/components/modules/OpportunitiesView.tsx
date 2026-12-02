import { ArrowUpDown, ExternalLink, Link2, Loader2, Search, Trophy } from 'lucide-react';
import { useMemo, useState } from 'react';
import { api } from '../../lib/api';
import { formatFriendlyError } from '../../lib/callGemini';
import { defaultRoleForBranch } from '../../lib/profileDefaults';
import type { CareerProfileGraphSnapshot, OpportunityItem } from '../../types/career';
import { AiBusyBanner } from '../AiBusyBanner';
import { EmptyStateCard } from '../EmptyStateCard';

interface OpportunitiesViewProps {
  graph: CareerProfileGraphSnapshot;
  onSaveOpportunities: (
    opps: Array<{
      title: string;
      type: string;
      deadline: string;
      url: string;
      sourceTitle: string;
      fitScore: number;
      fitReason: string;
    }>
  ) => Promise<void>;
  onUpdateStatus: (oppId: string, status: 'saved' | 'applied' | 'completed') => Promise<void>;
}

export function OpportunitiesView({
  graph,
  onSaveOpportunities,
  onUpdateStatus,
}: OpportunitiesViewProps) {
  const [focus, setFocus] = useState('');
  const [loading, setLoading] = useState(false);
  const [groundingNote, setGroundingNote] = useState('');
  const [sources, setSources] = useState<Array<{ uri: string; title: string }>>([]);
  const [typeFilter, setTypeFilter] = useState<'all' | 'hackathon' | 'oss' | 'competition'>('all');
  const [sortByFit, setSortByFit] = useState(true);
  const [aiBusy, setAiBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function searchOpportunities(bypassCache = false) {
    if (loading) return;
    setLoading(true);
    setError(null);
    setAiBusy(false);
    try {
      const res = await api.opportunities(
        { graph, focus: focus.trim() || undefined },
        { bypassCache }
      );
      setAiBusy(Boolean(res._isSampleFallback));
      setGroundingNote(res.groundingNote || '');
      setSources(res.sources || []);
      if (res.opportunities.length > 0) {
        await onSaveOpportunities(res.opportunities);
      }
    } catch (err) {
      setError(formatFriendlyError(err, 'Failed to search live opportunities. Please try again.'));
    } finally {
      setLoading(false);
    }
  }

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    await searchOpportunities();
  }

  const visibleOpportunities = useMemo(() => {
    const filtered =
      typeFilter === 'all'
        ? graph.opportunities
        : graph.opportunities.filter((o) => o.type === typeFilter);
    return sortByFit ? [...filtered].sort((a, b) => b.fitScore - a.fitScore) : filtered;
  }, [graph.opportunities, typeFilter, sortByFit]);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-slate-500">Module 05 · Where can I participate?</p>
        <h1 className="text-2xl font-bold text-slate-900">
          Live Hackathons, Open Source & Competitions
        </h1>
      </div>

      <form
        onSubmit={handleSearch}
        className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-end gap-4"
      >
        <label className="flex-1 min-w-[220px] space-y-1">
          <span className="text-xs font-medium text-slate-700">
            Optional Focus (uses Google Search grounding for real links)
          </span>
          <input
            type="text"
            value={focus}
            onChange={(e) => setFocus(e.target.value)}
            placeholder={`e.g., ${graph.profile.targetRole || defaultRoleForBranch(graph.profile.branch)} hackathons India, open source`}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
          />
        </label>
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
          <span>Search Grounded Opportunities</span>
        </button>
      </form>

      <AiBusyBanner
        visible={aiBusy}
        loading={loading}
        onRetry={() => void searchOpportunities(true)}
      />

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
        </div>
      )}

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

      {graph.opportunities.length === 0 ? (
        <EmptyStateCard
          variant="opportunities"
          title="No opportunities tracked yet"
          description={`Run a Google Search-grounded lookup to find live hackathons, open-source programs, and competitions matched to your ${graph.profile.targetRole || defaultRoleForBranch(graph.profile.branch)} track.`}
          actionLabel={loading ? 'Searching Live Events...' : 'Search Grounded Opportunities'}
          onAction={() => {
            if (!loading) void searchOpportunities();
          }}
          icon={Trophy}
        />
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto max-w-full">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'hackathon', label: 'Hackathons' },
                  { id: 'oss', label: 'Open Source' },
                  { id: 'competition', label: 'Competitions' },
                ] as const
              ).map((tabItem) => (
                <button
                  key={tabItem.id}
                  type="button"
                  onClick={() => setTypeFilter(tabItem.id)}
                  className={`px-3 py-1 text-xs font-medium rounded-md whitespace-nowrap ${
                    typeFilter === tabItem.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tabItem.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setSortByFit((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
            >
              <ArrowUpDown className="w-3.5 h-3.5 text-slate-500" />
              <span>{sortByFit ? 'Sorted by Fit Score' : 'Default Order'}</span>
            </button>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
            {visibleOpportunities.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                No {typeFilter} opportunities match this filter yet.
              </div>
            ) : (
              visibleOpportunities.map((opp: OpportunityItem) => (
                <div
                  key={opp.id}
                  className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-2 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="uppercase font-medium text-slate-700">{opp.type}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono font-semibold text-blue-700 tabular-nums">
                        Fit {opp.fitScore}%
                      </span>
                      {opp.deadline && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{opp.deadline}</span>
                        </>
                      )}
                    </div>
                    <div className="w-full max-w-xs h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          opp.fitScore >= 75
                            ? 'bg-emerald-500'
                            : opp.fitScore >= 50
                              ? 'bg-blue-600'
                              : 'bg-amber-500'
                        }`}
                        style={{ width: `${Math.min(100, Math.max(8, opp.fitScore))}%` }}
                      />
                    </div>
                    <h3 className="text-sm font-semibold text-slate-900">{opp.title}</h3>
                    <p className="text-xs text-slate-600">
                      <span className="font-medium text-slate-800">Why now: </span>
                      {opp.fitReason}
                    </p>
                    <a
                      href={opp.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline"
                    >
                      <span>Source: {opp.sourceTitle || opp.url}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>

                  <select
                    aria-label={`Status for ${opp.title}`}
                    value={opp.status}
                    onChange={(e) =>
                      onUpdateStatus(opp.id, e.target.value as 'saved' | 'applied' | 'completed')
                    }
                    className="px-3 py-1.5 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg"
                  >
                    <option value="saved">Saved</option>
                    <option value="applied">Registered / Applied</option>
                    <option value="completed">Participated</option>
                  </select>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
