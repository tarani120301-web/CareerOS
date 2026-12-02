import { BookOpen, CheckCircle2, ExternalLink, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { api } from '../../lib/api';
import type { CareerProfileGraphSnapshot, SkillNode } from '../../types/career';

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
  onMarkSkillVerified: (skill: SkillNode, score: number) => Promise<void>;
}

interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export function LearnUpskillView({
  graph,
  onSaveSkillPlan,
  onMarkSkillVerified,
}: LearnUpskillViewProps) {
  const [loadingPlan, setLoadingPlan] = useState(false);
  const [planSummary, setPlanSummary] = useState('');
  const [quizSkill, setQuizSkill] = useState<SkillNode | null>(null);
  const [quizLoading, setQuizLoading] = useState(false);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleAnalyzeGaps() {
    setLoadingPlan(true);
    setError(null);
    try {
      const res = await api.learnPlan({
        graph,
        targetRole: graph.profile.targetRole || 'Data Analyst',
      });
      setPlanSummary(res.summary);
      await onSaveSkillPlan(res.gaps);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to analyze skill gaps.');
    } finally {
      setLoadingPlan(false);
    }
  }

  async function handleStartQuiz(skill: SkillNode) {
    setQuizSkill(skill);
    setQuizLoading(true);
    setQuestions([]);
    setAnswers({});
    setQuizSubmitted(false);
    setError(null);
    try {
      const res = await api.learnQuiz({
        topic: skill.name,
        targetRole: graph.profile.targetRole || 'Software Engineer',
      });
      setQuestions(res.questions);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load verification quiz.');
    } finally {
      setQuizLoading(false);
    }
  }

  async function handleSubmitQuiz() {
    if (!quizSkill || questions.length === 0) return;
    let score = 0;
    questions.forEach((q) => {
      if (answers[q.id] === q.correctIndex) score += 1;
    });
    setQuizSubmitted(true);
    if (score >= 2) {
      await onMarkSkillVerified(quizSkill, score);
    }
  }

  const scoreCount = questions.filter((q) => answers[q.id] === q.correctIndex).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">Module 03 · What should I learn?</p>
          <h1 className="text-2xl font-bold text-slate-900">Skill-Gap Plan & Verification Quizzes</h1>
        </div>
        <button
          onClick={handleAnalyzeGaps}
          disabled={loadingPlan}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap"
        >
          {loadingPlan ? <Loader2 className="w-4 h-4 animate-spin" /> : <BookOpen className="w-4 h-4" />}
          <span>Analyze Skill Gaps for {graph.profile.targetRole || 'Target Role'}</span>
        </button>
      </div>

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
        </div>
      )}

      {planSummary && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 text-sm text-slate-700">
          <span className="font-semibold text-slate-900">Skill-Gap Summary: </span>
          {planSummary}
        </div>
      )}

      {quizSkill && (
        <div className="bg-white border border-blue-200 rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Verification Quiz: {quizSkill.name}
              </h2>
              <p className="text-xs text-slate-500">Score 2/3 or higher to verify this skill in your Profile Graph.</p>
            </div>
            <button
              onClick={() => setQuizSkill(null)}
              className="text-xs text-slate-500 hover:text-slate-900"
            >
              Close
            </button>
          </div>

          {quizLoading ? (
            <div className="flex items-center gap-2 text-sm text-slate-500 py-4">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Generating practical scenario questions...</span>
            </div>
          ) : (
            <div className="space-y-5">
              {questions.map((q, idx) => (
                <div key={q.id} className="space-y-2">
                  <p className="text-sm font-medium text-slate-900">
                    {idx + 1}. {q.question}
                  </p>
                  <div className="grid sm:grid-cols-2 gap-2">
                    {q.options.map((opt, optIdx) => {
                      const picked = answers[q.id] === optIdx;
                      const isCorrect = q.correctIndex === optIdx;
                      let style = 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50';
                      if (quizSubmitted) {
                        if (isCorrect) style = 'border-emerald-500 bg-emerald-50 text-emerald-900';
                        else if (picked) style = 'border-red-400 bg-red-50 text-red-900';
                      } else if (picked) {
                        style = 'border-blue-600 bg-blue-50 text-blue-900 font-medium';
                      }
                      return (
                        <button
                          key={optIdx}
                          disabled={quizSubmitted}
                          onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                          className={`text-left px-3 py-2 text-xs border rounded-lg transition-colors ${style}`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {quizSubmitted && (
                    <p className="text-xs text-slate-600 bg-slate-50 p-2.5 rounded-lg">
                      {q.explanation}
                    </p>
                  )}
                </div>
              ))}

              {!quizSubmitted ? (
                <button
                  onClick={handleSubmitQuiz}
                  disabled={Object.keys(answers).length < questions.length}
                  className="px-4 py-2 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-50"
                >
                  Submit & Verify Skill
                </button>
              ) : (
                <div className="p-3 rounded-lg bg-slate-50 text-sm font-medium text-slate-900">
                  Score: <span className="font-mono tabular-nums">{scoreCount}/{questions.length}</span>{' '}
                  {scoreCount >= 2
                    ? '— Skill upgraded to Verified in your Career Profile Graph.'
                    : '— Review the resources below and retry to verify.'}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {graph.skills.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-2">
          <p className="text-sm font-medium text-slate-900">No skill nodes tracked yet.</p>
          <p className="text-xs text-slate-500">
            Click &quot;Analyze Skill Gaps&quot; above to diff your Profile Graph against your target role.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
          {graph.skills.map((skill) => (
            <div
              key={skill.id}
              className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="space-y-1.5 flex-1">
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
                          ? 'text-amber-700 font-semibold'
                          : 'text-red-700 font-semibold'
                    }
                  >
                    {skill.status === 'verified'
                      ? 'Verified'
                      : skill.status === 'learning'
                        ? 'In Progress'
                        : 'Skill Gap'}
                  </span>
                </div>
                <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                  {skill.status === 'verified' && (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  )}
                  <span>{skill.name}</span>
                </h3>
                <p className="text-xs text-slate-600">{skill.whyRequired}</p>

                {skill.resources.length > 0 && (
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    {skill.resources.map((r, i) => (
                      <a
                        key={i}
                        href={r.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline"
                      >
                        <span>{r.title}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    ))}
                  </div>
                )}
              </div>

              <button
                onClick={() => handleStartQuiz(skill)}
                className="px-3.5 py-2 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                {skill.status === 'verified' ? 'Retake Quiz' : 'Verify with 3-Q Quiz'}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
