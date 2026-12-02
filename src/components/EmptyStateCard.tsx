import { ArrowRight } from 'lucide-react';

export type EmptyStateVariant =
  | 'discover'
  | 'roadmap'
  | 'learn'
  | 'build'
  | 'opportunities'
  | 'identity'
  | 'jobs';

interface EmptyStateCardProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: React.ComponentType<{ className?: string }>;
  variant?: EmptyStateVariant;
}

function ModuleIllustration({ variant = 'build' }: { variant: EmptyStateVariant }) {
  if (variant === 'roadmap') {
    return (
      <svg viewBox="0 0 280 150" className="w-full h-full" aria-hidden="true">
        <defs>
          <linearGradient id="rmGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#EEF2FF" />
            <stop offset="100%" stopColor="#E0F2FE" />
          </linearGradient>
        </defs>
        <rect width="280" height="150" fill="url(#rmGrad)" />
        <path
          d="M42 105 C85 105, 85 50, 140 50 C195 50, 195 95, 238 45"
          fill="none"
          stroke="#6366F1"
          strokeWidth="3"
          strokeDasharray="6 5"
        />
        <circle cx="42" cy="105" r="10" fill="#10B981" />
        <circle cx="140" cy="50" r="11" fill="#2563EB" />
        <circle cx="238" cy="45" r="10" fill="#CBD5E1" stroke="#64748B" strokeWidth="2" />
        <rect x="24" y="122" width="44" height="8" rx="4" fill="#CBD5E1" />
        <rect x="115" y="70" width="52" height="8" rx="4" fill="#93C5FD" />
        <rect x="206" y="64" width="52" height="8" rx="4" fill="#CBD5E1" />
      </svg>
    );
  }

  if (variant === 'learn') {
    return (
      <svg viewBox="0 0 280 150" className="w-full h-full" aria-hidden="true">
        <rect width="280" height="150" fill="#F0FDFA" />
        <line x1="140" y1="36" x2="80" y2="95" stroke="#99F6E4" strokeWidth="3" />
        <line x1="140" y1="36" x2="200" y2="95" stroke="#99F6E4" strokeWidth="3" />
        <line x1="80" y1="95" x2="140" y2="122" stroke="#5EEAD4" strokeWidth="3" />
        <line x1="200" y1="95" x2="140" y2="122" stroke="#5EEAD4" strokeWidth="3" />
        <rect x="106" y="20" width="68" height="26" rx="8" fill="#0D9488" />
        <rect x="44" y="84" width="72" height="24" rx="8" fill="#FFFFFF" stroke="#0D9488" strokeWidth="2" />
        <rect x="164" y="84" width="72" height="24" rx="8" fill="#FFFFFF" stroke="#2563EB" strokeWidth="2" />
        <rect x="100" y="112" width="80" height="22" rx="8" fill="#4F46E5" />
      </svg>
    );
  }

  if (variant === 'opportunities') {
    return (
      <svg viewBox="0 0 280 150" className="w-full h-full" aria-hidden="true">
        <rect width="280" height="150" fill="#EFF6FF" />
        <circle cx="140" cy="75" r="52" fill="none" stroke="#BFDBFE" strokeWidth="2" />
        <circle cx="140" cy="75" r="34" fill="none" stroke="#93C5FD" strokeWidth="2" strokeDasharray="4 4" />
        <circle cx="140" cy="75" r="14" fill="#2563EB" />
        <circle cx="190" cy="52" r="7" fill="#0D9488" />
        <circle cx="94" cy="94" r="7" fill="#4F46E5" />
        <circle cx="172" cy="108" r="6" fill="#F59E0B" />
      </svg>
    );
  }

  if (variant === 'identity') {
    return (
      <svg viewBox="0 0 280 150" className="w-full h-full" aria-hidden="true">
        <rect width="280" height="150" fill="#F8FAFC" />
        <rect x="58" y="18" width="164" height="114" rx="10" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2" />
        <rect x="74" y="34" width="72" height="10" rx="4" fill="#1E293B" />
        <rect x="74" y="50" width="110" height="6" rx="3" fill="#94A3B8" />
        <rect x="74" y="68" width="132" height="6" rx="3" fill="#CBD5E1" />
        <rect x="74" y="82" width="120" height="6" rx="3" fill="#CBD5E1" />
        <rect x="74" y="96" width="94" height="6" rx="3" fill="#CBD5E1" />
        <circle cx="196" cy="42" r="14" fill="#DBEAFE" stroke="#2563EB" strokeWidth="2" />
      </svg>
    );
  }

  if (variant === 'jobs') {
    return (
      <svg viewBox="0 0 280 150" className="w-full h-full" aria-hidden="true">
        <rect width="280" height="150" fill="#EEF2FF" />
        <rect x="44" y="34" width="46" height="84" rx="8" fill="#6366F1" opacity="0.25" />
        <rect x="102" y="50" width="46" height="68" rx="8" fill="#2563EB" opacity="0.5" />
        <rect x="160" y="68" width="46" height="50" rx="8" fill="#0D9488" opacity="0.8" />
        <rect x="218" y="86" width="24" height="32" rx="6" fill="#10B981" />
      </svg>
    );
  }

  if (variant === 'discover') {
    return (
      <svg viewBox="0 0 280 150" className="w-full h-full" aria-hidden="true">
        <rect width="280" height="150" fill="#F0F9FF" />
        <circle cx="140" cy="75" r="46" fill="#FFFFFF" stroke="#BAE6FD" strokeWidth="2" />
        <polygon points="140,36 154,75 140,86 126,75" fill="#2563EB" />
        <polygon points="140,114 154,75 140,64 126,75" fill="#94A3B8" />
      </svg>
    );
  }

  // build default
  return (
    <svg viewBox="0 0 280 150" className="w-full h-full" aria-hidden="true">
      <rect width="280" height="150" fill="#F1F5F9" />
      <rect x="38" y="24" width="204" height="102" rx="10" fill="#0F172A" />
      <circle cx="54" cy="38" r="3.5" fill="#F87171" />
      <circle cx="66" cy="38" r="3.5" fill="#FBBF24" />
      <circle cx="78" cy="38" r="3.5" fill="#34D399" />
      <rect x="52" y="56" width="76" height="7" rx="3" fill="#38BDF8" />
      <rect x="52" y="72" width="136" height="7" rx="3" fill="#818CF8" />
      <rect x="52" y="88" width="104" height="7" rx="3" fill="#2DD4BF" />
      <rect x="52" y="104" width="54" height="7" rx="3" fill="#94A3B8" />
    </svg>
  );
}

export function EmptyStateCard({
  title,
  description,
  actionLabel,
  onAction,
  icon: Icon,
  variant = 'build',
}: EmptyStateCardProps) {
  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 grid md:grid-cols-12 gap-6 items-center">
      <div className="md:col-span-5">
        <div className="aspect-video w-full rounded-xl overflow-hidden border border-slate-200/80 relative flex items-center justify-center">
          <ModuleIllustration variant={variant} />
          {Icon && (
            <div className="pointer-events-none absolute bottom-3 right-3 p-2 rounded-lg bg-white/95 border border-slate-200 text-blue-600 shadow-sm">
              <Icon className="w-4 h-4" />
            </div>
          )}
        </div>
      </div>

      <div className="md:col-span-7 space-y-3">
        <h3 className="text-base font-bold text-slate-900">{title}</h3>
        <p className="text-sm text-slate-600 leading-relaxed">{description}</p>
        {actionLabel && onAction && (
          <button
            type="button"
            onClick={onAction}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            <span>{actionLabel}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
