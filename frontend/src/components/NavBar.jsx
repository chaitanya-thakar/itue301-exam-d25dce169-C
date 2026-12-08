import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function NavBar() {
  const { user, role, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/');
  }

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <Link to="/" className="brand" aria-label="MediSlot home">
          <span className="brand-mark" aria-hidden="true">+</span>
          <span>
            <span className="brand-name">MediSlot</span>
            <span className="brand-tag">CLINIC • CARE • CLARITY</span>
          </span>
        </Link>
        <nav className="nav-links" aria-label="Main">
          {user ? (
            <>
              {role !== 'doctor' && (
                <>
                  <NavLink to="/book" className={({ isActive }) => (isActive ? 'active' : '')}>
                    Book
                  </NavLink>
                  <NavLink
                    to="/my-appointments"
                    className={({ isActive }) => (isActive ? 'active' : '')}
                  >
                    My visits
                  </NavLink>
                </>
              )}
              {role === 'doctor' && (
                <NavLink to="/doctor" className={({ isActive }) => (isActive ? 'active' : '')}>
                  Doctor Panel
                </NavLink>
              )}
              <span className="nav-user">{user.name ? user.name.split(' ')[0] : ''}</span>
              <button type="button" className="btn ghost" onClick={handleLogout}>
                Logout
              </button>
            </>
          ) : (
            <a
              href="#auth"
              className="btn btn-pill"
              style={{
                background: '#fff',
                color: '#04201c',
                fontWeight: 800,
                fontSize: 14,
                textDecoration: 'none',
                padding: '8px 16px',
                boxShadow: '0 2px 8px rgba(0,0,0,.2)',
              }}
            >
              Login
            </a>
          )}
        </nav>
      </div>
    </header>
  );
}
