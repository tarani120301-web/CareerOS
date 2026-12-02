import { createOrUpdateNudge } from './firestoreGraph';
import type { CareerProfileGraphSnapshot } from '../types/career';

export async function evaluateProactiveNudges(
  uid: string,
  graph: CareerProfileGraphSnapshot
): Promise<void> {
  const { profile, skills, projects, milestones, applications } = graph;

  // 1. Seeded B.Tech seasonal calendar nudge (only once)
  await createOrUpdateNudge(uid, 'nudge_sih_oss_calendar', {
    triggerType: 'seeded_calendar',
    title: 'B.Tech Seasonal Window: Open-Source & Hackathon Prep',
    why: `At B.Tech Year ${profile.year}, participating in 1 real hackathon or open-source sprint gives tangible proof beyond coursework.`,
    suggestedPrompt: 'Find 3 active hackathons or open-source programs that fit my current roadmap stage.',
    targetModule: 'opportunities',
  });

  // 2. Rule-triggered: Project completed -> Readiness jump -> Identity & Jobs
  const completedProj = projects.find((p) => p.status === 'completed');
  if (completedProj) {
    await createOrUpdateNudge(uid, `nudge_proj_done_${completedProj.id}`, {
      triggerType: 'readiness_jump',
      title: `"${completedProj.title}" shipped — refresh your Resume & match internships`,
      why: `Completing a project boosts your Readiness Score (${profile.readinessScore}/100) and should be compiled into your Professional Identity.`,
      suggestedPrompt:
        'Refresh my Professional Identity from my completed project and suggest 3 matching internships.',
      targetModule: 'identity',
    });
  }

  // 3. Rule-triggered: High-priority skill gap waiting
  const highGap = skills.find((s) => s.status === 'gap' && s.priority === 'high');
  if (highGap && profile.targetRole) {
    await createOrUpdateNudge(uid, `nudge_gap_${highGap.id}`, {
      triggerType: 'milestone_rule',
      title: `Priority gap for ${profile.targetRole}: ${highGap.name}`,
      why: highGap.whyRequired,
      suggestedPrompt: `Quiz me or guide me on ${highGap.name} so I can verify it in my Profile Graph.`,
      targetModule: 'learn',
    });
  }

  // 4. Rule-triggered: Milestones done & ready to build
  const doneCount = milestones.filter((m) => m.status === 'done').length;
  if (doneCount >= 1 && projects.length === 0 && profile.targetRole) {
    await createOrUpdateNudge(uid, 'nudge_first_project', {
      triggerType: 'milestone_rule',
      title: `Ready for your first ${profile.targetRole} build`,
      why: 'You completed a roadmap milestone—time to convert theory into a scoped portfolio artifact.',
      suggestedPrompt: `Propose a beginner-friendly 2-weekend portfolio project for ${profile.targetRole}.`,
      targetModule: 'build',
    });
  }

  // 5. Rule-triggered: Ready to apply (readiness >= 60 with 0 tracked applications)
  if (profile.readinessScore >= 60 && applications.length === 0 && profile.targetRole) {
    await createOrUpdateNudge(uid, 'nudge_ready_to_apply', {
      triggerType: 'readiness_jump',
      title: `Readiness at ${profile.readinessScore}/100 — start applying for ${profile.targetRole} internships`,
      why: 'Your verified skills and builds cross the 60% internship readiness threshold. Tailor your resume to live openings now.',
      suggestedPrompt: `Find 3 matching ${profile.targetRole} internships in India and check how my Profile Graph stacks up.`,
      targetModule: 'jobs',
    });
  }
}
