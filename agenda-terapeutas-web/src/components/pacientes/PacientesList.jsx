import { useState, useEffect } from 'react';
import { db } from '../../db/db';
import './PacientesList.css';
import { pacientesService } from '../../services/pacientesService';

export function PacientesList({ refreshKey = 0, onSelectPaciente }) {
  const [pacientes,  setPacientes]  = useState([]);
  const [busqueda,   setBusqueda]   = useState('');
  const [loading,    setLoading]    = useState(true);

useEffect(() => {
  setLoading(true);
  pacientesService.listar()
    .then(({ pacientes }) => {
      pacientes.sort((a, b) => a.nombre.localeCompare(b.nombre));
      setPacientes(pacientes);
    })
    .catch(err => console.error(err))
    .finally(() => setLoading(false));
}, [refreshKey]);

  const filtrados = pacientes.filter(p =>
    p.nombre.toLowerCase().includes(busqueda.toLowerCase()) ||
    (p.email  ?? '').toLowerCase().includes(busqueda.toLowerCase()) ||
    (p.telefono ?? '').includes(busqueda)
  );

  return (
    <div className="pacientes-wrapper">
      <div className="pacientes-header">
        <h2>Pacientes</h2>
        <input
          type="search"
          placeholder="Buscar por nombre, email o teléfono…"
          value={busqueda}
          onChange={e => setBusqueda(e.target.value)}
          className="pacientes-search"
        />
      </div>

      {loading ? (
        <p className="pacientes-empty">Cargando…</p>
      ) : filtrados.length === 0 ? (
        <p className="pacientes-empty">
          {busqueda ? 'Sin resultados.' : 'No hay pacientes registrados.'}
        </p>
      ) : (
        <div className="pacientes-grid">
          {filtrados.map(p => (
            <button
              key={p.id}
              className="paciente-card"
              onClick={() => onSelectPaciente(p.id)}
            >
              <div className="paciente-avatar">
                {p.nombre.charAt(0).toUpperCase()}
              </div>
              <div className="paciente-info">
                <span className="paciente-nombre">{p.nombre}</span>
                <span className="paciente-sub">{p.email || '—'}</span>
                <span className="paciente-sub">{p.telefono || '—'}</span>
              </div>
              <span className="paciente-arrow">›</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}