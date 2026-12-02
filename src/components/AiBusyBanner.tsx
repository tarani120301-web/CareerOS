import { AlertCircle, Loader2, RefreshCw } from 'lucide-react';

interface AiBusyBannerProps {
  visible: boolean;
  loading?: boolean;
  onRetry?: () => void;
  compact?: boolean;
}

export function AiBusyBanner({
  visible,
  loading = false,
  onRetry,
  compact = false,
}: AiBusyBannerProps) {
  if (!visible) return null;

  return (
    <div
      role="status"
      className={`bg-amber-50 border border-amber-200 rounded-xl flex flex-wrap items-center justify-between gap-3 ${
        compact ? 'p-3 text-xs' : 'p-3.5 text-xs sm:text-sm'
      } text-amber-950`}
    >
      <div className="flex items-center gap-2 min-w-0">
        <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
        <span className="font-medium">AI is busy, showing sample results</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-amber-600 text-white rounded-lg hover:bg-amber-700 disabled:opacity-60 transition-colors whitespace-nowrap"
        >
          {loading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <RefreshCw className="w-3.5 h-3.5" />
          )}
          <span>{loading ? 'Retrying...' : 'Retry'}</span>
        </button>
      )}
    </div>
  );
}
