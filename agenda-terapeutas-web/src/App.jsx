import { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { authService } from './services/authService';
import { seedDatabase } from './db/seeds';
import { Dashboard } from './components/Dashboard';
import { CalendarView } from './components/calendar/CalendarView';
import { PacientesList } from './components/pacientes/PacientesList';
import { ExpedienteView } from './components/pacientes/ExpedienteView';
import { TerapeutasList } from './components/terapeutas/TerapeutasList';
import { TerapeutaDetalle } from './components/terapeutas/TerapeutaDetalle';
import { Login }    from './components/auth/Login';
import { Register } from './components/auth/Register';
import { pacientesService } from './services/pacientesService';
import './App.css';

function AppContent() {
  const [form, setForm] = useState({
    nombre: '',
    email: '',
    telefono: '',
    fecha_nacimiento: '',
    notas_generales: '',
    deleted_at: '',
  });
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('pacientes');
  const [selectedPacienteId, setSelectedPacienteId] = useState(null);
  const [selectedTerapeutaId, setSelectedTerapeutaId] = useState(null);
  const [refreshPacientes, setRefreshPacientes] = useState(0);
  const [usuario, setUsuario] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    seedDatabase();
    setUsuario(authService.getUsuario());
  }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError(''); setStatus('');
    const nombreTrim = form.nombre.trim();
    if (!nombreTrim) { setError('El nombre es obligatorio'); return; }

    const payload = {
      nombre: nombreTrim,
      email: form.email.trim() || null,
      telefono: form.telefono.trim() || null,
      fecha_nacimiento: form.fecha_nacimiento || null,
      notas_generales: form.notas_generales.trim() || null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    if (form.deleted_at.trim()) {
      payload.deleted_at = form.deleted_at.trim();
    }

    try {
      await pacientesService.crear(payload);
      setForm({
        nombre: '',
        email: '',
        telefono: '',
        fecha_nacimiento: '',
        notas_generales: '',
        deleted_at: '',
      });
      setStatus('Paciente guardado');
      setRefreshPacientes(p => p + 1);
    } catch (e) {
      setError(e.message ?? 'Error al guardar el paciente');
    }
  };
  const handleLogout = async () => {
    await authService.logout();
    navigate('/login');
  };

  return (
    <main className="app-container">
      <header className="app-header">
        <div className="header-left"><h1>Agenda Terapeutas</h1></div>
        <nav className="app-nav">
          {['pacientes','calendario','terapeutas','panel'].map(tab => (
            <button key={tab}
              className={`nav-btn ${activeTab === tab ? 'active' : ''}`}
              onClick={() => { setActiveTab(tab); setSelectedPacienteId(null); setSelectedTerapeutaId(null); }}>
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </button>
          ))}
        </nav>
        <div className="header-right">
          {usuario && <span className="user-email">{usuario.email}</span>}
          <button className="logout-btn" onClick={handleLogout}>Cerrar sesión</button>
        </div>
      </header>

      {activeTab === 'pacientes' && (
        <div className="pacientes-layout">
          <section className="form-section paciente-form-card">
            <h2>Nuevo paciente</h2>
            <form onSubmit={handleSubmit}>
              <input type="text" value={form.nombre}
                onChange={e => setForm(f => ({ ...f, nombre: e.target.value }))}
                placeholder="Nombre del paciente"
                required />
              <input type="email" value={form.email}
                onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                placeholder="Email" />
              <input type="tel" value={form.telefono}
                onChange={e => setForm(f => ({ ...f, telefono: e.target.value }))}
                placeholder="Teléfono" />
              <input type="date" value={form.fecha_nacimiento}
                onChange={e => setForm(f => ({ ...f, fecha_nacimiento: e.target.value }))}
                placeholder="Fecha de nacimiento" />
              <textarea value={form.notas_generales}
                onChange={e => setForm(f => ({ ...f, notas_generales: e.target.value }))}
                placeholder="Notas generales" rows={3} />
              <button type="submit">Guardar paciente</button>
            </form>
            {status && <p className="status success">{status}</p>}
            {error  && <p className="status error">{error}</p>}
          </section>
          <section className="paciente-list-area">
            {selectedPacienteId
              ? <ExpedienteView pacienteId={selectedPacienteId} onBack={() => setSelectedPacienteId(null)} />
              : <PacientesList refreshKey={refreshPacientes} onSelectPaciente={setSelectedPacienteId} />
            }
          </section>
        </div>
      )}
      {activeTab === 'calendario'  && <CalendarView />}
      {activeTab === 'terapeutas'  && (
        selectedTerapeutaId
          ? <TerapeutaDetalle terapeutaId={selectedTerapeutaId} onBack={() => setSelectedTerapeutaId(null)} />
          : <TerapeutasList onSelectTerapeuta={setSelectedTerapeutaId} />
      )}
      {activeTab === 'panel' && <Dashboard />}
    </main>
  );
}

// ── Auth guard a nivel de App — fuera del router ──────────────────────
function App() {
  const [authState, setAuthState] = useState('checking'); // 'checking' | 'ok' | 'out'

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
    const onLogin = () => setAuthState('ok');
    const onLogout = () => setAuthState('out');
    window.addEventListener('auth:login', onLogin);
    window.addEventListener('auth:logout', onLogout);
    return () => {
      window.removeEventListener('auth:login', onLogin);
      window.removeEventListener('auth:logout', onLogout);
    };
  }, []);

  if (authState === 'checking') {
    return <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      height: '100vh', fontSize: '16px', color: '#888'
    }}>Cargando...</div>;
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login"    element={authState === 'ok' ? <Navigate to="/" replace /> : <Login onLogin={() => setAuthState('ok')} />} />
        <Route path="/register" element={<Register />} />
        <Route path="/*"        element={authState === 'ok' ? <AppContent /> : <Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;