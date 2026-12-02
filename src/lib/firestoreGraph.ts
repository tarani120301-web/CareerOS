import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { clearLocalCareerCaches, seedDemoLocalCaches } from './activityLog';
import type {
  CareerProfileGraphSnapshot,
  DiscoveredPath,
  JobApplication,
  OpportunityItem,
  PortfolioProject,
  ProactiveNudge,
  RoadmapMilestone,
  SkillNode,
  UserProfile,
} from '../types/career';

function sanitizeId(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64);
  return cleaned || `item_${Date.now()}`;
}

function clampStr(val: unknown, maxLen: number): string {
  return String(val ?? '').trim().slice(0, maxLen);
}

function safeArray<T>(val: unknown): T[] {
  return Array.isArray(val) ? (val as T[]) : [];
}

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  const num = Math.round(Number(val));
  if (Number.isNaN(num)) return fallback;
  return Math.max(min, Math.min(max, num));
}

export function computeReadinessScore(snapshot: {
  skills: SkillNode[];
  projects: PortfolioProject[];
  profile: UserProfile;
}): number {
  const verifiedSkills = snapshot.skills.filter((s) => s.status === 'verified').length;
  const learningSkills = snapshot.skills.filter((s) => s.status === 'learning').length;
  const completedProjects = snapshot.projects.filter((p) => p.status === 'completed').length;
  const activeProjects = snapshot.projects.filter((p) => p.status === 'in_progress').length;
  const hasIdentity = Boolean(snapshot.profile.identityResumeSummary.trim());

  const skillPts = Math.min(40, verifiedSkills * 10 + learningSkills * 4);
  const projectPts = Math.min(40, completedProjects * 22 + activeProjects * 10);
  const identityPts = hasIdentity ? 20 : snapshot.profile.targetRole ? 6 : 0;

  return Math.min(100, skillPts + projectPts + identityPts);
}

export async function ensureUserProfileDoc(user: User): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data() as Record<string, unknown>;
      return {
        uid: user.uid,
        displayName: String(data.displayName || user.displayName || 'Student'),
        email: String(data.email || user.email || ''),
        branch: String(data.branch || 'CSE'),
        year: Number(data.year || 2),
        hoursPerWeek: Number(data.hoursPerWeek || 8),
        interests: Array.isArray(data.interests) ? data.interests.map(String) : [],
        strengths: Array.isArray(data.strengths) ? data.strengths.map(String) : [],
        constraintsText: String(data.constraintsText || ''),
        onboardingCompleted: Boolean(data.onboardingCompleted),
        discoveredPaths: Array.isArray(data.discoveredPaths)
          ? (data.discoveredPaths as DiscoveredPath[])
          : [],
        targetRole: data.targetRole ? String(data.targetRole) : null,
        targetDeadline: String(data.targetDeadline || ''),
        readinessScore: Number(data.readinessScore || 0),
        identityHeadline: String(data.identityHeadline || ''),
        identityAbout: String(data.identityAbout || ''),
        identityResumeSummary: String(data.identityResumeSummary || ''),
        identityGithubReadme: String(data.identityGithubReadme || ''),
        identityWhyScore: String(data.identityWhyScore || ''),
        identityTopFixes: Array.isArray(data.identityTopFixes)
          ? data.identityTopFixes.map(String)
          : [],
      };
    }

    const initial: UserProfile = {
      uid: user.uid,
      displayName: clampStr(user.displayName || 'B.Tech Student', 120) || 'B.Tech Student',
      email: clampStr(user.email || 'student@college.edu', 180),
      branch: 'CSE',
      year: 2,
      hoursPerWeek: 8,
      interests: [],
      strengths: [],
      constraintsText: '',
      onboardingCompleted: false,
      discoveredPaths: [],
      targetRole: null,
      targetDeadline: '',
      readinessScore: 0,
      identityHeadline: '',
      identityAbout: '',
      identityResumeSummary: '',
      identityGithubReadme: '',
      identityWhyScore: '',
      identityTopFixes: [],
    };

    await setDoc(ref, {
      ...initial,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return initial;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateOnboardingAndDiscover(
  uid: string,
  patch: {
    branch: string;
    year: number;
    hoursPerWeek: number;
    interests: string[];
    strengths: string[];
    constraintsText: string;
    onboardingCompleted: boolean;
    discoveredPaths: DiscoveredPath[];
    targetRole: string | null;
    targetDeadline: string;
    readinessScore: number;
  }
) {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      branch: clampStr(patch.branch, 80) || 'CSE',
      year: clampInt(patch.year, 1, 4, 2),
      hoursPerWeek: clampInt(patch.hoursPerWeek, 1, 80, 8),
      interests: safeArray<string>(patch.interests).slice(0, 20).map((s) => clampStr(s, 80)).filter(Boolean),
      strengths: safeArray<string>(patch.strengths).slice(0, 20).map((s) => clampStr(s, 80)).filter(Boolean),
      constraintsText: clampStr(patch.constraintsText, 1000),
      onboardingCompleted: Boolean(patch.onboardingCompleted),
      discoveredPaths: safeArray<DiscoveredPath>(patch.discoveredPaths).slice(0, 5),
      targetRole: patch.targetRole ? clampStr(patch.targetRole, 120) : null,
      targetDeadline: clampStr(patch.targetDeadline, 40),
      readinessScore: clampInt(patch.readinessScore, 0, 100, 0),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateTargetRolePivot(
  uid: string,
  targetRole: string,
  targetDeadline: string,
  readinessScore: number
) {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      targetRole: clampStr(targetRole, 120),
      targetDeadline: clampStr(targetDeadline, 40),
      readinessScore: clampInt(readinessScore, 0, 100, 0),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateIdentityFields(
  uid: string,
  identity: {
    identityHeadline: string;
    identityAbout: string;
    identityResumeSummary: string;
    identityGithubReadme: string;
    identityWhyScore: string;
    identityTopFixes: string[];
    readinessScore: number;
  }
) {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      identityHeadline: clampStr(identity.identityHeadline, 240),
      identityAbout: clampStr(identity.identityAbout, 2500),
      identityResumeSummary: clampStr(identity.identityResumeSummary, 2500),
      identityGithubReadme: clampStr(identity.identityGithubReadme, 6000),
      identityWhyScore: clampStr(identity.identityWhyScore, 1000),
      identityTopFixes: safeArray<string>(identity.identityTopFixes)
        .slice(0, 10)
        .map((s) => clampStr(s, 250)),
      readinessScore: clampInt(identity.readinessScore, 0, 100, 0),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function replaceMilestonesBatch(
  uid: string,
  milestones: Array<{
    weekStart: number;
    weekEnd: number;
    title: string;
    moduleTag: string;
    linkedSkills: string[];
    estimatedHours: number;
    whyThisNow: string;
    status?: 'todo' | 'in_progress' | 'done';
  }>
) {
  const path = `users/${uid}/milestones`;
  try {
    const safeMilestones = safeArray<{
      weekStart: number;
      weekEnd: number;
      title: string;
      moduleTag: string;
      linkedSkills: string[];
      estimatedHours: number;
      whyThisNow: string;
      status?: 'todo' | 'in_progress' | 'done';
    }>(milestones);
    if (safeMilestones.length === 0) return;

    const existingSnap = await getDocs(
      query(collection(db, 'users', uid, 'milestones'), where('uid', '==', uid))
    );
    const batch = writeBatch(db);
    existingSnap.docs.forEach((d) => batch.delete(d.ref));

    const allowedTags = new Set(['learn', 'build', 'opportunity', 'identity', 'apply']);
    safeMilestones.slice(0, 20).forEach((m, idx) => {
      const id = `ms_${Date.now()}_${idx}`;
      const weekStart = clampInt(m.weekStart, 1, 52, idx + 1);
      const weekEnd = clampInt(m.weekEnd, weekStart, 52, weekStart);
      const tag = allowedTags.has(m.moduleTag) ? m.moduleTag : 'learn';
      batch.set(doc(db, 'users', uid, 'milestones', id), {
        uid,
        weekStart,
        weekEnd,
        title: clampStr(m.title, 180) || `Milestone ${idx + 1}`,
        moduleTag: tag,
        linkedSkills: safeArray<string>(m.linkedSkills).slice(0, 10).map((s) => clampStr(s, 60)),
        estimatedHours: clampInt(m.estimatedHours, 1, 100, 6),
        status: m.status || 'todo',
        whyThisNow: clampStr(m.whyThisNow, 600),
        order: idx,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateMilestoneStatus(
  uid: string,
  milestoneId: string,
  status: 'todo' | 'in_progress' | 'done'
) {
  const path = `users/${uid}/milestones/${milestoneId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'milestones', milestoneId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function upsertSkillsBatch(
  uid: string,
  skills: Array<{
    name: string;
    category: string;
    status: 'gap' | 'learning' | 'verified';
    priority: string;
    source: 'onboarding' | 'quiz' | 'project' | 'manual' | 'interview';
    whyRequired: string;
    quizScore?: number;
    resources?: Array<{ title: string; url: string; type: string }>;
  }>
) {
  const path = `users/${uid}/skills`;
  try {
    const allowedCats = new Set(['core', 'tool', 'framework', 'soft']);
    const allowedPrio = new Set(['high', 'medium', 'low']);

    for (const s of safeArray<(typeof skills)[number]>(skills).slice(0, 12)) {
      const skillName = clampStr(s.name, 100);
      if (!skillName) continue;
      const id = sanitizeId(skillName);
      const ref = doc(db, 'users', uid, 'skills', id);
      const existing = await getDoc(ref);
      const cat = allowedCats.has(s.category) ? s.category : 'core';
      const prio = allowedPrio.has(s.priority) ? s.priority : 'medium';
      const resources = safeArray<{ title: string; url: string; type: string }>(s.resources)
        .slice(0, 5)
        .map((r) => ({
          title: clampStr(r.title, 120),
          url: clampStr(r.url, 300),
          type: ['docs', 'course', 'practice'].includes(r.type) ? r.type : 'docs',
        }));

      if (existing.exists()) {
        await updateDoc(ref, {
          status: s.status,
          priority: prio,
          source: s.source,
          whyRequired: clampStr(s.whyRequired, 600),
          quizScore: clampInt(s.quizScore ?? existing.data().quizScore ?? 0, 0, 10, 0),
          resources: resources.length > 0 ? resources : existing.data().resources || [],
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          uid,
          name: clampStr(s.name, 100),
          category: cat,
          status: s.status,
          priority: prio,
          source: s.source,
          whyRequired: clampStr(s.whyRequired, 600),
          quizScore: clampInt(s.quizScore ?? 0, 0, 10, 0),
          resources,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function createPortfolioProject(
  uid: string,
  proj: {
    title: string;
    targetRole: string;
    problemStatement: string;
    techStack: string[];
    tasks: Array<{ id: string; label: string; done?: boolean }>;
    rubric: string[];
    whyRecommended: string;
  }
) {
  const id = `proj_${Date.now()}`;
  const path = `users/${uid}/projects/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'projects', id), {
      uid,
      title: clampStr(proj.title, 160) || 'Portfolio Project',
      targetRole: clampStr(proj.targetRole, 120) || 'Software Engineer',
      problemStatement: clampStr(proj.problemStatement, 1000) || 'Build an end-to-end engineering proof.',
      techStack: safeArray<string>(proj.techStack).slice(0, 15).map((t) => clampStr(t, 60)),
      tasks: safeArray<{ id: string; label: string; done?: boolean }>(proj.tasks)
        .slice(0, 20)
        .map((t, idx) => ({
          id: sanitizeId(t.id || `task_${idx}`),
          label: clampStr(t.label, 220),
          done: Boolean(t.done),
        })),
      rubric: safeArray<string>(proj.rubric).slice(0, 10).map((r) => clampStr(r, 240)),
      status: 'in_progress',
      githubUrl: '',
      writeUpSummary: '',
      writeUpBullets: [],
      whyRecommended: clampStr(proj.whyRecommended, 600),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updatePortfolioProject(
  uid: string,
  projectId: string,
  patch: {
    tasks: Array<{ id: string; label: string; done: boolean }>;
    status: 'planned' | 'in_progress' | 'completed';
    githubUrl: string;
    writeUpSummary: string;
    writeUpBullets: string[];
  }
) {
  const path = `users/${uid}/projects/${projectId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'projects', projectId), {
      tasks: safeArray<{ id: string; label: string; done: boolean }>(patch.tasks).slice(0, 20),
      status: patch.status,
      githubUrl: clampStr(patch.githubUrl, 300),
      writeUpSummary: clampStr(patch.writeUpSummary, 2000),
      writeUpBullets: safeArray<string>(patch.writeUpBullets)
        .slice(0, 10)
        .map((b) => clampStr(b, 350)),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function saveOpportunitiesBatch(
  uid: string,
  opps: Array<{
    title: string;
    type: string;
    deadline: string;
    url: string;
    sourceTitle: string;
    fitScore: number;
    fitReason: string;
  }>
) {
  const path = `users/${uid}/opportunities`;
  try {
    const allowed = new Set(['hackathon', 'oss', 'competition']);
    for (const o of safeArray<(typeof opps)[number]>(opps).slice(0, 6)) {
      const title = clampStr(o.title, 180);
      if (!title) continue;
      const id = sanitizeId(title);
      const ref = doc(db, 'users', uid, 'opportunities', id);
      const existing = await getDoc(ref);
      if (!existing.exists()) {
        await setDoc(ref, {
          uid,
          title: clampStr(o.title, 180),
          type: allowed.has(o.type) ? o.type : 'hackathon',
          deadline: clampStr(o.deadline, 80),
          url: clampStr(o.url, 400),
          sourceTitle: clampStr(o.sourceTitle, 180),
          fitScore: clampInt(o.fitScore, 0, 100, 75),
          fitReason: clampStr(o.fitReason, 600),
          status: 'saved',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateOpportunityStatus(
  uid: string,
  oppId: string,
  status: 'saved' | 'applied' | 'completed'
) {
  const path = `users/${uid}/opportunities/${oppId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'opportunities', oppId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function saveJobApplication(
  uid: string,
  app: {
    company: string;
    role: string;
    url: string;
    sourceTitle: string;
    matchScore: number;
    jdGaps?: string[];
    tailoredBullets?: string[];
    coverLetter?: string;
    status?: 'saved' | 'tailored' | 'applied';
  }
) {
  const id = sanitizeId(`${app.company}_${app.role}`);
  const path = `users/${uid}/applications/${id}`;
  try {
    const ref = doc(db, 'users', uid, 'applications', id);
    const existing = await getDoc(ref);
    if (existing.exists()) {
      const prev = existing.data() as Record<string, unknown>;
      await updateDoc(ref, {
        jdGaps:
          app.jdGaps !== undefined
            ? safeArray<string>(app.jdGaps).slice(0, 15).map((g) => clampStr(g, 200))
            : safeArray<string>(prev.jdGaps).slice(0, 15).map((g) => clampStr(g, 200)),
        tailoredBullets:
          app.tailoredBullets !== undefined
            ? safeArray<string>(app.tailoredBullets).slice(0, 15).map((b) => clampStr(b, 350))
            : safeArray<string>(prev.tailoredBullets).slice(0, 15).map((b) => clampStr(b, 350)),
        coverLetter:
          app.coverLetter !== undefined
            ? clampStr(app.coverLetter, 3500)
            : clampStr(String(prev.coverLetter || ''), 3500),
        matchScore:
          app.matchScore !== undefined
            ? clampInt(app.matchScore, 0, 100, 60)
            : clampInt(prev.matchScore, 0, 100, 60),
        status: app.status || (prev.status as 'saved' | 'tailored' | 'applied') || 'tailored',
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        uid,
        company: clampStr(app.company, 120) || 'Target Company',
        role: clampStr(app.role, 140) || 'Intern',
        url: clampStr(app.url, 400),
        sourceTitle: clampStr(app.sourceTitle, 180),
        matchScore: clampInt(app.matchScore, 0, 100, 60),
        jdGaps: safeArray<string>(app.jdGaps).slice(0, 15).map((g) => clampStr(g, 200)),
        tailoredBullets: safeArray<string>(app.tailoredBullets)
          .slice(0, 15)
          .map((b) => clampStr(b, 350)),
        coverLetter: clampStr(app.coverLetter || '', 3500),
        status: app.status || 'saved',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function createOrUpdateNudge(
  uid: string,
  nudgeId: string,
  nudge: {
    triggerType: ProactiveNudge['triggerType'];
    title: string;
    why: string;
    suggestedPrompt: string;
    targetModule: string;
  }
) {
  const id = sanitizeId(nudgeId);
  const path = `users/${uid}/nudges/${id}`;
  try {
    const ref = doc(db, 'users', uid, 'nudges', id);
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        uid,
        triggerType: nudge.triggerType,
        title: clampStr(nudge.title, 160),
        why: clampStr(nudge.why, 500),
        suggestedPrompt: clampStr(nudge.suggestedPrompt, 400),
        targetModule: clampStr(nudge.targetModule, 60),
        dismissed: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function dismissNudge(uid: string, nudgeId: string) {
  const path = `users/${uid}/nudges/${nudgeId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'nudges', nudgeId), {
      dismissed: true,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

async function clearSubcollection(uid: string, sub: string) {
  const snap = await getDocs(query(collection(db, 'users', uid, sub), where('uid', '==', uid)));
  for (const d of snap.docs) {
    await deleteDoc(d.ref);
  }
}

export async function resetUserGraph(uid: string) {
  for (const sub of ['skills', 'milestones', 'projects', 'opportunities', 'applications', 'nudges']) {
    await clearSubcollection(uid, sub);
  }
  clearLocalCareerCaches(uid);
  await updateOnboardingAndDiscover(uid, {
    branch: 'CSE',
    year: 2,
    hoursPerWeek: 8,
    interests: [],
    strengths: [],
    constraintsText: '',
    onboardingCompleted: false,
    discoveredPaths: [],
    targetRole: null,
    targetDeadline: '',
    readinessScore: 0,
  });
  await updateIdentityFields(uid, {
    identityHeadline: '',
    identityAbout: '',
    identityResumeSummary: '',
    identityGithubReadme: '',
    identityWhyScore: '',
    identityTopFixes: [],
    readinessScore: 0,
  });
}

export async function loadDemoStudentGraph(uid: string) {
  for (const sub of ['skills', 'milestones', 'projects', 'opportunities', 'applications', 'nudges']) {
    await clearSubcollection(uid, sub);
  }
  clearLocalCareerCaches(uid);

  await updateOnboardingAndDiscover(uid, {
    branch: 'CSE',
    year: 2,
    hoursPerWeek: 10,
    interests: ['Data patterns', 'Problem solving', 'Python automation'],
    strengths: ['Data structures', 'Basic Python & DBMS'],
    constraintsText: 'No prior internships. Looking for a summer 2027 Data Analyst internship.',
    onboardingCompleted: true,
    discoveredPaths: [
      {
        role: 'Data Analyst',
        matchScore: 91,
        whyFit: 'Strong match for analytical problem solving with fast 8-week ramp from CSE Python & DBMS coursework.',
        branchLeverage: 'CSE databases and discrete probability coursework transfer directly to SQL & statistical analysis.',
        timeToReadyWeeks: 8,
        coreSkillsPreview: ['SQL', 'Python (Pandas)', 'Data Visualization', 'Statistics'],
        firstStep: 'Complete 3 SQL aggregation queries on a real public dataset.',
      },
      {
        role: 'Backend Engineer',
        matchScore: 84,
        whyFit: 'Builds directly on CSE data structures, DBMS, and REST API design.',
        branchLeverage: 'Operating systems and DBMS courses map cleanly to scalable backend services.',
        timeToReadyWeeks: 10,
        coreSkillsPreview: ['Node.js / FastAPI', 'PostgreSQL', 'REST APIs'],
        firstStep: 'Build a single REST endpoint backed by SQLite.',
      },
      {
        role: 'AI/ML Engineer',
        matchScore: 76,
        whyFit: 'Appeals to analytical problem solving, though requires a longer math/ML runway.',
        branchLeverage: 'Algorithms and linear algebra coursework give a solid foundation.',
        timeToReadyWeeks: 14,
        coreSkillsPreview: ['Python', 'NumPy', 'Scikit-Learn'],
        firstStep: 'Train a baseline classifier on clean tabular data.',
      },
    ],
    targetRole: 'Data Analyst',
    targetDeadline: '2027-03-01',
    readinessScore: 54,
  });

  await upsertSkillsBatch(uid, [
    {
      name: 'Python (Pandas)',
      category: 'core',
      status: 'verified',
      priority: 'high',
      source: 'quiz',
      whyRequired: 'Core language for cleaning messy CSV/JSON datasets and automated EDA.',
      quizScore: 3,
      resources: [
        { title: 'Kaggle Learn — Pandas', url: 'https://www.kaggle.com/learn/pandas', type: 'course' },
      ],
    },
    {
      name: 'SQL Basics & Joins',
      category: 'core',
      status: 'verified',
      priority: 'high',
      source: 'quiz',
      whyRequired: 'Foundational relational querying tested in every Data Analyst screen.',
      quizScore: 3,
      resources: [
        { title: 'SQLBolt Interactive Joins', url: 'https://sqlbolt.com/', type: 'practice' },
      ],
    },
    {
      name: 'SQL Window Functions',
      category: 'core',
      status: 'learning',
      priority: 'high',
      source: 'onboarding',
      whyRequired: 'Tested in 80%+ of Indian Data Analyst internship technical screens.',
      quizScore: 0,
      resources: [
        { title: 'PostgreSQL Tutorial Docs', url: 'https://www.postgresql.org/docs/current/tutorial-window.html', type: 'docs' },
      ],
    },
    {
      name: 'Tableau / Power BI Dashboards',
      category: 'tool',
      status: 'gap',
      priority: 'medium',
      source: 'onboarding',
      whyRequired: 'Converts raw query insights into executive-ready visual stories.',
      quizScore: 0,
      resources: [
        { title: 'Google Data Analytics Overview', url: 'https://grow.google/certificates/data-analytics/', type: 'course' },
      ],
    },
  ]);

  await replaceMilestonesBatch(uid, [
    {
      weekStart: 1,
      weekEnd: 2,
      title: 'Verify Python Pandas & SQL Joins',
      moduleTag: 'learn',
      linkedSkills: ['Python (Pandas)', 'SQL Basics & Joins'],
      estimatedHours: 8,
      status: 'done',
      whyThisNow: 'Builds rapid confidence on top of your 2nd-year CSE Python & DBMS coursework.',
    },
    {
      weekStart: 3,
      weekEnd: 4,
      title: 'Master SQL Window Functions & CTEs',
      moduleTag: 'learn',
      linkedSkills: ['SQL Window Functions'],
      estimatedHours: 10,
      status: 'in_progress',
      whyThisNow: 'Unlocks realistic multi-table product analytics queries.',
    },
    {
      weekStart: 5,
      weekEnd: 6,
      title: 'Ship Campus Utility & Mess Demand Analyzer',
      moduleTag: 'build',
      linkedSkills: ['Python (Pandas)', 'SQL Window Functions'],
      estimatedHours: 12,
      status: 'todo',
      whyThisNow: 'Proves end-to-end SQL + Python storytelling without generic Kaggle clones.',
    },
    {
      weekStart: 7,
      weekEnd: 8,
      title: 'Compile ATS Resume & Apply to 3 Summer Internships',
      moduleTag: 'apply',
      linkedSkills: ['Tableau / Power BI Dashboards'],
      estimatedHours: 6,
      status: 'todo',
      whyThisNow: 'Turns verified skills + shipped project into targeted applications before March.',
    },
  ]);

  await createPortfolioProject(uid, {
    title: 'Hostel Mess & Campus Utility Demand Analyzer',
    targetRole: 'Data Analyst',
    problemStatement:
      'Analyze anonymized daily footfall and meal wastage logs across 4 campus blocks to recommend procurement schedules.',
    techStack: ['Python', 'Pandas', 'SQLite', 'SQL', 'Matplotlib'],
    tasks: [
      { id: 't1', label: 'Clean 90-day synthetic/campus log dataset and handle missing timestamps', done: true },
      { id: 't2', label: 'Write SQL window queries computing 7-day rolling peak demand per block', done: true },
      { id: 't3', label: 'Build summary notebook quantifying peak-vs-offpeak variance', done: false },
      { id: 't4', label: 'Publish reproducible README with architecture and sample insights', done: false },
    ],
    rubric: [
      'Zero hardcoded file paths; reproducible setup script',
      'At least 3 non-trivial SQL CTE / window queries',
      'Clear chart labeling and executive takeaway',
      'Honest limitations documented in README',
    ],
    whyRecommended:
      'Directly exercises your verified Python Pandas & SQL Basics skills while forcing SQL Window Function mastery.',
  });

  await saveOpportunitiesBatch(uid, [
    {
      title: 'Smart India Hackathon 2026',
      type: 'hackathon',
      deadline: 'Rolling Campus Internal Round',
      url: 'https://www.sih.gov.in/',
      sourceTitle: 'Smart India Hackathon Official',
      fitScore: 88,
      fitReason: 'Ideal B.Tech Year 2 team hackathon to build real data & analytics software statements.',
    },
    {
      title: 'GirlScript Summer of Code (GSSoC)',
      type: 'oss',
      deadline: 'Spring Cohort Registration',
      url: 'https://gssoc.girlscript.tech/',
      sourceTitle: 'GirlScript Summer of Code',
      fitScore: 81,
      fitReason: 'Beginner-friendly Indian open-source program for Python & data tooling PRs.',
    },
  ]);
  await updateOpportunityStatus(uid, sanitizeId('Smart India Hackathon 2026'), 'applied');

  await saveJobApplication(uid, {
    company: 'Razorpay',
    role: 'Data Analyst Intern',
    url: 'https://razorpay.com/jobs/',
    sourceTitle: 'Razorpay Careers',
    matchScore: 82,
    jdGaps: ['Tableau / Power BI Dashboards', 'Looker / Funnel Cohorts'],
    tailoredBullets: [
      'Built an end-to-end Campus Utility & Mess Demand Analyzer using Python (Pandas) and SQLite across 90 days of operational logs.',
      'Authored rolling 7-day SQL window queries to surface block-level demand peaks and reduce procurement variance by [X%].',
    ],
    coverLetter:
      'Dear Razorpay Hiring Team, I am a 2nd-year B.Tech CSE student targeting Data Analyst roles, verified in Python (Pandas) and SQL Joins, and currently building SQL-backed operational analytics tooling.',
    status: 'applied',
  });

  await saveJobApplication(uid, {
    company: 'Swiggy',
    role: 'Business Analyst Intern',
    url: 'https://careers.swiggy.com/',
    sourceTitle: 'Swiggy Careers',
    matchScore: 76,
    jdGaps: ['SQL Window Functions', 'A/B Test Significance'],
    tailoredBullets: [
      'Cleaned and normalized multi-block footfall time-series records in Pandas with automated validation checks.',
      'Designed SQL CTE pipelines summarizing peak-vs-offpeak utilization trends for weekly schedule optimization.',
    ],
    coverLetter:
      'Dear Swiggy Analytics Team, I am excited to apply for the Business Analyst Intern role, bringing verified Python (Pandas) and SQL skills from my B.Tech CSE analytics sprint.',
    status: 'tailored',
  });

  await saveJobApplication(uid, {
    company: 'Zepto',
    role: 'Product Analytics Intern',
    url: 'https://www.zeptonow.com/careers',
    sourceTitle: 'Zepto Careers',
    matchScore: 71,
    status: 'saved',
  });

  await updateIdentityFields(uid, {
    identityHeadline: 'B.Tech CSE (2nd Year) | Aspiring Data Analyst | Python · SQL',
    identityAbout:
      'Second-year B.Tech CSE undergraduate building practical analytics workflows with Python (Pandas) and SQL. Turning operational logs into actionable visual reports ahead of 2027 summer internships.',
    identityResumeSummary:
      'Analytical 2nd-year B.Tech CSE student (10 hrs/week dedicated sprint) verified in Python (Pandas) & SQL Joins, actively building SQL-backed analytics tooling.',
    identityGithubReadme:
      '### Hi, I am building in Data Analytics (B.Tech CSE Year 2)\n\n- **Verified Stack:** Python (Pandas), SQL Basics & Joins\n- **Current Project:** Hostel Mess & Campus Utility Demand Analyzer',
    identityWhyScore:
      'Score reflects 2 verified skills (Python Pandas & SQL Joins), 1 active SQL portfolio project, and compiled Identity artifacts; finishing the project + SQL Window Functions quiz will push readiness past 75.',
    identityTopFixes: [
      'Pass the SQL Window Functions verification quiz in 03. Learn & Upskill.',
      'Complete remaining 2 tasks on your Campus Demand Analyzer project to unlock Shipped proof.',
      'Add a measured [X%] variance benchmark to your project write-up before applying.',
    ],
    readinessScore: 54,
  });

  await createOrUpdateNudge(uid, 'nudge_demo_sql', {
    triggerType: 'milestone_rule',
    title: 'SQL Window Functions Quiz unlocks Project Task 3 & +14 Readiness',
    why: 'You verified Python (Pandas) & SQL Joins, and your active project relies on SQL window functions.',
    suggestedPrompt: 'Review my Profile Graph and tell me the fastest way to reach 75 readiness before March.',
    targetModule: 'learn',
  });

  seedDemoLocalCaches(uid);
}

export function extractGraphSnapshot(
  profile: UserProfile,
  skills: SkillNode[],
  milestones: RoadmapMilestone[],
  projects: PortfolioProject[],
  opportunities: OpportunityItem[],
  applications: JobApplication[]
): CareerProfileGraphSnapshot {
  return {
    profile,
    skills,
    milestones,
    projects,
    opportunities,
    applications,
  };
}

export function buildDeterministicIdentityPatch(params: {
  profile: UserProfile;
  skills: SkillNode[];
  projects: PortfolioProject[];
  opportunities: OpportunityItem[];
}): {
  identityHeadline: string;
  identityAbout: string;
  identityResumeSummary: string;
  identityGithubReadme: string;
  identityWhyScore: string;
  identityTopFixes: string[];
  readinessScore: number;
} {
  const { profile, skills, projects, opportunities } = params;
  const role = profile.targetRole || 'Software Engineer';
  const verified = skills.filter((s) => s.status === 'verified').map((s) => s.name);
  const learning = skills.filter((s) => s.status === 'learning').map((s) => s.name);
  const stack =
    verified.length > 0
      ? verified.slice(0, 4).join(' · ')
      : learning.length > 0
        ? learning.slice(0, 3).join(' · ')
        : skills
            .slice(0, 3)
            .map((s) => s.name)
            .join(' · ') || 'Core Foundations';

  const shippedProjects = projects.filter((p) => p.status === 'completed');
  const nextGap = skills.find((s) => s.status !== 'verified')?.name;

  const identityHeadline = `B.Tech ${profile.branch} (Year ${profile.year}) | Aspiring ${role} | ${stack}`;
  const identityAbout =
    profile.identityAbout ||
    `B.Tech ${profile.branch} (Year ${profile.year}) student focused on ${role} internships. Dedicated ${profile.hoursPerWeek} hrs/week to verified skill mastery (${verified.length} verified) and scoped engineering builds.`;
  const identityResumeSummary = `B.Tech ${profile.branch} Year ${profile.year} candidate targeting ${role} roles with verified proficiency in ${verified.join(', ') || stack}${
    projects.length > 0 ? ` and ${projects.length} portfolio build(s)` : ''
  }.`;
  const identityGithubReadme =
    profile.identityGithubReadme ||
    `### ${profile.displayName} — ${role} Track\n\n- Academic: B.Tech ${profile.branch} Year ${profile.year}\n- Verified Skills: ${verified.join(', ') || 'In progress'}\n- Builds: ${projects.map((p) => p.title).join(', ') || 'Scoping first project'}`;

  const readinessScore = computeReadinessScore({
    skills,
    projects,
    profile: { ...profile, identityResumeSummary },
  });

  const identityWhyScore = `Score ${readinessScore}/100 reflects ${verified.length} quiz-verified skill(s), ${shippedProjects.length} shipped project(s), and updated ATS resume artifacts.`;
  const identityTopFixes = [
    nextGap
      ? `Pass the 3-question verification quiz for ${nextGap} in 03. Learn & Upskill.`
      : 'Keep adding and verifying role-specific stack tools.',
    shippedProjects.length === 0
      ? 'Finish and ship 1 scoped project in 04. Build & Showcase.'
      : 'Add measured [X%] performance benchmarks to your shipped project bullets.',
    opportunities.length === 0
      ? 'Participate in 1 hackathon or open-source cohort in 05. Opportunities.'
      : 'Tailor 2 applications in 07. Internships & Jobs.',
  ];

  return {
    identityHeadline,
    identityAbout,
    identityResumeSummary,
    identityGithubReadme,
    identityWhyScore,
    identityTopFixes,
    readinessScore,
  };
}
