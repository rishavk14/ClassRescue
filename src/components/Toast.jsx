import { useEffect } from 'react';
import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react';

export default function Toast({ toast, onDismiss }) {
  useEffect(() => {
    if (!toast) return undefined;
    const id = setTimeout(onDismiss, 4000);
    return () => clearTimeout(id);
  }, [toast, onDismiss]);

  if (!toast) return null;

  const styles = {
    success: 'border-emerald-200 bg-white text-slate-900',
    error: 'border-rose-200 bg-white text-slate-900',
    warning: 'border-amber-200 bg-white text-slate-900',
    info: 'border-brand-200 bg-white text-slate-900',
  };

  const icons = {
    success: <CheckCircle2 className="h-5 w-5 text-emerald-600" />,
    error: <AlertTriangle className="h-5 w-5 text-rose-600" />,
    warning: <AlertTriangle className="h-5 w-5 text-amber-600" />,
    info: <Info className="h-5 w-5 text-brand-600" />,
  };

  return (
    <div className="fixed bottom-5 right-5 z-[60] max-w-sm animate-slide-up">
      <div
        className={`flex items-start gap-3 rounded-2xl border p-4 shadow-elevated ${styles[toast.type] || styles.info}`}
      >
        <div className="mt-0.5 shrink-0">{icons[toast.type] || icons.info}</div>
        <div className="min-w-0 flex-1">
          {toast.title && <p className="text-sm font-bold">{toast.title}</p>}
          <p className="text-xs leading-relaxed text-slate-600">{toast.message}</p>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          aria-label="Dismiss notification"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
