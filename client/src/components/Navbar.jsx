import { ListChecks, LogOut, CalendarDays } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/login');
  }

  const today = new Date().toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  return (
    <header className="navbar">
      <Link to="/" className="brand">
        <span className="brand-mark" aria-hidden="true">
          <ListChecks size={23} strokeWidth={2.6} />
        </span>{' '}
        Shortlist
      </Link>
      <div className="nav-right">
        <span className="nav-date">
          <CalendarDays size={16} /> {today}
        </span>
        {user && (
          <>
            <span className="nav-user">{user.name}</span>
            <button
              type="button"
              className="btn btn-nav"
              aria-label="Log out"
              title="Log out"
              onClick={handleLogout}
            >
              <LogOut size={17} />
            </button>
          </>
        )}
      </div>
    </header>
  );
}
