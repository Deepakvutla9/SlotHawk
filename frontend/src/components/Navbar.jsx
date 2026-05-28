import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { LayoutDashboard, Settings, History, LogOut, Target } from 'lucide-react';

export default function Navbar() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  const navItem = 'flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors';
  const active = 'bg-brand-50 text-brand-700';
  const inactive = 'text-slate-600 hover:bg-slate-100';

  return (
    <header className="bg-white border-b border-slate-100 sticky top-0 z-40">
      <nav className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
        <Link to={user ? '/dashboard' : '/'} className="flex items-center gap-2 font-bold text-lg text-brand-700">
          <Target className="w-6 h-6" />
          SlotHawk
        </Link>

        {user && (
          <div className="flex items-center gap-1">
            <NavLink to="/dashboard" className={({ isActive }) => `${navItem} ${isActive ? active : inactive}`}>
              <LayoutDashboard className="w-4 h-4" />
              <span className="hidden sm:inline">Dashboard</span>
            </NavLink>
            <NavLink to="/preferences" className={({ isActive }) => `${navItem} ${isActive ? active : inactive}`}>
              <Settings className="w-4 h-4" />
              <span className="hidden sm:inline">Preferences</span>
            </NavLink>
            <NavLink to="/history" className={({ isActive }) => `${navItem} ${isActive ? active : inactive}`}>
              <History className="w-4 h-4" />
              <span className="hidden sm:inline">History</span>
            </NavLink>
            <button onClick={handleSignOut} className={`${navItem} ${inactive} ml-2`}>
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        )}
      </nav>
    </header>
  );
}
