import { useEffect, useState } from 'react';
import { db } from './db/db';
import { seedDatabase } from './db/seeds';
import { Dashboard } from './components/Dashboard';
import { CalendarView } from './components/calendar/CalendarView';
import { PacientesList } from './components/pacientes/PacientesList';
import { ExpedienteView } from './components/pacientes/ExpedienteView';
import { TerapeutasList } from './components/terapeutas/TerapeutasList';
import { TerapeutaDetalle } from './components/terapeutas/TerapeutaDetalle';
import './App.css';

function App() {
  const [nombre, setNombre] = useState('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('pacientes');
  const [selectedPacienteId, setSelectedPacienteId] = useState(null);
  const [selectedTerapeutaId, setSelectedTerapeutaId] = useState(null);
  const [refreshPacientes, setRefreshPacientes] = useState(0);

  useEffect(() => {
    seedDatabase();
  }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError(''); setStatus('');
    const nombreTrim = nombre.trim();
    if (!nombreTrim) { setError('El nombre es obligatorio'); return; }

    try {
      const now = new Date().toISOString();
      await db.pacientes.add({
        id: crypto.randomUUID(),
        nombre: nombreTrim,
        email: '',
        telefono: '',
        fecha_nacimiento: null,
        notas_generales: '',
        usuario_id: null,
        created_at: now,
        updated_at: now,
        deleted_at: null,
        sync_status: 'local',
      });
      setNombre('');
      setStatus('Paciente guardado');
      setRefreshPacientes((prev) => prev + 1);
    } catch (err) {
      setError('Error al guardar el paciente');
    }
  };

  return (
    <main className="app-container">
      <header className="app-header">
        <h1>Agenda Terapeutas</h1>
        <nav className="app-nav">
          <button 
            className={`nav-btn ${activeTab === 'pacientes' ? 'active' : ''}`}
            onClick={() => setActiveTab('pacientes')}>
            Pacientes
          </button>
          <button 
            className={`nav-btn ${activeTab === 'calendario' ? 'active' : ''}`}
            onClick={() => setActiveTab('calendario')}>
            Calendario
          </button>
          <button 
            className={`nav-btn ${activeTab === 'terapeutas' ? 'active' : ''}`}
            onClick={() => setActiveTab('terapeutas')}>
            Terapeutas
          </button>
          <button 
            className={`nav-btn ${activeTab === 'panel' ? 'active' : ''}`}
            onClick={() => setActiveTab('panel')}>
            Panel
          </button>
        </nav>
      </header>

     {activeTab === 'pacientes' && (
  <div className="pacientes-layout">

    <section className="form-section paciente-form-card">
      <h2>Nuevo paciente</h2>

      <form onSubmit={handleSubmit}>
        <input
          type="text"
          value={nombre}
          onChange={e => setNombre(e.target.value)}
          placeholder="Nombre del paciente"
        />

        <button type="submit">
          Guardar paciente
        </button>
      </form>

      {status && (
        <p className="status success">
          {status}
        </p>
      )}

      {error && (
        <p className="status error">
          {error}
        </p>
      )}
    </section>

    <section className="paciente-list-area">
      {selectedPacienteId ? (
        <ExpedienteView
          pacienteId={selectedPacienteId}
          onBack={() => setSelectedPacienteId(null)}
        />
      ) : (
        <PacientesList
          refreshKey={refreshPacientes}
          onSelectPaciente={setSelectedPacienteId}
        />
      )}
    </section>

  </div>
)}

      {activeTab === 'calendario' && (
        <CalendarView />
      )}

      {activeTab === 'terapeutas' && (
        selectedTerapeutaId ? (
          <TerapeutaDetalle
            terapeutaId={selectedTerapeutaId}
            onBack={() => setSelectedTerapeutaId(null)}
          />
        ) : (
          <TerapeutasList onSelectTerapeuta={setSelectedTerapeutaId} />
        )
      )}

      {activeTab === 'panel' && (
        <Dashboard />
      )}
    </main>
  );
}

export default App;