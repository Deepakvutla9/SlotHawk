import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Settings, MapPin, Clock, Calendar, Bell } from 'lucide-react';
import { getPreferences, savePreferences, getLocations, getServiceTypes } from '../lib/api';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const TIME_OPTIONS = ['Early morning (6am–9am)', 'Morning (9am–12pm)', 'Afternoon (12pm–5pm)', 'Any time'];
const TIME_MAP = {
  'Early morning (6am–9am)': ['06:00', '09:00'],
  'Morning (9am–12pm)': ['09:00', '12:00'],
  'Afternoon (12pm–5pm)': ['12:00', '17:00'],
  'Any time': ['06:00', '20:00'],
};

function SectionHeader({ icon: Icon, title, subtitle }) {
  return (
    <div className="flex items-start gap-3 mb-5 pt-6 border-t border-slate-100 first:pt-0 first:border-0">
      <div className="w-9 h-9 bg-brand-50 rounded-lg flex items-center justify-center flex-shrink-0">
        <Icon className="w-5 h-5 text-brand-600" />
      </div>
      <div>
        <h3 className="font-bold text-slate-900">{title}</h3>
        {subtitle && <p className="text-sm text-slate-500 mt-0.5">{subtitle}</p>}
      </div>
    </div>
  );
}

export default function Preferences() {
  const navigate = useNavigate();
  const [locations, setLocations] = useState([]);
  const [serviceTypes, setServiceTypes] = useState([]);
  const [saving, setSaving] = useState(false);

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowStr = tomorrow.toISOString().split('T')[0];
  const maxDate = new Date();
  maxDate.setMonth(maxDate.getMonth() + 6);
  const maxDateStr = maxDate.toISOString().split('T')[0];

  const [form, setForm] = useState({
    phone: '',
    service_type: 'DRIVER_LICENSE',
    preferred_locations: [],
    max_travel_miles: 30,
    earliest_date: tomorrowStr,
    latest_date: maxDateStr,
    preferred_days: [],
    preferred_time: 'Any time',
    min_improvement_days: 7,
  });

  useEffect(() => {
    Promise.all([getLocations(), getServiceTypes(), getPreferences()]).then(([locs, types, prefs]) => {
      setLocations(locs || []);
      setServiceTypes(types || []);
      if (prefs) {
        const timeKey = Object.entries(TIME_MAP).find(([, [s, e]]) =>
          s === prefs.preferred_time_start?.slice(0,5) && e === prefs.preferred_time_end?.slice(0,5)
        )?.[0] || 'Any time';
        setForm({
          phone: prefs.phone || '',
          service_type: prefs.service_type || 'DRIVER_LICENSE',
          preferred_locations: prefs.preferred_locations || [],
          max_travel_miles: prefs.max_travel_miles || 30,
          earliest_date: prefs.earliest_date || tomorrowStr,
          latest_date: prefs.latest_date || maxDateStr,
          preferred_days: prefs.preferred_days || [],
          preferred_time: timeKey,
          min_improvement_days: prefs.min_improvement_days ?? 7,
        });
      }
    }).catch(err => {
      if (!err.response?.status === 404) toast.error('Failed to load preferences');
    });
  }, []);

  const set = (field) => (e) => setForm(f => ({ ...f, [field]: e.target.value }));

  const toggleLocation = (name) => setForm(f => ({
    ...f,
    preferred_locations: f.preferred_locations.includes(name)
      ? f.preferred_locations.filter(l => l !== name)
      : [...f.preferred_locations, name],
  }));

  const toggleDay = (day) => setForm(f => ({
    ...f,
    preferred_days: f.preferred_days.includes(day)
      ? f.preferred_days.filter(d => d !== day)
      : [...f.preferred_days, day],
  }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (form.preferred_locations.length === 0) {
      toast.error('Select at least one PennDOT location');
      return;
    }
    setSaving(true);
    try {
      const [timeStart, timeEnd] = TIME_MAP[form.preferred_time] || ['06:00', '20:00'];
      await savePreferences({
        ...form,
        preferred_time_start: timeStart,
        preferred_time_end: timeEnd,
        max_travel_miles: parseInt(form.max_travel_miles),
        min_improvement_days: parseInt(form.min_improvement_days),
      });
      toast.success('Preferences saved!');
      navigate('/dashboard');
    } catch {
      toast.error('Failed to save preferences');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <Settings className="w-6 h-6 text-brand-600" />
          Monitoring Preferences
        </h1>
        <p className="text-slate-500 mt-1 text-sm">
          SlotHawk will only rebook within these rules — you stay in control.
        </p>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="card space-y-0">
          {/* Contact */}
          <SectionHeader icon={Bell} title="Notification Contact" subtitle="Where to send SMS alerts" />
          <div>
            <label className="label">Mobile Phone (for SMS)</label>
            <input type="tel" className="input" value={form.phone} onChange={set('phone')} placeholder="+1 (555) 000-0000" />
          </div>

          {/* Service */}
          <SectionHeader icon={Settings} title="Service Type" subtitle="What you're going to the DMV for" />
          <div>
            <label className="label">Service</label>
            <select className="input" value={form.service_type} onChange={set('service_type')}>
              {serviceTypes.map(({ key, label }) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
          </div>

          {/* Locations */}
          <SectionHeader icon={MapPin} title="Preferred Locations" subtitle="Check all DMV locations you're willing to travel to" />
          <div className="grid sm:grid-cols-2 gap-2">
            {locations.map(loc => (
              <label key={loc.name} className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                form.preferred_locations.includes(loc.name)
                  ? 'border-brand-300 bg-brand-50'
                  : 'border-slate-200 hover:border-slate-300'
              }`}>
                <input type="checkbox" className="mt-0.5 accent-brand-600" checked={form.preferred_locations.includes(loc.name)}
                  onChange={() => toggleLocation(loc.name)} />
                <div>
                  <p className="text-sm font-medium text-slate-800">{loc.name}</p>
                  <p className="text-xs text-slate-400 mt-0.5">{loc.address}</p>
                </div>
              </label>
            ))}
          </div>

          {/* Date range */}
          <SectionHeader icon={Calendar} title="Date Range" subtitle="SlotHawk will only book within this window" />
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Earliest Acceptable Date</label>
              <input type="date" className="input" required value={form.earliest_date} min={tomorrowStr}
                onChange={set('earliest_date')} />
            </div>
            <div>
              <label className="label">Latest Acceptable Date</label>
              <input type="date" className="input" required value={form.latest_date} min={form.earliest_date}
                onChange={set('latest_date')} />
            </div>
          </div>

          {/* Days of week */}
          <SectionHeader icon={Clock} title="Preferred Days & Times" subtitle="Leave days empty to accept any weekday" />
          <div>
            <label className="label">Preferred Days of Week</label>
            <div className="flex flex-wrap gap-2">
              {DAYS.map(day => (
                <button key={day} type="button" onClick={() => toggleDay(day)}
                  className={`px-4 py-1.5 rounded-full text-sm font-medium border transition-colors ${
                    form.preferred_days.includes(day)
                      ? 'bg-brand-700 text-white border-brand-700'
                      : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                  }`}>
                  {day.slice(0, 3)}
                </button>
              ))}
            </div>
            {form.preferred_days.length === 0 && (
              <p className="text-xs text-slate-400 mt-2">Any weekday accepted</p>
            )}
          </div>

          <div className="mt-4">
            <label className="label">Preferred Time of Day</label>
            <div className="grid grid-cols-2 gap-2">
              {TIME_OPTIONS.map(opt => (
                <label key={opt} className={`flex items-center gap-2 p-3 rounded-xl border cursor-pointer transition-colors ${
                  form.preferred_time === opt ? 'border-brand-300 bg-brand-50' : 'border-slate-200 hover:border-slate-300'
                }`}>
                  <input type="radio" name="preferred_time" className="accent-brand-600" value={opt}
                    checked={form.preferred_time === opt} onChange={set('preferred_time')} />
                  <span className="text-sm font-medium text-slate-700">{opt}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Threshold */}
          <SectionHeader icon={Settings} title="Rebooking Threshold" subtitle="Minimum improvement to trigger a rebook" />
          <div>
            <label className="label">
              Minimum Days Earlier: <strong className="text-brand-700">{form.min_improvement_days} days</strong>
            </label>
            <input type="range" min="1" max="30" value={form.min_improvement_days}
              onChange={set('min_improvement_days')} className="w-full accent-brand-600" />
            <div className="flex justify-between text-xs text-slate-400 mt-1">
              <span>1 day</span><span>30 days</span>
            </div>
            <p className="text-xs text-slate-500 mt-2">
              SlotHawk will only rebook if the new slot is at least {form.min_improvement_days} day(s) earlier than your current appointment.
            </p>
          </div>
        </div>

        <div className="flex gap-3 mt-6">
          <button type="button" onClick={() => navigate('/dashboard')} className="btn-secondary flex-1">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="btn-primary flex-1">
            {saving ? 'Saving…' : 'Save Preferences'}
          </button>
        </div>
      </form>
    </div>
  );
}
