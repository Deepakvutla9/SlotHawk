import { Link } from 'react-router-dom';
import { Target, Clock, Bell, Shield, Zap, MapPin } from 'lucide-react';

export default function Landing() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-brand-900 to-slate-900 text-white">
      {/* Hero */}
      <div className="max-w-4xl mx-auto px-6 pt-24 pb-20 text-center">
        <div className="inline-flex items-center gap-2 bg-brand-700/30 border border-brand-500/30 rounded-full px-4 py-1.5 text-brand-300 text-sm font-medium mb-8">
          <Zap className="w-3.5 h-3.5" />
          24/7 Automatic Monitoring
        </div>

        <h1 className="text-5xl sm:text-6xl font-extrabold leading-tight mb-6">
          Stop Refreshing.<br />
          <span className="text-brand-400">Let SlotHawk Hunt.</span>
        </h1>

        <p className="text-xl text-slate-300 max-w-2xl mx-auto mb-10 leading-relaxed">
          SlotHawk monitors PennDOT's booking page around the clock and automatically
          rebooks your DMV appointment the instant a better slot opens up — then texts and emails you.
        </p>

        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <Link to="/auth?mode=signup"
            className="bg-brand-600 hover:bg-brand-500 text-white font-bold py-4 px-8 rounded-2xl text-lg transition-colors shadow-lg shadow-brand-900/50">
            Get Started Free
          </Link>
          <Link to="/auth"
            className="bg-white/10 hover:bg-white/20 text-white font-semibold py-4 px-8 rounded-2xl text-lg transition-colors border border-white/10">
            Sign In
          </Link>
        </div>
      </div>

      {/* How it works */}
      <div className="max-w-5xl mx-auto px-6 pb-20">
        <h2 className="text-center text-2xl font-bold mb-12 text-white">How It Works</h2>
        <div className="grid sm:grid-cols-3 gap-6">
          {[
            { icon: Shield, step: '1', title: 'Enter Your Appointment', desc: 'Tell us your current PennDOT appointment details and set your preferences — locations, dates, time of day.' },
            { icon: Clock, step: '2', title: 'We Monitor 24/7', desc: 'SlotHawk checks PennDOT every 15 minutes across all your preferred locations for earlier openings.' },
            { icon: Bell, step: '3', title: 'Auto-Rebooked & Notified', desc: 'When a better slot appears, we book it instantly and send you an SMS + email confirmation.' },
          ].map(({ icon: Icon, step, title, desc }) => (
            <div key={step} className="bg-white/5 border border-white/10 rounded-2xl p-6">
              <div className="w-10 h-10 bg-brand-600 rounded-xl flex items-center justify-center mb-4 text-white font-bold">
                {step}
              </div>
              <h3 className="font-bold text-lg mb-2">{title}</h3>
              <p className="text-slate-400 text-sm leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Features */}
      <div className="max-w-5xl mx-auto px-6 pb-24">
        <h2 className="text-center text-2xl font-bold mb-12 text-white">Everything You Need</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            { icon: MapPin, title: 'Multi-Location Search', desc: 'Monitor up to 5 PennDOT locations simultaneously.' },
            { icon: Clock, title: 'Time Preferences', desc: 'Only rebook within your preferred hours and days of week.' },
            { icon: Zap, title: 'Instant Rebooking', desc: 'Slots get snapped up in seconds — we act the moment one opens.' },
            { icon: Bell, title: 'SMS + Email Alerts', desc: 'Get notified immediately when your appointment improves.' },
            { icon: Shield, title: 'No DMV Login Needed', desc: 'We book using PennDOT\'s public form — no account sharing.' },
            { icon: Target, title: 'Improvement Threshold', desc: 'Set minimum days improvement to avoid unnecessary changes.' },
          ].map(({ icon: Icon, title, desc }) => (
            <div key={title} className="flex gap-4 bg-white/5 border border-white/10 rounded-xl p-4">
              <Icon className="w-5 h-5 text-brand-400 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-sm">{title}</p>
                <p className="text-slate-400 text-xs mt-1 leading-relaxed">{desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <footer className="border-t border-white/10 text-center py-8 text-slate-500 text-sm">
        SlotHawk is not affiliated with PennDOT. Always verify your appointment directly at dot.state.pa.us.
      </footer>
    </div>
  );
}
