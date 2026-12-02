import {
  CheckCircle2,
  Circle,
  Clock,
  Flag,
  Lock,
  Play,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import type { RoadmapMilestone, SkillNode } from '../../../types/career';

export type NodeVisualState = 'completed' | 'current' | 'upcoming' | 'locked';

export interface ComputedMilestoneNode {
  milestone: RoadmapMilestone;
  index: number;
  state: NodeVisualState;
  prerequisiteIndices: number[];
}

export function computeMilestoneFlowStates(
  sortedMilestones: RoadmapMilestone[]
): ComputedMilestoneNode[] {
  const hasExplicitCurrent = sortedMilestones.some((m) => m.status === 'in_progress');
  let assignedFallbackCurrent = false;

  return sortedMilestones.map((m, idx) => {
    const prereqSet = new Set<number>();
    if (idx > 0) {
      prereqSet.add(idx - 1);
    }
    // Also link earlier 'learn' milestones that share linkedSkills with a later 'build'/'apply' milestone
    if (m.moduleTag === 'build' || m.moduleTag === 'apply' || m.moduleTag === 'identity') {
      const mSkills = m.linkedSkills.map((s) => s.toLowerCase());
      sortedMilestones.slice(0, idx).forEach((prev, pIdx) => {
        const sharesSkill = prev.linkedSkills.some((ps) =>
          mSkills.some((ms) => ms.includes(ps.toLowerCase()) || ps.toLowerCase().includes(ms))
        );
        if (sharesSkill) prereqSet.add(pIdx);
      });
    }

    const prerequisiteIndices = Array.from(prereqSet).sort((a, b) => a - b);
    const prereqsDone = prerequisiteIndices.every(
      (pIdx) => sortedMilestones[pIdx]?.status === 'done'
    );

    let state: NodeVisualState;
    if (m.status === 'done') {
      state = 'completed';
    } else if (m.status === 'in_progress') {
      state = 'current';
    } else if (!prereqsDone) {
      state = 'locked';
    } else if (!hasExplicitCurrent && !assignedFallbackCurrent) {
      assignedFallbackCurrent = true;
      state = 'current';
    } else {
      state = 'upcoming';
    }

    return {
      milestone: m,
      index: idx,
      state,
      prerequisiteIndices,
    };
  });
}

interface RoadmapFlowchartProps {
  nodes: ComputedMilestoneNode[];
  skills: SkillNode[];
  targetRole: string;
  branch: string;
  year: number;
  selectedId: string | null;
  onSelectMilestone: (milestoneId: string) => void;
}

export function RoadmapFlowchart({
  nodes,
  skills,
  targetRole,
  branch,
  year,
  selectedId,
  onSelectMilestone,
}: RoadmapFlowchartProps) {
  const [zoom, setZoom] = useState<number>(1);
  const [hoveredDep, setHoveredDep] = useState<string | null>(null);

  const cardWidth = 216;
  const cardHeight = 132;
  const gapX = 56;
  const startWidth = 176;
  const targetWidth = 184;
  const paddingX = 28;
  const baseTop = 76;

  // Compute X positions: [Start] -> [M0] -> [M1] -> ... -> [Target]
  const startX = paddingX;
  const milestoneXs = nodes.map(
    (_, idx) => paddingX + startWidth + gapX + idx * (cardWidth + gapX)
  );
  const targetX =
    nodes.length > 0
      ? milestoneXs[nodes.length - 1] + cardWidth + gapX
      : paddingX + startWidth + gapX;

  const canvasWidth = targetX + targetWidth + paddingX;
  const canvasHeight = 290;

  // Cross-dependency arcs (e.g., skill transfer from earlier learn step to later build/apply step)
  const crossDeps: Array<{ fromIdx: number; toIdx: number; label: string }> = [];
  nodes.forEach((node) => {
    node.prerequisiteIndices.forEach((pIdx) => {
      if (node.index - pIdx > 1) {
        const shared = node.milestone.linkedSkills.filter((ls) =>
          nodes[pIdx].milestone.linkedSkills.some(
            (ps) => ps.toLowerCase() === ls.toLowerCase()
          )
        );
        crossDeps.push({
          fromIdx: pIdx,
          toIdx: node.index,
          label: shared[0] || `Step ${pIdx + 1} → Step ${node.index + 1}`,
        });
      }
    });
  });

  const verifiedSkillSet = new Set(
    skills.filter((s) => s.status === 'verified').map((s) => s.name.toLowerCase())
  );

  return (
    <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
      <div className="px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            <span>Completed</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-blue-600" />
            <span>Current</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Circle className="w-3.5 h-3.5 text-slate-400" />
            <span>Upcoming</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-slate-400" />
            <span>Locked</span>
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.15).toFixed(2))))}
            aria-label="Zoom out flowchart"
            className="p-1.5 text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            className="px-2 py-1 text-xs font-mono tabular-nums text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.25, Number((z + 0.15).toFixed(2))))}
            aria-label="Zoom in flowchart"
            className="p-1.5 text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="overflow-x-auto bg-slate-50/70 p-4">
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
            {/* SVG Arrows Layer */}
            <svg
              width={canvasWidth}
              height={canvasHeight}
              viewBox={`0 0 ${canvasWidth} ${canvasHeight}`}
              className="absolute inset-0 pointer-events-none"
              aria-hidden="true"
            >
              <defs>
                <marker
                  id="arrow-done"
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
                  id="arrow-active"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#2563EB" />
                </marker>
                <marker
                  id="arrow-muted"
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

              {/* Start -> Milestone 0 */}
              {nodes.length > 0 && (
                <line
                  x1={startX + startWidth}
                  y1={baseTop + cardHeight / 2}
                  x2={milestoneXs[0] - 4}
                  y2={baseTop + cardHeight / 2}
                  stroke="#2563EB"
                  strokeWidth="2"
                  markerEnd="url(#arrow-active)"
                />
              )}

              {/* Sequential Milestone -> Milestone */}
              {nodes.map((node, idx) => {
                if (idx === nodes.length - 1) return null;
                const x1 = milestoneXs[idx] + cardWidth;
                const x2 = milestoneXs[idx + 1] - 4;
                const y = baseTop + cardHeight / 2;
                const isDone = node.state === 'completed';
                const isCurrent = node.state === 'current';
                return (
                  <line
                    key={node.milestone.id}
                    x1={x1}
                    y1={y}
                    x2={x2}
                    y2={y}
                    stroke={isDone ? '#10B981' : isCurrent ? '#2563EB' : '#CBD5E1'}
                    strokeWidth={isDone || isCurrent ? 2.25 : 1.75}
                    strokeDasharray={!isDone && !isCurrent ? '5 4' : undefined}
                    markerEnd={
                      isDone
                        ? 'url(#arrow-done)'
                        : isCurrent
                          ? 'url(#arrow-active)'
                          : 'url(#arrow-muted)'
                    }
                  />
                );
              })}

              {/* Last Milestone -> Target Role */}
              {nodes.length > 0 && (
                <line
                  x1={milestoneXs[nodes.length - 1] + cardWidth}
                  y1={baseTop + cardHeight / 2}
                  x2={targetX - 4}
                  y2={baseTop + cardHeight / 2}
                  stroke={
                    nodes[nodes.length - 1].state === 'completed' ? '#10B981' : '#94A3B8'
                  }
                  strokeWidth="2"
                  strokeDasharray={
                    nodes[nodes.length - 1].state === 'completed' ? undefined : '5 4'
                  }
                  markerEnd={
                    nodes[nodes.length - 1].state === 'completed'
                      ? 'url(#arrow-done)'
                      : 'url(#arrow-muted)'
                  }
                />
              )}

              {/* Curved Skill Cross-Dependency Arcs Above Track */}
              {crossDeps.map((dep, idx) => {
                const x1 = milestoneXs[dep.fromIdx] + cardWidth / 2;
                const x2 = milestoneXs[dep.toIdx] + cardWidth / 2;
                const y = baseTop;
                const arcHeight = Math.min(54, 24 + (dep.toIdx - dep.fromIdx) * 8);
                const midX = (x1 + x2) / 2;
                return (
                  <g key={`${dep.fromIdx}-${dep.toIdx}-${idx}`}>
                    <path
                      d={`M ${x1} ${y} C ${x1} ${y - arcHeight}, ${x2} ${y - arcHeight}, ${x2} ${y - 4}`}
                      fill="none"
                      stroke="#6366F1"
                      strokeWidth="1.5"
                      strokeDasharray="4 3"
                      markerEnd="url(#arrow-active)"
                      opacity={hoveredDep === dep.label ? 1 : 0.6}
                    />
                    <text
                      x={midX}
                      y={y - arcHeight + 10}
                      textAnchor="middle"
                      fontSize="10"
                      fill="#4338CA"
                      fontWeight="600"
                    >
                      {dep.label}
                    </text>
                  </g>
                );
              })}
            </svg>

            {/* Start Node: Where you are now */}
            <div
              style={{
                left: `${startX}px`,
                top: `${baseTop + 14}px`,
                width: `${startWidth}px`,
                height: `${cardHeight - 28}px`,
              }}
              className="absolute rounded-xl border border-slate-300 bg-slate-900 text-white p-3.5 flex flex-col justify-between shadow-sm"
            >
              <div className="flex items-center gap-1.5 text-[11px] text-teal-300 font-medium">
                <Play className="w-3 h-3" />
                <span>Where you are now</span>
              </div>
              <div>
                <p className="text-xs font-bold truncate">B.Tech {branch}</p>
                <p className="text-[11px] text-slate-300">
                  Year {year} · {skills.filter((s) => s.status === 'verified').length} verified skills
                </p>
              </div>
            </div>

            {/* Milestone Nodes */}
            {nodes.map((node, idx) => {
              const { milestone, state, prerequisiteIndices } = node;
              const isSelected = selectedId === milestone.id;

              const styleMap: Record<NodeVisualState, string> = {
                completed: 'border-emerald-300 bg-emerald-50/90 text-slate-900 hover:border-emerald-400',
                current: 'border-blue-500 bg-white text-slate-900 shadow-md shadow-blue-500/10',
                upcoming: 'border-slate-300 bg-white text-slate-800 hover:border-slate-400',
                locked:
                  'border-dashed border-slate-300 bg-slate-100/90 text-slate-500 hover:border-slate-400',
              };

              return (
                <motion.button
                  key={milestone.id}
                  type="button"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, delay: idx * 0.04 }}
                  onClick={() => onSelectMilestone(milestone.id)}
                  onMouseEnter={() => {
                    if (milestone.linkedSkills[0]) setHoveredDep(milestone.linkedSkills[0]);
                  }}
                  onMouseLeave={() => setHoveredDep(null)}
                  style={{
                    left: `${milestoneXs[idx]}px`,
                    top: `${baseTop}px`,
                    width: `${cardWidth}px`,
                    height: `${cardHeight}px`,
                  }}
                  aria-label={`Step ${idx + 1}: ${milestone.title} (${state})`}
                  className={`absolute rounded-xl border p-3.5 text-left flex flex-col justify-between transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${styleMap[state]} ${
                    isSelected ? 'ring-2 ring-blue-600 ring-offset-2' : ''
                  }`}
                >
                  {/* Subtle pulsing indicator on Current node */}
                  {state === 'current' && (
                    <motion.span
                      aria-hidden="true"
                      animate={{ scale: [1, 1.03, 1], opacity: [0.55, 0.15, 0.55] }}
                      transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                      className="pointer-events-none absolute -inset-1 rounded-xl border-2 border-blue-400"
                    />
                  )}

                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-mono tabular-nums font-semibold text-slate-500">
                      Step {idx + 1} · W{milestone.weekStart}–W{milestone.weekEnd}
                    </span>
                    {state === 'completed' ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    ) : state === 'current' ? (
                      <Clock className="w-4 h-4 text-blue-600 shrink-0" />
                    ) : state === 'locked' ? (
                      <Lock className="w-4 h-4 text-slate-400 shrink-0" />
                    ) : (
                      <Circle className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                  </div>

                  <p className="text-xs font-semibold leading-snug line-clamp-2">
                    {milestone.title}
                  </p>

                  <div className="flex items-center justify-between gap-2 text-[11px] pt-1 border-t border-slate-200/70">
                    <span className="capitalize truncate">
                      {state === 'locked' && prerequisiteIndices.length > 0
                        ? `Needs Step ${prerequisiteIndices[0] + 1}`
                        : `${milestone.moduleTag} · ${milestone.estimatedHours}h`}
                    </span>
                    {milestone.linkedSkills[0] && (
                      <span
                        className={`truncate max-w-[92px] font-medium ${
                          verifiedSkillSet.has(milestone.linkedSkills[0].toLowerCase())
                            ? 'text-emerald-700'
                            : 'text-indigo-600'
                        }`}
                      >
                        {milestone.linkedSkills[0]}
                      </span>
                    )}
                  </div>
                </motion.button>
              );
            })}

            {/* Destination Node: Target Role */}
            <div
              style={{
                left: `${targetX}px`,
                top: `${baseTop + 14}px`,
                width: `${targetWidth}px`,
                height: `${cardHeight - 28}px`,
              }}
              className="absolute rounded-xl border border-indigo-300 bg-gradient-to-br from-indigo-600 to-blue-700 text-white p-3.5 flex flex-col justify-between shadow-sm"
            >
              <div className="flex items-center gap-1.5 text-[11px] text-indigo-100 font-medium">
                <Flag className="w-3.5 h-3.5" />
                <span>Target Role</span>
              </div>
              <div>
                <p className="text-xs font-bold leading-snug line-clamp-2">
                  {targetRole || 'Internship Ready'}
                </p>
                <p className="text-[11px] text-indigo-100 mt-0.5">
                  {nodes.filter((n) => n.state === 'completed').length}/{nodes.length} steps done
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="px-5 py-2.5 bg-slate-50 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span>Click any milestone node to inspect details, linked skills, and projects.</span>
        {crossDeps.length > 0 && (
          <span className="text-indigo-700 font-medium">
            Dashed indigo arcs show skill dependencies across weeks
          </span>
        )}
      </div>
    </div>
  );
}
