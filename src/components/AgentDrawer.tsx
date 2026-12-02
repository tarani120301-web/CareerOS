import { Check, ExternalLink, Loader2, Send, ShieldAlert, Sparkles, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { api } from '../lib/api';
import type {
  AgentChatMessage,
  CareerProfileGraphSnapshot,
  ProposedGraphMutation,
} from '../types/career';

interface AgentDrawerProps {
  open: boolean;
  onClose: () => void;
  graph: CareerProfileGraphSnapshot;
  queuedPrompt: string | null;
  onConsumeQueuedPrompt: () => void;
  onApplyMutation: (mutation: ProposedGraphMutation) => Promise<void>;
}

const STARTER_PROMPTS = [
  'Prepare me for a Data Analyst internship by March using my Profile Graph.',
  'Check my skill gaps and propose a 2-weekend portfolio project.',
  'I want to pivot from my current role to Backend Engineer—show what transfers.',
  'Refresh my resume summary and find 3 matching internships.',
];

export function AgentDrawer({
  open,
  onClose,
  graph,
  queuedPrompt,
  onConsumeQueuedPrompt,
  onApplyMutation,
}: AgentDrawerProps) {
  const [messages, setMessages] = useState<AgentChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'I am your CareerOS Agent. I read your full Career Profile Graph and can run Discover, Roadmap, Learn, Build, Opportunities, Identity, and Internship tools on your behalf—always explaining why and asking before major pivots.',
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [applyingId, setApplyingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open]);

  async function sendPrompt(textToSend: string) {
    const clean = textToSend.trim();
    if (!clean || sending) return;
    setError(null);
    const userMsg: AgentChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: clean,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setSending(true);

    try {
      const res = await api.agentChat({
        message: clean,
        history: nextHistory
          .filter((m) => m.id !== 'welcome')
          .map((m) => ({ role: m.role, text: m.text })),
        graph,
      });

      const mutationStatus: Record<string, 'pending' | 'applied' | 'dismissed'> = {};
      res.proposedMutations.forEach((m) => {
        mutationStatus[m.id] = 'pending';
      });

      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: res.reply,
          toolTrace: res.toolTrace,
          proposedMutations: res.proposedMutations,
          mutationStatus,
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Agent request failed.');
    } finally {
      setSending(false);
    }
  }

  useEffect(() => {
    if (open && queuedPrompt) {
      const prompt = queuedPrompt;
      onConsumeQueuedPrompt();
      void sendPrompt(prompt);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, queuedPrompt]);

  async function handleCommit(msgId: string, mutation: ProposedGraphMutation) {
    setApplyingId(mutation.id);
    setError(null);
    try {
      await onApplyMutation(mutation);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === msgId
            ? {
                ...m,
                mutationStatus: { ...m.mutationStatus, [mutation.id]: 'applied' },
              }
            : m
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update Profile Graph.');
    } finally {
      setApplyingId(null);
    }
  }

  function handleDismissMutation(msgId: string, mutId: string) {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId
          ? {
              ...m,
              mutationStatus: { ...m.mutationStatus, [mutId]: 'dismissed' },
            }
          : m
      )
    );
  }

  if (!open) return null;

  return (
    <div className="no-print fixed inset-0 z-50 flex justify-end bg-slate-900/30">
      <div className="w-full max-w-lg bg-white h-full border-l border-slate-200 flex flex-col">
        <div className="px-4 sm:px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-blue-600" />
              <span>08. CareerOS Proactive Agent</span>
            </h2>
            <p className="text-xs text-slate-500">
              Connected to {graph.profile.targetRole || 'Exploring'} · Readiness{' '}
              <span className="font-mono tabular-nums">{graph.profile.readinessScore}/100</span>
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close Agent Drawer"
            className="p-1.5 text-slate-400 hover:text-slate-900 rounded-md"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
          {messages.length <= 1 && (
            <div className="space-y-2">
              <p className="text-xs font-medium text-slate-500">Try a multi-step agent workflow</p>
              <div className="space-y-2">
                {STARTER_PROMPTS.map((p) => (
                  <button
                    key={p}
                    onClick={() => void sendPrompt(p)}
                    className="w-full text-left px-3 py-2 text-xs text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors"
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((m) => (
            <div
              key={m.id}
              className={`space-y-2.5 ${m.role === 'user' ? 'flex flex-col items-end' : ''}`}
            >
              {m.toolTrace && m.toolTrace.length > 0 && (
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-2 text-xs">
                  <p className="font-semibold text-slate-700">
                    Tools Executed ({m.toolTrace.length} {m.toolTrace.length === 1 ? 'step' : 'steps'})
                  </p>
                  {m.toolTrace.map((t, idx) => (
                    <div key={idx} className="space-y-1 text-slate-600">
                      <div>
                        <span className="font-mono text-[11px] text-slate-400 mr-1.5">
                          0{idx + 1}.
                        </span>
                        <span className="font-medium text-slate-800">{t.tool}:</span> {t.summary}
                      </div>
                      {t.sources && t.sources.length > 0 && (
                        <div className="pl-5 flex flex-wrap gap-1.5">
                          {t.sources.map((src, sIdx) => (
                            <a
                              key={sIdx}
                              href={src.uri}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-0.5 bg-white border border-slate-200 rounded text-[11px] text-blue-600 hover:underline max-w-[210px]"
                              title={src.title}
                            >
                              <span className="truncate">{src.title || 'Source'}</span>
                              <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <div
                className={`rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                  m.role === 'user'
                    ? 'bg-slate-900 text-white max-w-[85%]'
                    : 'bg-slate-50 border border-slate-200 text-slate-800'
                }`}
              >
                {m.text}
              </div>

              {m.proposedMutations && m.proposedMutations.length > 0 && (
                <div className="space-y-2">
                  {m.proposedMutations.map((mut) => {
                    const status = m.mutationStatus?.[mut.id] || 'pending';
                    return (
                      <div
                        key={mut.id}
                        className="bg-white border border-slate-200 rounded-lg p-3.5 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="space-y-0.5">
                            <p className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                              {mut.requiresConfirmation && (
                                <ShieldAlert className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                              )}
                              <span>{mut.title}</span>
                            </p>
                            <p className="text-xs text-slate-600">{mut.why}</p>
                          </div>
                        </div>

                        {status === 'applied' ? (
                          <p className="text-xs font-semibold text-emerald-700 flex items-center gap-1">
                            <Check className="w-3.5 h-3.5" />
                            <span>Committed to Profile Graph</span>
                          </p>
                        ) : status === 'dismissed' ? (
                          <p className="text-xs text-slate-400">Dismissed</p>
                        ) : (
                          <div className="flex items-center gap-2 pt-1">
                            <button
                              onClick={() => void handleCommit(m.id, mut)}
                              disabled={Boolean(applyingId)}
                              className="px-3 py-1.5 text-xs font-semibold bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-60"
                            >
                              {applyingId === mut.id
                                ? 'Applying...'
                                : mut.requiresConfirmation
                                  ? 'Confirm & Apply Change'
                                  : 'Apply to Profile Graph'}
                            </button>
                            <button
                              onClick={() => handleDismissMutation(m.id, mut.id)}
                              className="px-2.5 py-1.5 text-xs text-slate-600 hover:text-slate-900"
                            >
                              Skip
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ))}

          {sending && (
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Planning across CareerOS modules...</span>
            </div>
          )}

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
              {error}
            </div>
          )}
          <div ref={endRef} />
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendPrompt(input);
          }}
          className="p-4 border-t border-slate-200 flex items-center gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask Agent to plan, adapt, quiz, or match..."
            className="flex-1 px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="p-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
