export function defaultRoleForBranch(branch?: string | null): string {
  const b = (branch || '').toLowerCase();
  if (b.includes('ai') || b.includes('data')) return 'AI/ML Engineer';
  if (b.includes('cse') || b.includes('it') || b.includes('computer')) return 'Backend Engineer';
  if (b.includes('ece') || b.includes('eee') || b.includes('elec')) return 'Data Analyst';
  if (b.includes('mech') || b.includes('civil')) return 'Product / Data Analyst';
  return 'Software Engineer';
}

export function starterInterestsForBranch(branch?: string | null): string {
  const b = (branch || '').toLowerCase();
  if (b.includes('ai') || b.includes('data')) {
    return 'Machine learning pipelines, exploratory data analysis, intelligent systems';
  }
  if (b.includes('cse') || b.includes('it')) {
    return 'Backend APIs, system design, data engineering';
  }
  if (b.includes('ece') || b.includes('eee')) {
    return 'Embedded signals, Python automation, data analytics';
  }
  return 'Problem solving, applied engineering, data patterns';
}

export function starterStrengthsForBranch(branch?: string | null, year = 2): string {
  const b = (branch || '').toLowerCase();
  if (b.includes('cse') || b.includes('it')) {
    return year >= 3
      ? 'Data Structures, DBMS/SQL, Python or JavaScript'
      : 'C/Python programming, discrete math, basic web/Git';
  }
  if (b.includes('ai') || b.includes('data')) {
    return 'Python, linear algebra, probability & basic Pandas';
  }
  if (b.includes('ece') || b.includes('eee')) {
    return 'Engineering math, C/Python coursework, analytical debugging';
  }
  return 'Engineering math, analytical reasoning, basic programming';
}

export function placeholderHeadline(
  branch: string,
  year: number,
  targetRole?: string | null
): string {
  const role = targetRole || defaultRoleForBranch(branch);
  return `B.Tech ${branch || 'CSE'} (Year ${year || 2}) | Aspiring ${role} | Projects & Core Stack`;
}
