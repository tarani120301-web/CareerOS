import { AlertCircle, BookOpen, CheckCircle2, ZoomIn, ZoomOut } from 'lucide-react';
import { motion } from 'motion/react';
import { useMemo, useState } from 'react';
import {
  Legend,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import type { RoadmapMilestone, SkillNode } from '../../../types/career';

interface SkillTreeMapProps {
  skills: SkillNode[];
  milestones: RoadmapMilestone[];
  targetRole: string;
  readinessScore: number;
  selectedSkillId: string | null;
  onSelectSkill: (skillId: string) => void;
}

const TIER_ORDER: Record<SkillNode['category'], number> = {
  core: 0,
  tool: 1,
  framework: 2,
  soft: 3,
};

export function SkillTreeMap({
  skills,
  milestones,
  targetRole,
  readinessScore,
  selectedSkillId,
  onSelectSkill,
}: SkillTreeMapProps) {
  const [zoom, setZoom] = useState(1);

  // Organize skills into dependency tiers (Foundations -> Tools -> Frameworks -> Capstone/Soft)
  const tiers = useMemo(() => {
    const grouped: SkillNode[][] = [[], [], [], []];
    skills.forEach((s) => {
      const tierIdx = TIER_ORDER[s.category] ?? 0;
      grouped[tierIdx].push(s);
    });
    // Compact empty middle tiers while preserving relative order
    const nonEmpty = grouped.filter((g) => g.length > 0);
    // If all landed in 1 tier (e.g. all 'core'), split cleanly into 2 columns so edges show progression
    if (nonEmpty.length === 1 && nonEmpty[0].length > 2) {
      const half = Math.ceil(nonEmpty[0].length / 2);
      return [nonEmpty[0].slice(0, half), nonEmpty[0].slice(half)];
    }
    return nonEmpty;
  }, [skills]);

  const colWidth = 200;
  const colGap = 64;
  const rowHeight = 96;
  const paddingX = 24;
  const paddingY = 24;
  const maxRows = Math.max(1, ...tiers.map((t) => t.length));
  const canvasWidth = Math.max(540, paddingX * 2 + tiers.length * colWidth + Math.max(0, tiers.length - 1) * colGap);
  const canvasHeight = Math.max(220, paddingY * 2 + maxRows * rowHeight);

  // Node positions map
  const nodePositions = useMemo(() => {
    const pos: Record<string, { x: number; y: number; skill: SkillNode; tier: number }> = {};
    tiers.forEach((tierSkills, tIdx) => {
      const x = paddingX + tIdx * (colWidth + colGap);
      const totalH = tierSkills.length * rowHeight;
      const offsetY = Math.max(paddingY, (canvasHeight - totalH) / 2);
      tierSkills.forEach((s, rIdx) => {
        pos[s.id] = {
          x,
          y: offsetY + rIdx * rowHeight + 8,
          skill: s,
          tier: tIdx,
        };
      });
    });
    return pos;
  }, [tiers, canvasHeight]);

  // Compute edges from Tier t -> Tier t+1
  const edges = useMemo(() => {
    const list: Array<{ from: string; to: string; unlocked: boolean }> = [];
    for (let t = 0; t < tiers.length - 1; t++) {
      const currentTier = tiers[t];
      const nextTier = tiers[t + 1];
      nextTier.forEach((targetSkill, nIdx) => {
        const sourceSkill = currentTier[nIdx % currentTier.length];
        if (sourceSkill) {
          list.push({
            from: sourceSkill.id,
            to: targetSkill.id,
            unlocked: sourceSkill.status === 'verified',
          });
        }
      });
    }
    return list;
  }, [tiers]);

  // Map each skill to its matching Roadmap Step label
  const linkedRoadmapMap = useMemo(() => {
    const sorted = [...milestones].sort((a, b) => a.order - b.order);
    const map: Record<string, number> = {};
    skills.forEach((s) => {
      const idx = sorted.findIndex(
        (m) =>
          m.linkedSkills.some(
            (ls) =>
              ls.toLowerCase().includes(s.name.toLowerCase()) ||
              s.name.toLowerCase().includes(ls.toLowerCase())
          ) || m.title.toLowerCase().includes(s.name.toLowerCase())
      );
      if (idx !== -1) map[s.id] = idx + 1;
    });
    return map;
  }, [skills, milestones]);

  // Radar data + dynamic readiness projection insight
  const radarData = useMemo(() => {
    return skills.slice(0, 6).map((s) => ({
      skill: s.name.length > 14 ? `${s.name.slice(0, 12)}…` : s.name,
      current: s.status === 'verified' ? 90 : s.status === 'learning' ? 55 : 22,
      required: s.priority === 'high' ? 92 : s.priority === 'medium' ? 78 : 65,
    }));
  }, [skills]);

  const unverifiedTop = skills
    .filter((s) => s.status !== 'verified')
    .sort((a, b) => (a.priority === 'high' ? -1 : b.priority === 'high' ? 1 : 0))
    .slice(0, 2);
  const projectedScore = Math.min(100, readinessScore + unverifiedTop.length * 12);
  const radarInsight =
    unverifiedTop.length > 0
      ? `Closing ${unverifiedTop.map((s) => s.name).join(' and ')} lifts your readiness from ${readinessScore}% toward ${projectedScore}%.`
      : `All tracked skills match or exceed ${targetRole} internship targets.`;

  return (
    <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
      {/* Interactive Skill Tree Map */}
      <div className="xl:col-span-7 min-w-0 bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col justify-between">
        <div className="px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Skill Tree &amp; Unlock Map</h2>
            <p className="text-xs text-slate-500">
              Click any node to focus its resources, study tools, and quiz
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.15).toFixed(2))))}
              aria-label="Zoom out skill tree"
              className="p-1.5 text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoom(1)}
              className="px-2 py-1 text-xs font-mono tabular-nums text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.2, Number((z + 0.15).toFixed(2))))}
              aria-label="Zoom in skill tree"
              className="p-1.5 text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="overflow-x-auto bg-slate-50/60 p-4">
          <div
            style={{
              width: `${canvasWidth * zoom}px`,
              height: `${canvasHeight * zoom}px`,
            }}
            className="relative"
          >
            <div
              style={{
                width: `${canvasWidth}px`,
                height: `${canvasHeight}px`,
                transform: `scale(${zoom})`,
                transformOrigin: 'top left',
              }}
              className="relative"
            >
              <svg
                width={canvasWidth}
                height={canvasHeight}
                viewBox={`0 0 ${canvasWidth} ${canvasHeight}`}
                className="absolute inset-0 pointer-events-none"
                aria-hidden="true"
              >
                <defs>
                  <marker
                    id="skill-arrow-on"
                    viewBox="0 0 10 10"
                    refX="8"
                    refY="5"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1 L 10 5 L 0 9 z" fill="#10B981" />
                  </marker>
                  <marker
                    id="skill-arrow-off"
                    viewBox="0 0 10 10"
                    refX="8"
                    refY="5"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1 L 10 5 L 0 9 z" fill="#94A3B8" />
                  </marker>
                </defs>

                {edges.map((edge, idx) => {
                  const fromPos = nodePositions[edge.from];
                  const toPos = nodePositions[edge.to];
                  if (!fromPos || !toPos) return null;
                  const x1 = fromPos.x + colWidth;
                  const y1 = fromPos.y + 36;
                  const x2 = toPos.x - 4;
                  const y2 = toPos.y + 36;
                  const c1x = x1 + (x2 - x1) * 0.5;
                  return (
                    <path
                      key={idx}
                      d={`M ${x1} ${y1} C ${c1x} ${y1}, ${c1x} ${y2}, ${x2} ${y2}`}
                      fill="none"
                      stroke={edge.unlocked ? '#10B981' : '#CBD5E1'}
                      strokeWidth={edge.unlocked ? 2 : 1.75}
                      strokeDasharray={edge.unlocked ? undefined : '4 4'}
                      markerEnd={edge.unlocked ? 'url(#skill-arrow-on)' : 'url(#skill-arrow-off)'}
                    />
                  );
                })}
              </svg>

              {skills.map((skill, idx) => {
                const pos = nodePositions[skill.id];
                if (!pos) return null;
                const isSelected = selectedSkillId === skill.id;
                const stepNum = linkedRoadmapMap[skill.id];
                const tone =
                  skill.status === 'verified'
                    ? 'border-emerald-300 bg-emerald-50/90 text-emerald-950'
                    : skill.status === 'learning'
                      ? 'border-blue-400 bg-blue-50/90 text-blue-950'
                      : 'border-rose-300 bg-white text-slate-900';

                return (
                  <motion.button
                    key={skill.id}
                    type="button"
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.2, delay: idx * 0.03 }}
                    onClick={() => onSelectSkill(skill.id)}
                    style={{
                      left: `${pos.x}px`,
                      top: `${pos.y}px`,
                      width: `${colWidth}px`,
                      height: '76px',
                    }}
                    className={`absolute rounded-xl border px-3 py-2.5 text-left flex flex-col justify-between transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${tone} ${
                      isSelected ? 'ring-2 ring-blue-600 ring-offset-2 shadow-md' : 'hover:shadow-sm'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold truncate">{skill.name}</span>
                      {skill.status === 'verified' ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      ) : skill.status === 'learning' ? (
                        <BookOpen className="w-4 h-4 text-blue-600 shrink-0" />
                      ) : (
                        <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
                      )}
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-600">
                      <span className="capitalize">{skill.category}</span>
                      {stepNum ? (
                        <span className="font-medium text-indigo-700">Step {stepNum}</span>
                      ) : (
                        <span className="capitalize">{skill.priority}</span>
                      )}
                    </div>
                  </motion.button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="px-5 py-2.5 border-t border-slate-100 flex flex-wrap items-center gap-4 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            <span>Verified</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5 text-blue-600" />
            <span>In Progress</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 text-rose-500" />
            <span>Skill Gap</span>
          </span>
        </div>
      </div>

      {/* Skill Gap Radar Chart */}
      <div className="xl:col-span-5 min-w-0 bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Skill Gap Radar</h2>
            <p className="text-xs text-slate-500">Current vs. {targetRole} requirements</p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-600">{readinessScore}% ready</span>
        </div>

        <div className="w-full h-60 min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <RadarChart data={radarData} outerRadius="70%">
              <PolarGrid stroke="#E2E8F0" />
              <PolarAngleAxis dataKey="skill" tick={{ fontSize: 10, fill: '#475569' }} />
              <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
              <Radar
                name="Current Level"
                dataKey="current"
                stroke="#0D9488"
                fill="#0D9488"
                fillOpacity={0.28}
              />
              <Radar
                name="Required for Role"
                dataKey="required"
                stroke="#4F46E5"
                fill="#4F46E5"
                fillOpacity={0.12}
              />
              <Legend wrapperStyle={{ fontSize: '11px' }} />
              <Tooltip
                contentStyle={{
                  fontSize: '12px',
                  borderRadius: '10px',
                  borderColor: '#E2E8F0',
                }}
              />
            </RadarChart>
          </ResponsiveContainer>
        </div>

        <p className="text-xs text-slate-600 leading-relaxed border-t border-slate-100 pt-3">
          <span className="font-semibold text-slate-900">Insight: </span>
          {radarInsight}
        </p>
      </div>
    </section>
  );
}
