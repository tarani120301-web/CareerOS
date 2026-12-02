import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Code2,
  ExternalLink,
  FileText,
  Layers,
  Lightbulb,
  Loader2,
  PlayCircle,
  RotateCcw,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../../lib/api';
import { formatFriendlyError } from '../../lib/callGemini';
import { defaultRoleForBranch } from '../../lib/profileDefaults';
import type { CareerProfileGraphSnapshot, ModuleViewId, SkillNode } from '../../types/career';
import { AiBusyBanner } from '../AiBusyBanner';
import { EmptyStateCard } from '../EmptyStateCard';
import { SkillTreeMap } from './learn/SkillTreeMap';
import { StudyToolsPanel } from './learn/StudyToolsPanel';

interface LearnUpskillViewProps {
  graph: CareerProfileGraphSnapshot;
  onSaveSkillPlan: (
    gaps: Array<{
      skillName: string;
      category: string;
      priority: string;
      whyRequired: string;
      resources: Array<{ title: string; url: string; type: string }>;
    }>
  ) => Promise<void>;
  onMarkSkillVerified: (
    skill: SkillNode,
    score: number
  ) => Promise<{ updatedMilestones: string[]; newReadinessScore: number } | void>;
  onMarkSkillLearning?: (skill: SkillNode) => Promise<void>;
  onNavigate?: (view: ModuleViewId) => void;
}

interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

interface SkillExplanation {
  skillName: string;
  analogyTitle: string;
  simpleExplanation: string;
  realWorldExample: string;
  keyTakeaway: string;
}

interface FlashcardItem {
  id: string;
  front: string;
  back: string;
  hint: string;
}

interface PersistedLearnState {
  scoreHistoryBySkill: Record<string, Array<{ attempt: string; scorePct: number }>>;
  focusMinutesBySkill: Record<string, number>;
  completedPlannerDays: string[];
  streakDays: number;
  xpBonus: number;
}

const DEFAULT_LEARN_STATE: PersistedLearnState = {
  scoreHistoryBySkill: {},
  focusMinutesBySkill: {},
  completedPlannerDays: [],
  streakDays: 0,
  xpBonus: 0,
};

function getEstimatedMinutes(type: string, idx: number): string {
  if (type === 'course') return `${40 + idx * 10} min`;
  if (type === 'practice') return `${25 + idx * 5} min`;
  return `${20 + idx * 5} min`;
}

export function LearnUpskillView({
  graph,
  onSaveSkillPlan,
  onMarkSkillVerified,
  onMarkSkillLearning,
  onNavigate,
}: LearnUpskillViewProps) {
  const storageKey = `careeros_learn_state_${graph.profile.uid}`;
  const [learnState, setLearnState] = useState<PersistedLearnState>(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        return { ...DEFAULT_LEARN_STATE, ...(JSON.parse(raw) as Partial<PersistedLearnState>) };
      }
    } catch {
      // ignore storage error
    }
    return DEFAULT_LEARN_STATE;
  });

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        setLearnState({ ...DEFAULT_LEARN_STATE, ...(JSON.parse(raw) as Partial<PersistedLearnState>) });
      } else {
        setLearnState(DEFAULT_LEARN_STATE);
      }
    } catch {
      setLearnState(DEFAULT_LEARN_STATE);
    }
  }, [storageKey, graph.skills.length]);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(learnState));
    } catch {
      // ignore storage error
    }
  }, [storageKey, learnState]);

  const [loadingPlan, setLoadingPlan] = useState(false);
  const [planSummary, setPlanSummary] = useState('');
  const [selectedSkillId, setSelectedSkillId] = useState<string | null>(null);
  const skillRefs = useRef<Record<string, HTMLDivElement | null>>({});

  // Quiz state
  const [quizSkill, setQuizSkill] = useState<SkillNode | null>(null);
  const [quizLoading, setQuizLoading] = useState(false);
  const [submittingQuiz, setSubmittingQuiz] = useState(false);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [lockedCorrectIds, setLockedCorrectIds] = useState<Set<string>>(new Set());
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  // Explain simply & flashcards state per skill (loaded in one combined studyPack call)
  const [explainBySkill, setExplainBySkill] = useState<Record<string, SkillExplanation>>({});
  const [flashcardsBySkill, setFlashcardsBySkill] = useState<Record<string, FlashcardItem[]>>({});
  const [studyPackLoadingId, setStudyPackLoadingId] = useState<string | null>(null);
  const [cardIndexBySkill, setCardIndexBySkill] = useState<Record<string, number>>({});
  const [cardFlippedBySkill, setCardFlippedBySkill] = useState<Record<string, boolean>>({});
  const [cardHintBySkill, setCardHintBySkill] = useState<Record<string, boolean>>({});

  const [aiBusy, setAiBusy] = useState(false);
  const [retryAiAction, setRetryAiAction] = useState<(() => void) | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Map skill -> linked Roadmap Step number & title
  const roadmapLinkBySkillId = useMemo(() => {
    const sorted = [...graph.milestones].sort((a, b) => a.order - b.order);
    const map: Record<string, { stepNum: number; title: string }> = {};
    graph.skills.forEach((s) => {
      const idx = sorted.findIndex(
        (m) =>
          m.linkedSkills.some(
            (ls) =>
              ls.toLowerCase().includes(s.name.toLowerCase()) ||
              s.name.toLowerCase().includes(ls.toLowerCase())
          ) || m.title.toLowerCase().includes(s.name.toLowerCase())
      );
      if (idx !== -1) {
        map[s.id] = { stepNum: idx + 1, title: sorted[idx].title };
      }
    });
    return map;
  }, [graph.skills, graph.milestones]);

  async function handleAnalyzeGaps(bypassCache = false) {
    if (loadingPlan) return;
    setLoadingPlan(true);
    setError(null);
    setAiBusy(false);
    setRetryAiAction(() => () => void handleAnalyzeGaps(true));
    const resolvedRole = graph.profile.targetRole || defaultRoleForBranch(graph.profile.branch);
    try {
      const res = await api.learnPlan(
        {
          graph,
          targetRole: resolvedRole,
        },
        { bypassCache }
      );
      setAiBusy(Boolean(res._isSampleFallback));
      setPlanSummary(res.summary);
      await onSaveSkillPlan(res.gaps);
    } catch (err) {
      setError(formatFriendlyError(err, 'Failed to analyze skill gaps. Please try again.'));
    } finally {
      setLoadingPlan(false);
    }
  }

  async function handleStartQuiz(skill: SkillNode, bypassCache = false) {
    if (quizLoading || submittingQuiz) return;
    setQuizSkill(skill);
    setQuizLoading(true);
    setQuestions([]);
    setAnswers({});
    setLockedCorrectIds(new Set());
    setQuizSubmitted(false);
    setSyncNotice(null);
    setError(null);
    setAiBusy(false);
    setRetryAiAction(() => () => void handleStartQuiz(skill, true));
    try {
      const res = await api.learnQuiz(
        {
          topic: skill.name,
          targetRole: graph.profile.targetRole || defaultRoleForBranch(graph.profile.branch),
        },
        { bypassCache }
      );
      setAiBusy(Boolean(res._isSampleFallback));
      setQuestions(res.questions);
    } catch (err) {
      setError(formatFriendlyError(err, 'Could not load verification quiz. Please try again.'));
    } finally {
      setQuizLoading(false);
    }
  }

  async function handleSubmitQuiz() {
    if (!quizSkill || questions.length === 0 || submittingQuiz) return;
    setSubmittingQuiz(true);
    try {
      let score = 0;
      const nextCorrect = new Set<string>();
      questions.forEach((q) => {
        if (answers[q.id] === q.correctIndex) {
          score += 1;
          nextCorrect.add(q.id);
        }
      });
      setLockedCorrectIds(nextCorrect);
      setQuizSubmitted(true);

      const scorePct = Math.round((score / questions.length) * 100);
      setLearnState((prev) => {
        const prevHist = prev.scoreHistoryBySkill[quizSkill.id] || [];
        const nextHist = [
          ...prevHist,
          { attempt: `#${prevHist.length + 1}`, scorePct },
        ].slice(-6);
        return {
          ...prev,
          scoreHistoryBySkill: {
            ...prev.scoreHistoryBySkill,
            [quizSkill.id]: nextHist,
          },
          xpBonus: prev.xpBonus + 20,
        };
      });

      if (score >= 2) {
        const syncResult = await onMarkSkillVerified(quizSkill, score);
        if (syncResult) {
          const milestonePart =
            syncResult.updatedMilestones.length > 0
              ? ` Updated Roadmap (${syncResult.updatedMilestones.join(', ')})`
              : '';
          setSyncNotice(
            `Verified ${quizSkill.name}!${milestonePart} Readiness is now ${syncResult.newReadinessScore}%.`
          );
        }
      }
    } catch (err) {
      setError(formatFriendlyError(err, 'Could not verify quiz score. Please try again.'));
    } finally {
      setSubmittingQuiz(false);
    }
  }

  function handleRetryMissedOnly() {
    const nextAnswers: Record<string, number> = {};
    questions.forEach((q) => {
      if (lockedCorrectIds.has(q.id)) {
        nextAnswers[q.id] = q.correctIndex;
      }
    });
    setAnswers(nextAnswers);
    setQuizSubmitted(false);
  }

  async function loadStudyPack(
    skill: SkillNode,
    bypassCache = false
  ) {
    if (studyPackLoadingId) return;
    // If both explanation & flashcards are already loaded locally, no network call needed
    if (
      !bypassCache &&
      explainBySkill[skill.id] &&
      (flashcardsBySkill[skill.id]?.length || 0) > 0
    ) {
      return;
    }
    setStudyPackLoadingId(skill.id);
    setError(null);
    setAiBusy(false);
    setRetryAiAction(() => () => void loadStudyPack(skill, true));
    try {
      const res = await api.learnStudyPack(
        {
          skillName: skill.name,
          targetRole: graph.profile.targetRole || defaultRoleForBranch(graph.profile.branch),
          branch: graph.profile.branch,
        },
        { bypassCache }
      );
      setAiBusy(Boolean(res._isSampleFallback));
      setExplainBySkill((prev) => ({ ...prev, [skill.id]: res.explanation }));
      setFlashcardsBySkill((prev) => ({ ...prev, [skill.id]: res.cards }));
      setCardIndexBySkill((prev) => ({ ...prev, [skill.id]: 0 }));
      setCardFlippedBySkill((prev) => ({ ...prev, [skill.id]: false }));
      setCardHintBySkill((prev) => ({ ...prev, [skill.id]: false }));
    } catch (err) {
      setError(formatFriendlyError(err, 'Could not load study pack. Please try again.'));
    } finally {
      setStudyPackLoadingId(null);
    }
  }

  async function handleLogFocusSession(skill: SkillNode, minutes: number) {
    setLearnState((prev) => ({
      ...prev,
      focusMinutesBySkill: {
        ...prev.focusMinutesBySkill,
        [skill.id]: (prev.focusMinutesBySkill[skill.id] || 0) + minutes,
      },
      xpBonus: prev.xpBonus + 15,
      streakDays: Math.max(prev.streakDays, 1),
    }));
    if (skill.status === 'gap' && onMarkSkillLearning) {
      await onMarkSkillLearning(skill);
    }
  }

  function handleTogglePlannerDay(dayKey: string) {
    setLearnState((prev) => {
      const exists = prev.completedPlannerDays.includes(dayKey);
      const nextDays = exists
        ? prev.completedPlannerDays.filter((d) => d !== dayKey)
        : [...prev.completedPlannerDays, dayKey];
      return {
        ...prev,
        completedPlannerDays: nextDays,
        streakDays: nextDays.length,
      };
    });
  }

  function focusSkillCard(skillId: string) {
    setSelectedSkillId(skillId);
    const el = skillRefs.current[skillId];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  const scoreCount = questions.filter((q) => answers[q.id] === q.correctIndex).length;
  const totalXp =
    graph.skills.filter((s) => s.status === 'verified').length * 50 + learnState.xpBonus;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">Module 03 · What should I learn?</p>
          <h1 className="text-2xl font-bold text-slate-900">
            Skill Tree, Study Tools &amp; Verification Quizzes
          </h1>
        </div>
        <button
          type="button"
          onClick={() => void handleAnalyzeGaps()}
          disabled={loadingPlan || quizLoading || submittingQuiz}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap"
        >
          {loadingPlan ? <Loader2 className="w-4 h-4 animate-spin" /> : <BookOpen className="w-4 h-4" />}
          <span>Analyze Skill Gaps for {graph.profile.targetRole || 'Target Role'}</span>
        </button>
      </div>

      <AiBusyBanner
        visible={aiBusy}
        loading={loadingPlan || quizLoading || Boolean(studyPackLoadingId)}
        onRetry={() => retryAiAction?.()}
      />

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
        </div>
      )}

      {syncNotice && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl flex flex-wrap items-center justify-between gap-3 text-xs text-emerald-900">
          <span className="font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{syncNotice}</span>
          </span>
          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('roadmap')}
              className="inline-flex items-center gap-1 font-semibold text-emerald-800 hover:underline"
            >
              <span>View Updated Roadmap</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {planSummary && (
        <div className="bg-white border border-slate-200 rounded-2xl p-4 text-sm text-slate-700">
          <span className="font-semibold text-slate-900">Skill-Gap Summary: </span>
          {planSummary}
        </div>
      )}

      {/* Active Quiz Panel with Instant Feedback & Retry Missed Only */}
      {quizSkill && (
        <div className="bg-white border border-blue-200 rounded-2xl p-6 space-y-5 shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Verification Quiz: {quizSkill.name}
              </h2>
              <p className="text-xs text-slate-500">
                Instant feedback enabled · Score 2/3 or higher to verify and update your Roadmap &amp; Readiness.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setQuizSkill(null)}
              className="text-xs text-slate-500 hover:text-slate-900"
            >
              Close
            </button>
          </div>

          {quizLoading ? (
            <div className="space-y-3 py-4 animate-pulse" aria-busy="true">
              <div className="h-4 w-2/3 bg-slate-200 rounded" />
              <div className="grid sm:grid-cols-2 gap-2">
                <div className="h-10 bg-slate-100 rounded-lg" />
                <div className="h-10 bg-slate-100 rounded-lg" />
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {questions.map((q, idx) => {
                const pickedIdx = answers[q.id];
                const hasPicked = pickedIdx !== undefined;
                const isLockedRight = lockedCorrectIds.has(q.id);
                const showFeedback = hasPicked || quizSubmitted;
                const isQuestionCorrect = pickedIdx === q.correctIndex;

                return (
                  <div key={q.id} className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium text-slate-900">
                        {idx + 1}. {q.question}
                      </p>
                      {isLockedRight && (
                        <span className="text-[11px] font-semibold text-emerald-700 shrink-0">
                          Locked correct
                        </span>
                      )}
                    </div>
                    <div className="grid sm:grid-cols-2 gap-2">
                      {q.options.map((opt, optIdx) => {
                        const picked = pickedIdx === optIdx;
                        const isCorrect = q.correctIndex === optIdx;
                        let style =
                          'border-slate-200 bg-white text-slate-700 hover:bg-slate-50';
                        if (showFeedback) {
                          if (isCorrect) {
                            style = 'border-emerald-500 bg-emerald-50 text-emerald-900 font-medium';
                          } else if (picked) {
                            style = 'border-red-400 bg-red-50 text-red-900';
                          }
                        } else if (picked) {
                          style = 'border-blue-600 bg-blue-50 text-blue-900 font-medium';
                        }

                        return (
                          <button
                            key={optIdx}
                            type="button"
                            disabled={quizSubmitted || hasPicked}
                            onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                            className={`text-left px-3 py-2 text-xs border rounded-lg transition-colors ${style}`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                    {showFeedback && (
                      <p
                        className={`text-xs p-2.5 rounded-lg ${
                          isQuestionCorrect
                            ? 'bg-emerald-50/70 text-emerald-900'
                            : 'bg-amber-50 text-amber-950'
                        }`}
                      >
                        <span className="font-semibold">
                          {isQuestionCorrect ? 'Correct: ' : 'Why: '}
                        </span>
                        {q.explanation}
                      </p>
                    )}
                  </div>
                );
              })}

              {!quizSubmitted ? (
                <button
                  type="button"
                  onClick={() => void handleSubmitQuiz()}
                  disabled={submittingQuiz || Object.keys(answers).length < questions.length}
                  className="px-4 py-2 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-50"
                >
                  {submittingQuiz ? 'Verifying...' : 'Submit & Verify Skill'}
                </button>
              ) : (
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-sm font-medium text-slate-900">
                  <span>
                    Score:{' '}
                    <span className="font-mono tabular-nums">
                      {scoreCount}/{questions.length}
                    </span>{' '}
                    {scoreCount >= 2
                      ? '— Skill upgraded to Verified in your Career Profile Graph.'
                      : '— Review explanations above and retry missed questions.'}
                  </span>

                  {scoreCount < questions.length && (
                    <button
                      type="button"
                      onClick={handleRetryMissedOnly}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Retry Missed Questions Only</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {graph.skills.length === 0 ? (
        <EmptyStateCard
          variant="learn"
          title={`No skill nodes mapped for ${graph.profile.targetRole || defaultRoleForBranch(graph.profile.branch)} yet`}
          description={`Compare your B.Tech ${graph.profile.branch} Year ${graph.profile.year} Profile Graph against your target role to surface prioritized skill gaps, resources, and verification quizzes.`}
          actionLabel={loadingPlan ? 'Analyzing Skill Gaps...' : 'Analyze Skill Gaps'}
          onAction={() => {
            if (!loadingPlan) void handleAnalyzeGaps();
          }}
          icon={BookOpen}
        />
      ) : (
        <>
          {/* 1 & 2: Visual Skill Tree + Skill Gap Radar Chart */}
          <SkillTreeMap
            skills={graph.skills}
            milestones={graph.milestones}
            targetRole={graph.profile.targetRole || 'Target Role'}
            readinessScore={graph.profile.readinessScore}
            selectedSkillId={selectedSkillId}
            onSelectSkill={focusSkillCard}
          />

          {/* 4 & 5: Streak/XP/Badges + Weekly Study Planner + Pomodoro Timer */}
          <StudyToolsPanel
            skills={graph.skills}
            hoursPerWeek={graph.profile.hoursPerWeek}
            streakDays={learnState.streakDays}
            xpPoints={totalXp}
            focusMinutesBySkill={learnState.focusMinutesBySkill}
            completedPlannerDays={learnState.completedPlannerDays}
            onLogFocusSession={handleLogFocusSession}
            onTogglePlannerDay={handleTogglePlannerDay}
          />

          {/* Skill Cards with Learning Flow, Mastery Ring, Score History, AI Explain, Flashcards & Resource Cards */}
          <div className="space-y-4">
            {graph.skills.map((skill) => {
              const history = learnState.scoreHistoryBySkill[skill.id] || [];
              const focusMins = learnState.focusMinutesBySkill[skill.id] || 0;
              const masteryPct =
                skill.status === 'verified'
                  ? Math.max(85, Math.min(100, Math.round((skill.quizScore / 3) * 100) || 100))
                  : history.length > 0
                    ? history[history.length - 1].scorePct
                    : skill.status === 'learning' || focusMins > 0
                      ? 45
                      : 15;

              const masteryRadius = 20;
              const masteryCirc = 2 * Math.PI * masteryRadius;
              const masteryOffset = masteryCirc - (masteryPct / 100) * masteryCirc;

              const hasExplanation = Boolean(explainBySkill[skill.id]);
              const hasFlashcards = (flashcardsBySkill[skill.id]?.length || 0) > 0;
              const activeStepIndex =
                skill.status === 'verified'
                  ? 3
                  : history.length > 0
                    ? 2
                    : skill.status === 'learning' || focusMins > 0 || hasFlashcards || hasExplanation
                      ? 1
                      : 0;

              const roadmapLink = roadmapLinkBySkillId[skill.id];
              const isFocused = selectedSkillId === skill.id;
              const cards = flashcardsBySkill[skill.id] || [];
              const activeCardIdx = cardIndexBySkill[skill.id] || 0;
              const currentCard = cards[activeCardIdx];
              const isFlipped = Boolean(cardFlippedBySkill[skill.id]);
              const showHint = Boolean(cardHintBySkill[skill.id]);

              return (
                <div
                  key={skill.id}
                  ref={(el) => {
                    skillRefs.current[skill.id] = el;
                  }}
                  className={`bg-white border rounded-2xl p-5 sm:p-6 space-y-5 transition-all ${
                    isFocused ? 'border-blue-500 ring-2 ring-blue-500/20' : 'border-slate-200'
                  }`}
                >
                  {/* Top Row: Meta + Mastery Ring + Quiz CTA */}
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                    <div className="space-y-2 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="capitalize">{skill.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="capitalize">{skill.priority} priority</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            skill.status === 'verified'
                              ? 'text-emerald-700 font-semibold'
                              : skill.status === 'learning'
                                ? 'text-blue-700 font-semibold'
                                : 'text-rose-700 font-semibold'
                          }
                        >
                          {skill.status === 'verified'
                            ? 'Verified'
                            : skill.status === 'learning'
                              ? 'In Progress'
                              : 'Skill Gap'}
                        </span>
                        {focusMins > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums text-teal-700">
                              {focusMins}m studied
                            </span>
                          </>
                        )}
                        {roadmapLink && (
                          <>
                            <span aria-hidden="true">·</span>
                            <button
                              type="button"
                              onClick={() => onNavigate?.('roadmap')}
                              className="text-indigo-700 font-medium hover:underline"
                            >
                              Linked to Roadmap Step {roadmapLink.stepNum}
                            </button>
                          </>
                        )}
                      </div>

                      <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                        {skill.status === 'verified' && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        )}
                        <span>{skill.name}</span>
                      </h3>
                      <p className="text-xs text-slate-600 leading-relaxed">{skill.whyRequired}</p>

                      {/* Mini Learning Path Flow: Learn -> Practice -> Quiz -> Verified */}
                      <div
                        className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px]"
                        aria-label="Learning path stage"
                      >
                        {['Learn', 'Practice', 'Quiz', 'Verified'].map((stage, sIdx) => {
                          const completed = sIdx < activeStepIndex || skill.status === 'verified';
                          const current = sIdx === activeStepIndex && skill.status !== 'verified';
                          return (
                            <div key={stage} className="inline-flex items-center gap-1.5">
                              <span
                                className={`px-2 py-0.5 rounded-md font-medium border ${
                                  completed
                                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                    : current
                                      ? 'bg-blue-50 border-blue-300 text-blue-800 font-semibold'
                                      : 'bg-slate-50 border-slate-200 text-slate-400'
                                }`}
                              >
                                {stage}
                              </span>
                              {sIdx < 3 && <span className="text-slate-300">→</span>}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Right Side: Mastery Ring + Score History + Action Buttons */}
                    <div className="flex flex-wrap md:flex-col items-center md:items-end gap-3 shrink-0">
                      <div className="flex items-center gap-3">
                        {/* Mastery Ring */}
                        <div className="relative w-12 h-12 flex items-center justify-center">
                          <svg className="w-12 h-12 -rotate-90" viewBox="0 0 48 48">
                            <circle
                              cx="24"
                              cy="24"
                              r={masteryRadius}
                              fill="none"
                              stroke="#E2E8F0"
                              strokeWidth="4.5"
                            />
                            <circle
                              cx="24"
                              cy="24"
                              r={masteryRadius}
                              fill="none"
                              stroke={skill.status === 'verified' ? '#10B981' : '#2563EB'}
                              strokeWidth="4.5"
                              strokeLinecap="round"
                              strokeDasharray={masteryCirc}
                              strokeDashoffset={masteryOffset}
                            />
                          </svg>
                          <span className="absolute text-[10px] font-bold font-mono tabular-nums text-slate-800">
                            {masteryPct}%
                          </span>
                        </div>

                        {/* Mini Score History Chart */}
                        {history.length > 0 && (
                          <div className="w-28 h-12 min-w-0" title="Quiz score history">
                            <ResponsiveContainer width="100%" height="100%">
                              <LineChart data={history}>
                                <XAxis dataKey="attempt" hide />
                                <YAxis domain={[0, 100]} hide />
                                <Tooltip
                                  contentStyle={{
                                    fontSize: '11px',
                                    padding: '4px 8px',
                                    borderRadius: '8px',
                                  }}
                                />
                                <Line
                                  type="monotone"
                                  dataKey="scorePct"
                                  name="Score %"
                                  stroke="#2563EB"
                                  strokeWidth={2}
                                  dot={{ r: 2.5 }}
                                />
                              </LineChart>
                            </ResponsiveContainer>
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void loadStudyPack(skill)}
                          disabled={Boolean(studyPackLoadingId) || loadingPlan}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-slate-100 text-slate-800 rounded-lg hover:bg-slate-200 disabled:opacity-60 whitespace-nowrap"
                        >
                          {studyPackLoadingId === skill.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Lightbulb className="w-3.5 h-3.5 text-amber-600" />
                          )}
                          <span>Explain simply</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => void loadStudyPack(skill)}
                          disabled={Boolean(studyPackLoadingId) || loadingPlan}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-slate-100 text-slate-800 rounded-lg hover:bg-slate-200 disabled:opacity-60 whitespace-nowrap"
                        >
                          {studyPackLoadingId === skill.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Layers className="w-3.5 h-3.5 text-indigo-600" />
                          )}
                          <span>Flashcards</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => void handleStartQuiz(skill)}
                          disabled={quizLoading || submittingQuiz}
                          className="px-3.5 py-2 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap"
                        >
                          {skill.status === 'verified' ? 'Retake Quiz' : 'Verify with 3-Q Quiz'}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Resource Cards with Type Icons & Estimated Time */}
                  {skill.resources.length > 0 && (
                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-1">
                      {skill.resources.map((r, rIdx) => {
                        const TypeIcon =
                          r.type === 'course'
                            ? PlayCircle
                            : r.type === 'practice'
                              ? Code2
                              : FileText;
                        return (
                          <a
                            key={rIdx}
                            href={r.url}
                            target="_blank"
                            rel="noreferrer"
                            className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 hover:border-blue-300 hover:bg-blue-50/30 transition-colors flex items-start justify-between gap-2.5"
                          >
                            <div className="flex items-start gap-2.5 min-w-0">
                              <TypeIcon className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-slate-900 truncate">
                                  {r.title}
                                </p>
                                <p className="text-[11px] text-slate-500 capitalize">
                                  {r.type === 'course' ? 'Video / Course' : r.type} ·{' '}
                                  {getEstimatedMinutes(r.type, rIdx)}
                                </p>
                              </div>
                            </div>
                            <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                          </a>
                        );
                      })}
                    </div>
                  )}

                  {/* Inline Simple Explanation Card (Gemini) */}
                  {explainBySkill[skill.id] && (
                    <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-4 space-y-2 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-bold text-amber-950 flex items-center gap-1.5">
                          <Lightbulb className="w-4 h-4 text-amber-600" />
                          <span>{explainBySkill[skill.id].analogyTitle}</span>
                        </p>
                        <button
                          type="button"
                          onClick={() =>
                            setExplainBySkill((prev) => {
                              const next = { ...prev };
                              delete next[skill.id];
                              return next;
                            })
                          }
                          className="text-amber-800 hover:text-amber-950"
                        >
                          Hide
                        </button>
                      </div>
                      <p className="text-slate-800 leading-relaxed">
                        {explainBySkill[skill.id].simpleExplanation}
                      </p>
                      <p className="text-slate-700">
                        <span className="font-semibold">Real example: </span>
                        {explainBySkill[skill.id].realWorldExample}
                      </p>
                      <p className="font-semibold text-amber-950">
                        Takeaway: {explainBySkill[skill.id].keyTakeaway}
                      </p>
                    </div>
                  )}

                  {/* Inline Interactive Flashcards Deck (Gemini) */}
                  {currentCard && (
                    <div className="bg-indigo-50/60 border border-indigo-200 rounded-xl p-4 space-y-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-indigo-950 flex items-center gap-1.5">
                          <Layers className="w-4 h-4 text-indigo-600" />
                          <span>
                            Active Recall Flashcards ({activeCardIdx + 1}/{cards.length})
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setFlashcardsBySkill((prev) => {
                              const next = { ...prev };
                              delete next[skill.id];
                              return next;
                            })
                          }
                          className="text-indigo-800 hover:text-indigo-950"
                        >
                          Close deck
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          setCardFlippedBySkill((prev) => ({
                            ...prev,
                            [skill.id]: !isFlipped,
                          }))
                        }
                        className="w-full text-left bg-white border border-indigo-200 rounded-xl p-4 min-h-[96px] flex flex-col justify-between gap-2 hover:border-indigo-400 transition-colors"
                      >
                        <span className="text-[11px] font-semibold uppercase tracking-wide text-indigo-600">
                          {isFlipped ? 'Answer (Click to flip back)' : 'Prompt (Click to reveal answer)'}
                        </span>
                        <p className="text-sm font-medium text-slate-900 leading-relaxed">
                          {isFlipped ? currentCard.back : currentCard.front}
                        </p>
                        {showHint && !isFlipped && (
                          <p className="text-xs text-slate-500">Hint: {currentCard.hint}</p>
                        )}
                      </button>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <button
                          type="button"
                          onClick={() =>
                            setCardHintBySkill((prev) => ({ ...prev, [skill.id]: !showHint }))
                          }
                          className="text-indigo-700 font-medium hover:underline"
                        >
                          {showHint ? 'Hide Hint' : 'Show Hint'}
                        </button>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={activeCardIdx === 0}
                            onClick={() => {
                              setCardIndexBySkill((prev) => ({
                                ...prev,
                                [skill.id]: Math.max(0, activeCardIdx - 1),
                              }));
                              setCardFlippedBySkill((prev) => ({ ...prev, [skill.id]: false }));
                              setCardHintBySkill((prev) => ({ ...prev, [skill.id]: false }));
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-indigo-200 rounded-lg disabled:opacity-40"
                          >
                            <ChevronLeft className="w-3.5 h-3.5" />
                            <span>Prev</span>
                          </button>
                          <button
                            type="button"
                            disabled={activeCardIdx >= cards.length - 1}
                            onClick={() => {
                              setCardIndexBySkill((prev) => ({
                                ...prev,
                                [skill.id]: Math.min(cards.length - 1, activeCardIdx + 1),
                              }));
                              setCardFlippedBySkill((prev) => ({ ...prev, [skill.id]: false }));
                              setCardHintBySkill((prev) => ({ ...prev, [skill.id]: false }));
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-indigo-200 rounded-lg disabled:opacity-40"
                          >
                            <span>Next</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
