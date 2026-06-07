import { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { authService } from './services/authService';
import { Dashboard } from './components/Dashboard';
import { CalendarView } from './components/calendar/CalendarView';
import { PacientesList } from './components/pacientes/PacientesList';
import { ExpedienteView } from './components/pacientes/ExpedienteView';
import { TerapeutasList } from './components/terapeutas/TerapeutasList';
import { TerapeutaDetalle } from './components/terapeutas/TerapeutaDetalle';
import { TerapeutaPortal } from './components/terapeutas/TerapeutaPortal';
import { Login }    from './components/auth/Login';
import { Register } from './components/auth/Register';
import { AuthProvider, useAuth } from './context/AuthContext';
import { NuevoPacienteForm } from './components/pacientes/NuevoPacienteForm';
import { pacientesService } from './services/pacientesService';
import './App.css';

function AppContent() {
  const { permisos, usuario } = useAuth();

  const defaultTab = permisos.esAdmin ? 'pacientes' : 'portal';

  const [status,              setStatus]             = useState('');
  const [error,               setError]              = useState('');
  const [activeTab,           setActiveTab]          = useState(defaultTab);
  const [selectedPacienteId,  setSelectedPacienteId] = useState(null);
  const [selectedTerapeutaId, setSelectedTerapeutaId]= useState(null);
  const [refreshPacientes,    setRefreshPacientes]   = useState(0);
  const navigate = useNavigate();

  const availableTabs = permisos.esAdmin
    ? ['pacientes', 'calendario', 'terapeutas', 'panel', 'dashboard']
    : permisos.esTerapeuta
      ? ['portal', 'dashboard']
      : ['portal'];

  const TAB_LABELS = {
    pacientes:  'Pacientes',
    calendario: 'Calendario',
    terapeutas: 'Terapeutas',
    panel:      'Panel',
    portal:     'Mi Portal',
    dashboard:  'Dashboard',
  };

  useEffect(() => {
    if (!availableTabs.includes(activeTab)) {
      setActiveTab(availableTabs[0]);
      setSelectedPacienteId(null);
      setSelectedTerapeutaId(null);
    }
  }, [permisos]);

  const handleLogout = async () => {
    await authService.logout();
    navigate('/login');
  };

  const handleNavClick = (tab) => {
    setActiveTab(tab);
    setSelectedPacienteId(null);
    setSelectedTerapeutaId(null);
  };

  return (
    <main className="app-container">

      {/* ── Header barra ────────────────────────────────────────────── */}
      <header className="app-header">
        <div className="header-left">
          <h1>Agenda Terapeutas</h1>
        </div>

        <nav className="app-nav">
          {availableTabs.map(tab => (
            <button
              key={tab}
              className={`nav-btn ${activeTab === tab ? 'active' : ''}`}
              onClick={() => handleNavClick(tab)}
            >
              {TAB_LABELS[tab]}
            </button>
          ))}
        </nav>

        <div className="header-right">
          {usuario && (
            <span className="user-email">
              {usuario.email}
              <span style={{
                marginLeft: '0.4rem',
                fontSize: 11,
                padding: '2px 6px',
                borderRadius: 8,
                background: permisos.esAdmin ? '#E1F5EE' : '#EEEDFE',
                color:      permisos.esAdmin ? '#0F6E56' : '#534AB7',
              }}>
                {permisos.esAdmin ? 'Admin' : 'Terapeuta'}
              </span>
            </span>
          )}
          <button className="logout-btn" onClick={handleLogout}>
            Cerrar sesión
          </button>
        </div>
      </header>

      {/* ── Contenido principal ─────────────────────────────────────── */}
      <div className="app-main">

        {/* Pacientes */}
        {activeTab === 'pacientes' && permisos.esAdmin && (
          <div className="pacientes-layout">
            <section className="form-section paciente-form-card">
              <NuevoPacienteForm
                onCreado={() => setRefreshPacientes(p => p + 1)}
              />
            </section>
            <section className="paciente-list-area">
              {selectedPacienteId
                ? <ExpedienteView
                    pacienteId={selectedPacienteId}
                    onBack={() => setSelectedPacienteId(null)} />
                : <PacientesList
                    refreshKey={refreshPacientes}
                    onSelectPaciente={setSelectedPacienteId} />
              }
            </section>
          </div>
        )}

        {/* Calendario */}
        {activeTab === 'calendario' && permisos.esAdmin && (
          <CalendarView />
        )}

        {/* Terapeutas */}
        {activeTab === 'terapeutas' && permisos.esAdmin && (
          selectedTerapeutaId
            ? <TerapeutaDetalle
                terapeutaId={selectedTerapeutaId}
                onBack={() => setSelectedTerapeutaId(null)} />
            : <TerapeutasList onSelectTerapeuta={setSelectedTerapeutaId} />
        )}

        {/* Panel / Dashboard */}
        {activeTab === 'panel' && permisos.esAdmin && (
          <Dashboard />
        )}

        {/* Dashboard (accesible también por terapeutas) */}
        {activeTab === 'dashboard' && permisos.verDashboard && (
          <Dashboard />
        )}

        {/* Portal terapeuta */}
        {activeTab === 'portal' && permisos.esTerapeuta && (
          <TerapeutaPortal />
        )}

      </div>
    </main>
  );
}

// ── Auth guard ────────────────────────────────────────────────────────
function App() {
  const [authState, setAuthState] = useState('checking');

  useEffect(() => {
    const check = async () => {
      const usuario = authService.getUsuario();
      if (!usuario) { setAuthState('out'); return; }
      try {
        await authService.refresh();
        setAuthState('ok');
      } catch {
        setAuthState('out');
      }
    };
    check();
  }, []);

  useEffect(() => {
    const onLogin  = () => setAuthState('ok');
    const onLogout = () => setAuthState('out');
    window.addEventListener('auth:login',  onLogin);
    window.addEventListener('auth:logout', onLogout);
    return () => {
      window.removeEventListener('auth:login',  onLogin);
      window.removeEventListener('auth:logout', onLogout);
    };
  }, []);

  if (authState === 'checking') {
    return (
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        height: '100vh', fontSize: '15px', color: '#888',
      }}>
        Cargando...
      </div>
    );
  }

  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route
            path="/login"
            element={authState === 'ok'
              ? <Navigate to="/" replace />
              : <Login onLogin={() => setAuthState('ok')} />}
          />
          <Route path="/register" element={<Register />} />
          <Route
            path="/*"
            element={authState === 'ok'
              ? <AppContent />
              : <Navigate to="/login" replace />}
          />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;