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
    day: 'numeric', month: 'short', year: 'numeric',
  });

  return (
    <header className="navbar">
      <Link to="/" className="brand">
        <span className="brand-mark" aria-hidden="true">≡</span> Shortlist
      </Link>
      <div className="nav-right">
        <span className="nav-date">{today}</span>
        {user && (
          <>
            <span className="nav-user">{user.name}</span>
            <button type="button" className="btn btn-nav" onClick={handleLogout}>Logout</button>
          </>
        )}
      </div>
    </header>
  );
}
