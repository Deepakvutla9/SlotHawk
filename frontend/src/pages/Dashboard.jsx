import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Calendar, MapPin, Clock, Radio, CheckCircle, AlertCircle,
  RefreshCw, Settings, ChevronRight, Activity, Plus, X
} from 'lucide-react';
import {
  getCurrentAppointment, getPreferences, setMonitoring,
  cancelAppointment, createAppointment, getMonitorLog,
} from '../lib/api';
import { useAuth } from '../hooks/useAuth';
import { format, parseISO } from 'date-fns';

function StatusPill({ active }) {
  return active ? (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-green-700 bg-green-50 border border-green-200 px-2.5 py-1 rounded-full">
      <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
      Monitoring Active
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-full">
      <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
      Monitoring Paused
    </span>
  );
}

function AddAppointmentModal({ onClose, onSaved }) {
  const [form, setForm] = useState({ appointment_date: '', appointment_time: '', location_name: '', confirmation_number: '', service_type: 'DRIVER_LICENSE' });
  const [saving, setSaving] = useState(false);
  const set = (f) => (e) => setForm(v => ({ ...v, [f]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await createAppointment(form);
      toast.success('Appointment saved!');
      onSaved();
    } catch {
      toast.error('Failed to save appointment');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 px-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
        <div className="flex items-center justify-between mb-5">
          <h2 className="font-bold text-lg">Enter Current Appointment</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
        </div>
        <form onSubmit={submit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Date</label>
              <input type="date" className="input" required value={form.appointment_date} onChange={set('appointment_date')} />
            </div>
            <div>
              <label className="label">Time</label>
              <input type="time" className="input" required value={form.appointment_time} onChange={set('appointment_time')} />
            </div>
          </div>
          <div>
            <label className="label">PennDOT Location</label>
            <input className="input" required value={form.location_name} onChange={set('location_name')} placeholder="e.g. Philadelphia - Bustleton" />
          </div>
          <div>
            <label className="label">Service Type</label>
            <select className="input" value={form.service_type} onChange={set('service_type')}>
              {[['DRIVER_LICENSE','Driver License'],['REAL_ID','REAL ID'],['NON_DRIVER_ID','Non-Driver Photo ID'],['VEHICLE_TITLE','Vehicle Title/Registration'],['CDL','Commercial Driver License']].map(([k,v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Confirmation # (optional)</label>
            <input className="input" value={form.confirmation_number} onChange={set('confirmation_number')} placeholder="e.g. ABC123" />
          </div>
          <button type="submit" disabled={saving} className="btn-primary w-full">
            {saving ? 'Saving…' : 'Save Appointment'}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const [appointment, setAppointment] = useState(null);
  const [preferences, setPreferences] = useState(null);
  const [monitorLog, setMonitorLog] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const [appt, prefs, log] = await Promise.allSettled([
        getCurrentAppointment(),
        getPreferences(),
        getMonitorLog(),
      ]);
      setAppointment(appt.status === 'fulfilled' ? appt.value : null);
      setPreferences(prefs.status === 'fulfilled' ? prefs.value : null);
      setMonitorLog(log.status === 'fulfilled' ? log.value : []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  const toggleMonitoring = async () => {
    if (!preferences) {
      toast.error('Set your preferences first');
      return;
    }
    setToggling(true);
    try {
      const res = await setMonitoring(!preferences.monitoring_active);
      setPreferences(p => ({ ...p, monitoring_active: res.monitoring_active }));
      toast.success(res.monitoring_active ? 'Monitoring started!' : 'Monitoring paused');
    } catch {
      toast.error('Failed to update monitoring');
    } finally {
      setToggling(false);
    }
  };

  const handleCancel = async () => {
    if (!confirm('Cancel your current appointment?')) return;
    try {
      await cancelAppointment();
      toast.success('Appointment cancelled');
      setAppointment(null);
    } catch {
      toast.error('Failed to cancel appointment');
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="animate-spin rounded-full h-10 w-10 border-2 border-brand-700 border-t-transparent" />
      </div>
    );
  }

  const name = user?.user_metadata?.first_name || user?.email?.split('@')[0] || 'there';
  const isMonitoring = preferences?.monitoring_active;
  const lastCheck = monitorLog[0];

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">
      {showAddModal && (
        <AddAppointmentModal onClose={() => setShowAddModal(false)} onSaved={() => { setShowAddModal(false); refresh(); }} />
      )}

      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Hey, {name} 👋</h1>
          <p className="text-slate-500 mt-1">Here's your PennDOT appointment status</p>
        </div>
        <StatusPill active={isMonitoring} />
      </div>

      {/* Main grid */}
      <div className="grid lg:grid-cols-3 gap-6">
        {/* Current appointment */}
        <div className="lg:col-span-2 space-y-6">
          <div className="card">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-slate-900 flex items-center gap-2">
                <Calendar className="w-5 h-5 text-brand-600" />
                Current Appointment
              </h2>
              {!appointment && (
                <button onClick={() => setShowAddModal(true)} className="btn-secondary text-sm py-1.5 px-3 flex items-center gap-1.5">
                  <Plus className="w-4 h-4" /> Add
                </button>
              )}
            </div>

            {appointment ? (
              <div>
                <div className="bg-brand-50 border border-brand-100 rounded-xl p-5 mb-4">
                  <p className="text-3xl font-extrabold text-brand-800 mb-1">
                    {format(parseISO(appointment.appointment_date), 'EEEE, MMMM d, yyyy')}
                  </p>
                  <div className="flex flex-wrap gap-4 mt-3 text-sm text-slate-600">
                    <span className="flex items-center gap-1.5">
                      <Clock className="w-4 h-4" />
                      {appointment.appointment_time?.slice(0, 5)}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <MapPin className="w-4 h-4" />
                      {appointment.location_name}
                    </span>
                    {appointment.confirmation_number && (
                      <span className="flex items-center gap-1.5">
                        <CheckCircle className="w-4 h-4 text-green-600" />
                        #{appointment.confirmation_number}
                      </span>
                    )}
                  </div>
                  {appointment.booked_via === 'AUTO' && (
                    <span className="inline-block mt-3 text-xs font-semibold text-brand-700 bg-brand-100 px-2.5 py-1 rounded-full">
                      Auto-rebooked by SlotHawk
                    </span>
                  )}
                </div>
                <button onClick={handleCancel} className="btn-danger text-sm py-1.5 px-3">
                  Cancel Appointment
                </button>
              </div>
            ) : (
              <div className="text-center py-10 text-slate-400">
                <Calendar className="w-12 h-12 mx-auto mb-3 opacity-30" />
                <p className="font-medium">No appointment on file</p>
                <p className="text-sm mt-1">Add your current PennDOT appointment to get started</p>
              </div>
            )}
          </div>

          {/* Monitor log */}
          <div className="card">
            <h2 className="font-bold text-slate-900 flex items-center gap-2 mb-4">
              <Activity className="w-5 h-5 text-brand-600" />
              Recent Monitor Activity
            </h2>
            {monitorLog.length > 0 ? (
              <div className="space-y-2">
                {monitorLog.slice(0, 8).map(log => (
                  <div key={log.id} className="flex items-center justify-between py-2 border-b border-slate-50 last:border-0">
                    <div className="flex items-center gap-3">
                      {log.action_taken === 'REBOOKED' ? (
                        <CheckCircle className="w-4 h-4 text-green-500" />
                      ) : log.action_taken === 'ERROR' ? (
                        <AlertCircle className="w-4 h-4 text-red-400" />
                      ) : (
                        <RefreshCw className="w-4 h-4 text-slate-300" />
                      )}
                      <div>
                        <p className="text-sm font-medium text-slate-700">
                          {log.action_taken === 'REBOOKED' ? '🎉 Rebooked!' :
                           log.action_taken === 'ERROR' ? 'Error during check' :
                           `Checked ${log.slots_found} slot(s) found`}
                        </p>
                        <p className="text-xs text-slate-400">
                          {log.locations_checked?.join(', ') || 'No locations'}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs text-slate-400 whitespace-nowrap">
                      {format(new Date(log.checked_at), 'MMM d, h:mm a')}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-400 text-center py-6">
                No monitor activity yet. Enable monitoring to start.
              </p>
            )}
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-5">
          {/* Monitoring toggle */}
          <div className="card">
            <h2 className="font-bold text-slate-900 mb-4 flex items-center gap-2">
              <Radio className="w-5 h-5 text-brand-600" />
              Monitoring
            </h2>
            <button
              onClick={toggleMonitoring}
              disabled={toggling}
              className={`w-full py-3 rounded-xl font-bold text-sm transition-colors ${
                isMonitoring
                  ? 'bg-red-50 text-red-600 hover:bg-red-100 border border-red-200'
                  : 'bg-green-600 text-white hover:bg-green-700'
              }`}>
              {toggling ? 'Updating…' : isMonitoring ? 'Pause Monitoring' : 'Start Monitoring'}
            </button>
            {lastCheck && (
              <p className="text-xs text-slate-400 mt-3 text-center">
                Last checked: {format(new Date(lastCheck.checked_at), 'MMM d, h:mm a')}
              </p>
            )}
            {!preferences && (
              <p className="text-xs text-amber-600 mt-3 text-center bg-amber-50 rounded-lg py-2 px-3">
                Set preferences before enabling monitoring
              </p>
            )}
          </div>

          {/* Preferences summary */}
          <div className="card">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-slate-900 text-sm">Preferences</h2>
              <Link to="/preferences" className="text-xs text-brand-600 hover:underline flex items-center gap-0.5">
                Edit <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            {preferences ? (
              <div className="space-y-2 text-sm">
                <Row label="Service" value={preferences.service_type?.replace('_', ' ')} />
                <Row label="Locations" value={preferences.preferred_locations?.length + ' selected'} />
                <Row label="Earliest" value={preferences.earliest_date} />
                <Row label="Latest" value={preferences.latest_date} />
                <Row label="Min improvement" value={`${preferences.min_improvement_days} days`} />
              </div>
            ) : (
              <div className="text-center py-4">
                <p className="text-sm text-slate-400 mb-3">No preferences set yet</p>
                <Link to="/preferences" className="btn-primary text-sm py-2 px-4">
                  Set Preferences
                </Link>
              </div>
            )}
          </div>

          {/* Quick links */}
          <Link to="/history"
            className="card flex items-center justify-between hover:border-brand-200 transition-colors group cursor-pointer">
            <div>
              <p className="font-semibold text-sm text-slate-900">Booking History</p>
              <p className="text-xs text-slate-400 mt-0.5">View all past rebookings</p>
            </div>
            <ChevronRight className="w-5 h-5 text-slate-300 group-hover:text-brand-500 transition-colors" />
          </Link>
        </div>
      </div>
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex justify-between items-center">
      <span className="text-slate-500">{label}</span>
      <span className="font-medium text-slate-800 text-right">{value || '—'}</span>
    </div>
  );
}
