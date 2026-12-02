interface EmptyStateCardProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: React.ComponentType<{ className?: string }>;
}

export function EmptyStateCard({
  title,
  description,
  actionLabel,
  onAction,
  icon: Icon,
}: EmptyStateCardProps) {
  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 grid md:grid-cols-12 gap-6 items-center">
      <div className="md:col-span-5">
        <div className="aspect-video w-full rounded-xl overflow-hidden bg-gradient-to-br from-indigo-50 via-blue-50 to-teal-50 border border-slate-200/80 relative flex items-center justify-center">
          <img
            src="/src/assets/images/empty_state_projects_1796225282996.jpg"
            alt={title}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).style.display = 'none';
            }}
          />
          {Icon && (
            <div className="pointer-events-none absolute bottom-3 right-3 p-2 rounded-lg bg-white/90 border border-slate-200 text-blue-600 shadow-sm">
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
            onClick={onAction}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            <span>{actionLabel}</span>
          </button>
        )}
      </div>
    </div>
  );
}
