import { useAuth } from '../context/AuthContext';
import { authService } from '../services/authService';
import { useNavigate } from 'react-router-dom';
import './Navbar.css';

export function Navbar({ activeTab, availableTabs, TAB_LABELS, onNavClick }) {
  const { usuario, permisos } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await authService.logout();
    navigate('/login');
  };

  return (
    <header className="navbar-container">
      {/* Primera fila: Titulo */}
      <div className="navbar-title-row">
        <div className="navbar-title">
          <h1>Agenda Terapeutas</h1>
        </div>
      </div>

      {/* Segunda fila: Navegación + Usuario */}
      <div className="navbar-nav-row">
        <nav className="navbar-nav">
          {availableTabs.map(tab => (
            <button
              key={tab}
              className={`navbar-btn ${activeTab === tab ? 'active' : ''}`}
              onClick={() => onNavClick(tab)}
            >
              {TAB_LABELS[tab]}
            </button>
          ))}
        </nav>

        <div className="navbar-user-section">
          {usuario && (
            <span className="navbar-user-email">
              {usuario.email}
              <span
                style={{
                  marginLeft: '0.4rem',
                  fontSize: 11,
                  padding: '2px 6px',
                  borderRadius: 8,
                  background: permisos.esAdmin ? '#E1F5EE' : '#EEEDFE',
                  color: permisos.esAdmin ? '#0F6E56' : '#534AB7',
                }}
              >
                {permisos.esAdmin ? 'Admin' : 'Terapeuta'}
              </span>
            </span>
          )}
          <button className="navbar-logout-btn" onClick={handleLogout}>
            Cerrar sesión
          </button>
        </div>
      </div>
    </header>
  );
}
