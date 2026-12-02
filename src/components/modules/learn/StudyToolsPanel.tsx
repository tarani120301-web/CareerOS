import {
  Award,
  CalendarDays,
  CheckCircle2,
  Flame,
  Pause,
  Play,
  RotateCcw,
  Timer,
  Zap,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { SkillNode } from '../../../types/career';

interface StudyToolsPanelProps {
  skills: SkillNode[];
  hoursPerWeek: number;
  streakDays: number;
  xpPoints: number;
  focusMinutesBySkill: Record<string, number>;
  completedPlannerDays: string[];
  onLogFocusSession: (skill: SkillNode, minutes: number) => Promise<void>;
  onTogglePlannerDay: (dayKey: string) => void;
}

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function StudyToolsPanel({
  skills,
  hoursPerWeek,
  streakDays,
  xpPoints,
  focusMinutesBySkill,
  completedPlannerDays,
  onLogFocusSession,
  onTogglePlannerDay,
}: StudyToolsPanelProps) {
  const [selectedSkillId, setSelectedSkillId] = useState<string>(skills[0]?.id || '');
  const [presetMinutes, setPresetMinutes] = useState<number>(25);
  const [secondsLeft, setSecondsLeft] = useState<number>(25 * 60);
  const [running, setRunning] = useState(false);
  const [sessionLoggedMsg, setSessionLoggedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!skills.some((s) => s.id === selectedSkillId) && skills[0]) {
      setSelectedSkillId(skills[0].id);
    }
  }, [skills, selectedSkillId]);

  const activeSkill = skills.find((s) => s.id === selectedSkillId) || skills[0] || null;

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          if (activeSkill) {
            void onLogFocusSession(activeSkill, presetMinutes);
            setSessionLoggedMsg(
              `Completed ${presetMinutes}m focus on ${activeSkill.name} (+15 XP)!`
            );
          }
          return presetMinutes * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, activeSkill, presetMinutes, onLogFocusSession]);

  function selectPreset(mins: number) {
    setRunning(false);
    setPresetMinutes(mins);
    setSecondsLeft(mins * 60);
    setSessionLoggedMsg(null);
  }

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');

  // Weekly study schedule calibrated to hoursPerWeek
  const weeklyPlan = useMemo(() => {
    const focusSkills = skills.filter((s) => s.status !== 'verified');
    const pool = focusSkills.length > 0 ? focusSkills : skills;
    const totalHours = Math.max(4, hoursPerWeek || 8);
    // Distribute across 5 active study days + 1 weekend review + 1 rest/light review
    const weights = [0.18, 0.16, 0.16, 0.16, 0.14, 0.12, 0.08];
    return DAYS.map((day, idx) => {
      const hrs = Number((totalHours * weights[idx]).toFixed(1));
      const skill = pool.length > 0 ? pool[idx % pool.length] : null;
      return {
        day,
        hours: hrs,
        topic: skill ? skill.name : 'Foundations Review',
        mode: idx === 6 ? 'Light Quiz / Flashcards' : idx === 5 ? 'Hands-on Practice' : 'Focused Study',
      };
    });
  }, [skills, hoursPerWeek]);

  const totalFocusMinutes = Object.values(focusMinutesBySkill).reduce((a, b) => a + b, 0);
  const verifiedCount = skills.filter((s) => s.status === 'verified').length;

  const badges = [
    {
      label: 'First Skill Verified',
      unlocked: verifiedCount >= 1,
    },
    {
      label: '3-Day Streak',
      unlocked: streakDays >= 3,
    },
    {
      label: '25m Deep Focus',
      unlocked: totalFocusMinutes >= 25,
    },
    {
      label: 'Multi-Skill Builder',
      unlocked: verifiedCount >= 3,
    },
  ];

  return (
    <section className="space-y-4">
      {/* Streak, XP & Badges Strip */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-6">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-600">
              <Flame className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs text-slate-500">Study Streak</p>
              <p className="text-sm font-bold font-mono tabular-nums text-slate-900">
                {streakDays} day{streakDays === 1 ? '' : 's'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-600">
              <Zap className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs text-slate-500">Learning XP</p>
              <p className="text-sm font-bold font-mono tabular-nums text-slate-900">
                {xpPoints} XP
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-teal-50 border border-teal-200 text-teal-600">
              <Timer className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs text-slate-500">Logged Focus</p>
              <p className="text-sm font-bold font-mono tabular-nums text-slate-900">
                {totalFocusMinutes} min
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {badges.map((b) => (
            <span
              key={b.label}
              className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-lg border ${
                b.unlocked
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-slate-50 border-slate-200 text-slate-400'
              }`}
            >
              <Award className="w-3.5 h-3.5 shrink-0" />
              <span>{b.label}</span>
            </span>
          ))}
        </div>
      </div>

      {/* Study Tools Grid: Weekly Study Planner + Pomodoro Timer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Weekly Study Planner */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <CalendarDays className="w-4 h-4 text-blue-600" />
                <span>Weekly Study Planner ({hoursPerWeek}h/wk capacity)</span>
              </h2>
              <p className="text-xs text-slate-500">
                Auto-scheduled around your unverified skill gaps—tap a day to check it off
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-600">
              {completedPlannerDays.length}/7 days done
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
            {weeklyPlan.map((slot) => {
              const done = completedPlannerDays.includes(slot.day);
              return (
                <button
                  key={slot.day}
                  type="button"
                  onClick={() => onTogglePlannerDay(slot.day)}
                  className={`p-3 rounded-xl border text-left flex flex-col justify-between gap-2 transition-colors ${
                    done
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                      : 'bg-slate-50/70 border-slate-200 text-slate-800 hover:border-blue-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold">{slot.day}</span>
                    {done ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    ) : (
                      <span className="text-[11px] font-mono tabular-nums text-slate-500">
                        {slot.hours}h
                      </span>
                    )}
                  </div>
                  <div className="space-y-0.5">
                    <p className="text-[11px] font-semibold leading-tight line-clamp-2">
                      {slot.topic}
                    </p>
                    <p className="text-[10px] text-slate-500 truncate">{slot.mode}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Pomodoro Focus Timer */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Timer className="w-4 h-4 text-indigo-600" />
                <span>Pomodoro Study Timer</span>
              </h2>
              <p className="text-xs text-slate-500">Logs study minutes directly to your skill</p>
            </div>
            <div className="flex items-center gap-1">
              {[15, 25, 5].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => selectPreset(m)}
                  className={`px-2 py-1 text-[11px] font-mono rounded-md border ${
                    presetMinutes === m
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {m}m
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 bg-slate-50 border border-slate-200 rounded-xl p-4">
            <div className="text-3xl font-bold font-mono tabular-nums text-slate-900">
              {mm}:{ss}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setRunning((r) => !r)}
                disabled={!activeSkill}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
              >
                {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{running ? 'Pause' : 'Start'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setRunning(false);
                  setSecondsLeft(presetMinutes * 60);
                }}
                aria-label="Reset timer"
                className="p-2 text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded-lg"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={activeSkill?.id || ''}
              onChange={(e) => setSelectedSkillId(e.target.value)}
              aria-label="Select skill to study"
              className="flex-1 min-w-[140px] px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
            >
              {skills.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={!activeSkill}
              onClick={() => {
                if (!activeSkill) return;
                void onLogFocusSession(activeSkill, presetMinutes);
                setSessionLoggedMsg(
                  `Logged ${presetMinutes}m study session for ${activeSkill.name} (+15 XP).`
                );
              }}
              className="px-3 py-1.5 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 whitespace-nowrap"
            >
              Log +{presetMinutes}m Now
            </button>
          </div>

          {sessionLoggedMsg && (
            <p className="text-xs font-medium text-emerald-700">{sessionLoggedMsg}</p>
          )}
        </div>
      </div>
    </section>
  );
}
