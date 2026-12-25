import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Info,
  X,
} from 'lucide-react';
import {
  AppNotification,
  NotificationSeverity,
  dismissNotification,
  subscribeNotifications,
} from '../utils/errorBus';

const STYLE_BY_SEVERITY: Record<
  NotificationSeverity,
  {
    wrapper: string;
    accentBar: string;
    iconBox: string;
    titleCls: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  error: {
    wrapper: 'bg-white border-rose-200 shadow-[0_18px_45px_-15px_rgba(217,83,56,0.3)]',
    accentBar: 'bg-[#D95338]',
    iconBox: 'bg-[#FFF4F1] text-[#D95338] border-[#F26B4F]/30',
    titleCls: 'text-[#9F1239]',
    Icon: AlertCircle,
  },
  warning: {
    wrapper: 'bg-white border-amber-200 shadow-[0_18px_45px_-15px_rgba(180,83,9,0.25)]',
    accentBar: 'bg-[#FFB627]',
    iconBox: 'bg-[#FFF9EB] text-[#B45309] border-[#FFB627]/40',
    titleCls: 'text-[#92400E]',
    Icon: AlertTriangle,
  },
  success: {
    wrapper: 'bg-white border-emerald-200 shadow-[0_18px_45px_-15px_rgba(14,124,134,0.25)]',
    accentBar: 'bg-[#0E7C86]',
    iconBox: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    titleCls: 'text-[#065F46]',
    Icon: CheckCircle2,
  },
  info: {
    wrapper: 'bg-white border-slate-200 shadow-[0_18px_45px_-15px_rgba(18,53,91,0.2)]',
    accentBar: 'bg-[#12355B]',
    iconBox: 'bg-[#EAF7F8] text-[#0E7C86] border-[#0E7C86]/25',
    titleCls: 'text-[#12355B]',
    Icon: Info,
  },
};

const ToastItem: React.FC<{ item: AppNotification }> = ({ item }) => {
  const [paused, setPaused] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (paused || item.durationMs <= 0) return undefined;
    const timer = window.setTimeout(() => {
      dismissNotification(item.id);
    }, item.durationMs);
    return () => window.clearTimeout(timer);
  }, [item.id, item.durationMs, paused]);

  const style = STYLE_BY_SEVERITY[item.severity];
  const Icon = style.Icon;

  const handleCopyRef = () => {
    if (!item.referenceId || !navigator.clipboard?.writeText) return;
    navigator.clipboard.writeText(item.referenceId).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }).catch(() => {});
  };

  return (
    <div
      role={item.severity === 'error' ? 'alert' : 'status'}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className={`pointer-events-auto relative overflow-hidden rounded-2xl border ${style.wrapper} transition-all`}
    >
      <div className={`h-1 w-full ${style.accentBar}`} aria-hidden="true" />
      <div className="p-3.5 sm:p-4 flex items-start gap-3">
        <div className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${style.iconBox}`}>
          <Icon className="w-4 h-4" />
        </div>

        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <p className={`text-xs font-extrabold uppercase tracking-wide ${style.titleCls}`}>
              {item.title}
              {item.status ? ` (${item.status})` : ''}
            </p>
            <button
              type="button"
              onClick={() => dismissNotification(item.id)}
              aria-label="Fermer la notification"
              className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <p className="text-xs sm:text-[13px] text-slate-700 leading-relaxed break-words">
            {item.message}
          </p>

          {item.referenceId && (
            <div className="pt-1 flex items-center gap-2">
              <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 text-[10px] font-mono font-bold text-slate-600">
                Réf. {item.referenceId}
              </span>
              <button
                type="button"
                onClick={handleCopyRef}
                className="inline-flex items-center gap-1 text-[10px] font-bold text-[#0E7C86] hover:underline cursor-pointer"
              >
                {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                <span>{copied ? 'Copié' : 'Copier'}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const ErrorToaster: React.FC = () => {
  const [items, setItems] = useState<AppNotification[]>([]);

  useEffect(() => {
    return subscribeNotifications(setItems);
  }, []);

  if (items.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed top-20 right-3 sm:right-5 z-[70] w-[calc(100vw-1.5rem)] max-w-sm space-y-2.5 pointer-events-none"
    >
      {items.map((item) => (
        <ToastItem key={item.id} item={item} />
      ))}
    </div>
  );
};
