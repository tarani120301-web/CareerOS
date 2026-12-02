import {
  BookOpen,
  Briefcase,
  Compass,
  FileBadge2,
  FolderGit2,
  LayoutDashboard,
  LogOut,
  Map,
  RotateCcw,
  Sparkles,
  Trophy,
} from 'lucide-react';
import type { ModuleViewId, UserProfile } from '../types/career';

interface SidebarNavProps {
  activeView: ModuleViewId;
  onSelectView: (view: ModuleViewId) => void;
  profile: UserProfile;
  counts: {
    skillsVerified: number;
    skillsTotal: number;
    milestonesDone: number;
    milestonesTotal: number;
    projectsCount: number;
    opportunitiesCount: number;
    applicationsCount: number;
  };
  onOpenAgent: () => void;
  onLoadDemo: () => void;
  onResetGraph: () => void;
  onSignOut: () => void;
  busyDemo: boolean;
}

export function SidebarNav({
  activeView,
  onSelectView,
  profile,
  counts,
  onOpenAgent,
  onLoadDemo,
  onResetGraph,
  onSignOut,
  busyDemo,
}: SidebarNavProps) {
  const navItems: Array<{
    id: ModuleViewId;
    label: string;
    meta?: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'discover', label: '01. Discover', icon: Compass },
    {
      id: 'roadmap',
      label: '02. Roadmap',
      meta: counts.milestonesTotal ? `${counts.milestonesDone}/${counts.milestonesTotal}` : undefined,
      icon: Map,
    },
    {
      id: 'learn',
      label: '03. Learn & Upskill',
      meta: counts.skillsTotal ? `${counts.skillsVerified}/${counts.skillsTotal}` : undefined,
      icon: BookOpen,
    },
    {
      id: 'build',
      label: '04. Build & Showcase',
      meta: counts.projectsCount ? `${counts.projectsCount}` : undefined,
      icon: FolderGit2,
    },
    {
      id: 'opportunities',
      label: '05. Opportunities',
      meta: counts.opportunitiesCount ? `${counts.opportunitiesCount}` : undefined,
      icon: Trophy,
    },
    {
      id: 'identity',
      label: '06. Identity',
      meta: `${profile.readinessScore}%`,
      icon: FileBadge2,
    },
    {
      id: 'jobs',
      label: '07. Internships & Jobs',
      meta: counts.applicationsCount ? `${counts.applicationsCount}` : undefined,
      icon: Briefcase,
    },
  ];

  return (
    <aside className="no-print w-full lg:w-64 shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col justify-between">
      <div className="p-5 space-y-6">
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
              CareerOS
            </span>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {profile.readinessScore}/100
            </span>
          </div>
          <p className="text-xs text-slate-500 truncate">
            B.Tech {profile.branch} · Year {profile.year} · {profile.hoursPerWeek}h/wk
          </p>
          <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden mt-2">
            <div
              className="h-full bg-blue-600 transition-all duration-300"
              style={{ width: `${Math.max(4, profile.readinessScore)}%` }}
            />
          </div>
        </div>

        <button
          onClick={onOpenAgent}
          className="w-full flex items-center justify-center gap-2 px-3 py-2.5 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>08. Open Career Agent</span>
        </button>

        <nav className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-1 gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onSelectView(item.id)}
                className={`flex items-center justify-between gap-2 px-3 py-2 text-left text-sm rounded-lg transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-blue-50 text-blue-700 font-semibold'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 font-medium'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.meta && (
                  <span className="text-xs font-mono tabular-nums text-slate-400 shrink-0">
                    {item.meta}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="p-4 border-t border-slate-200 space-y-2">
        <div className="flex items-center gap-2">
          <button
            onClick={onLoadDemo}
            disabled={busyDemo}
            className="flex-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors disabled:opacity-50 whitespace-nowrap"
          >
            {busyDemo ? 'Loading...' : 'Load Demo Student'}
          </button>
          <button
            onClick={onResetGraph}
            disabled={busyDemo}
            title="Reset Profile Graph"
            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-2 min-w-0">
            <img
              src="/src/assets/images/avatar_student_profile_1796225282589.jpg"
              alt="Student profile avatar"
              referrerPolicy="no-referrer"
              className="w-6 h-6 rounded-full object-cover border border-slate-200 shrink-0 bg-slate-100"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = 'none';
              }}
            />
            <span className="text-xs text-slate-600 font-medium truncate">
              B.Tech {profile.branch} Student
            </span>
          </div>
          <button
            onClick={onSignOut}
            className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900 whitespace-nowrap shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign out</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
