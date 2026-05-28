import { useState, useEffect } from 'react';
import { format, parseISO } from 'date-fns';
import { History as HistoryIcon, ArrowRight, CheckCircle, Clock, MapPin } from 'lucide-react';
import { getHistory } from '../lib/api';

export default function History() {
  const [history, setHistory] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const PER_PAGE = 15;

  useEffect(() => {
    setLoading(true);
    getHistory({ limit: PER_PAGE, offset: page * PER_PAGE })
      .then(({ history: h, total: t }) => { setHistory(h || []); setTotal(t || 0); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [page]);

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="animate-spin rounded-full h-10 w-10 border-2 border-brand-700 border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <HistoryIcon className="w-6 h-6 text-brand-600" />
            Booking History
          </h1>
          <p className="text-slate-500 mt-1 text-sm">{total} total rebooking{total !== 1 ? 's' : ''}</p>
        </div>
      </div>

      {history.length === 0 ? (
        <div className="card text-center py-16">
          <HistoryIcon className="w-12 h-12 mx-auto text-slate-200 mb-4" />
          <p className="font-semibold text-slate-500">No rebookings yet</p>
          <p className="text-sm text-slate-400 mt-1">
            Once SlotHawk finds a better slot, your history will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {history.map(entry => (
            <div key={entry.id} className="card">
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 bg-green-50 rounded-full flex items-center justify-center flex-shrink-0">
                  <CheckCircle className="w-5 h-5 text-green-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-slate-400 uppercase tracking-wide">
                      {format(new Date(entry.created_at), 'MMM d, yyyy · h:mm a')}
                    </span>
                    {entry.days_improvement && (
                      <span className="inline-flex items-center bg-green-50 text-green-700 text-xs font-bold px-2.5 py-1 rounded-full border border-green-200">
                        +{entry.days_improvement}d earlier
                      </span>
                    )}
                  </div>

                  {/* Old → New */}
                  <div className="flex items-center gap-3 flex-wrap">
                    {entry.old_date ? (
                      <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 flex-1 min-w-[140px]">
                        <p className="text-xs text-slate-400 mb-1">Previous</p>
                        <p className="font-semibold text-slate-700 text-sm">
                          {format(parseISO(entry.old_date), 'EEE, MMM d')}
                        </p>
                        <div className="flex items-center gap-1.5 mt-1 text-xs text-slate-500">
                          <Clock className="w-3 h-3" /> {entry.old_time?.slice(0,5)}
                        </div>
                        <div className="flex items-center gap-1.5 mt-0.5 text-xs text-slate-500">
                          <MapPin className="w-3 h-3" /> {entry.old_location}
                        </div>
                      </div>
                    ) : (
                      <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 flex-1 min-w-[140px]">
                        <p className="text-xs text-slate-400">First booking</p>
                      </div>
                    )}

                    <ArrowRight className="w-5 h-5 text-brand-400 flex-shrink-0" />

                    <div className="bg-brand-50 border border-brand-200 rounded-lg p-3 flex-1 min-w-[140px]">
                      <p className="text-xs text-brand-600 mb-1 font-medium">Rebooked to</p>
                      <p className="font-bold text-brand-800 text-sm">
                        {format(parseISO(entry.new_date), 'EEE, MMM d')}
                      </p>
                      <div className="flex items-center gap-1.5 mt-1 text-xs text-brand-600">
                        <Clock className="w-3 h-3" /> {entry.new_time?.slice(0,5)}
                      </div>
                      <div className="flex items-center gap-1.5 mt-0.5 text-xs text-brand-600">
                        <MapPin className="w-3 h-3" /> {entry.new_location}
                      </div>
                    </div>
                  </div>

                  <div className="flex gap-3 mt-3">
                    {entry.notification_sms_sent && (
                      <span className="text-xs text-slate-400 flex items-center gap-1">✓ SMS sent</span>
                    )}
                    {entry.notification_email_sent && (
                      <span className="text-xs text-slate-400 flex items-center gap-1">✓ Email sent</span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}

          {/* Pagination */}
          {total > PER_PAGE && (
            <div className="flex justify-center gap-3 pt-4">
              <button disabled={page === 0} onClick={() => setPage(p => p - 1)} className="btn-secondary text-sm py-2 px-4 disabled:opacity-40">
                ← Previous
              </button>
              <span className="text-sm text-slate-500 self-center">
                Page {page + 1} of {Math.ceil(total / PER_PAGE)}
              </span>
              <button disabled={(page + 1) * PER_PAGE >= total} onClick={() => setPage(p => p + 1)} className="btn-secondary text-sm py-2 px-4 disabled:opacity-40">
                Next →
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
