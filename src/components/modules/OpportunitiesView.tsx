import { ExternalLink, Loader2, Search, Trophy } from 'lucide-react';
import { useState } from 'react';
import { api } from '../../lib/api';
import type { CareerProfileGraphSnapshot, OpportunityItem } from '../../types/career';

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
  const [error, setError] = useState<string | null>(null);

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await api.opportunities({ graph, focus: focus.trim() || undefined });
      setGroundingNote(res.groundingNote || '');
      if (res.opportunities.length > 0) {
        await onSaveOpportunities(res.opportunities);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to search live opportunities.');
    } finally {
      setLoading(false);
    }
  }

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
            placeholder="e.g., AI hackathons India, GSoC, Kaggle tabular"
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

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
        </div>
      )}

      {groundingNote && (
        <p className="text-xs text-slate-500">{groundingNote}</p>
      )}

      {graph.opportunities.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-2">
          <Trophy className="w-6 h-6 text-slate-400 mx-auto" />
          <p className="text-sm font-medium text-slate-900">No opportunities tracked yet.</p>
          <p className="text-xs text-slate-500">
            Run a Google Search-grounded lookup above to match active events to your roadmap stage.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
          {graph.opportunities.map((opp: OpportunityItem) => (
            <div
              key={opp.id}
              className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="space-y-1.5 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span className="uppercase">{opp.type}</span>
                  <span aria-hidden="true">·</span>
                  <span>Fit {opp.fitScore}%</span>
                  {opp.deadline && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{opp.deadline}</span>
                    </>
                  )}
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
          ))}
        </div>
      )}
    </div>
  );
}
