import { useState, useEffect, useCallback } from 'react';
import { pacientesService } from '../../services/pacientesService';
import './MisPacientes.css';

export function MisPacientes({ terapeutaId, onSelectPaciente }) {
  const [pacientes, setPacientes] = useState([]);
  const [citas,     setCitas]     = useState([]);
  const [busqueda,  setBusqueda]  = useState('');
  const [loading,   setLoading]   = useState(true);
  const [error,     setError]     = useState('');

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const { pacientes: lista }    = await pacientesService.porTerapeuta(terapeutaId);
const { citas: todasCitas }   = await pacientesService.citasPorTerapeuta(terapeutaId)
      setPacientes(lista);
      setCitas(todasCitas);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [terapeutaId]);

  useEffect(() => { load(); }, [load]);

  const filtrados = pacientes.filter(p =>
    p.nombre.toLowerCase().includes(busqueda.toLowerCase()) ||
    (p.email    ?? '').toLowerCase().includes(busqueda.toLowerCase()) ||
    (p.telefono ?? '').includes(busqueda)
  );

  // Stats por paciente
  const statsMap = {};
  citas.forEach(c => {
    if (!statsMap[c.paciente_id]) {
      statsMap[c.paciente_id] = { total: 0, completadas: 0, ultima: null, proxima: null };
    }
    const s   = statsMap[c.paciente_id];
    const fh  = new Date(c.fecha_hora);
    const now = new Date();
    s.total++;
    if (c.estado === 'completada') s.completadas++;
    if (fh < now && (!s.ultima || fh > new Date(s.ultima))) s.ultima = c.fecha_hora;
    if (fh > now && c.estado !== 'cancelada' && (!s.proxima || fh < new Date(s.proxima))) s.proxima = c.fecha_hora;
  });

  if (loading) return <div className="mp-loading">Cargando pacientes…</div>;
  if (error)   return <div className="mp-error">{error}</div>;

  return (
    <div className="mp-wrapper">
      <div className="mp-header">
        <h2>Mis pacientes <span className="mp-count">({pacientes.length})</span></h2>
        <input
          type="search"
          className="mp-search"
          placeholder="Buscar por nombre, email o teléfono…"
          value={busqueda}
          onChange={e => setBusqueda(e.target.value)}
        />
      </div>

      {filtrados.length === 0 ? (
        <p className="mp-empty">
          {busqueda ? 'Sin resultados.' : 'No tienes pacientes asignados aún.'}
        </p>
      ) : (
        <div className="mp-grid">
          {filtrados.map(p => {
            const s = statsMap[p.id] ?? { total: 0, completadas: 0, ultima: null, proxima: null };
            return (
              <button
                key={p.id}
                className="mp-card"
                onClick={() => onSelectPaciente?.(p.id)}
              >
                {/* Avatar */}
                <div className="mp-avatar">
                  {p.nombre.charAt(0).toUpperCase()}
                </div>

                {/* Info principal */}
                <div className="mp-info">
                  <span className="mp-nombre">{p.nombre}</span>
                  <span className="mp-sub">{p.email    || '—'}</span>
                  <span className="mp-sub">{p.telefono || '—'}</span>
                  {p.fecha_nacimiento && (
                    <span className="mp-sub">
                      Nac. {new Date(p.fecha_nacimiento).toLocaleDateString('es-MX', {
                        day: '2-digit', month: 'short', year: 'numeric',
                      })}
                    </span>
                  )}
                </div>

                {/* Stats */}
                <div className="mp-stats">
                  <div className="mp-stat">
                    <span className="mp-stat-num">{s.total}</span>
                    <span className="mp-stat-label">citas</span>
                  </div>
                  <div className="mp-stat">
                    <span className="mp-stat-num">{s.completadas}</span>
                    <span className="mp-stat-label">completadas</span>
                  </div>
                </div>

                {/* Última / próxima */}
                <div className="mp-fechas">
                  {s.ultima && (
                    <span className="mp-fecha-tag mp-ultima">
                      Última: {new Date(s.ultima).toLocaleDateString('es-MX', {
                        day: '2-digit', month: 'short',
                      })}
                    </span>
                  )}
                  {s.proxima && (
                    <span className="mp-fecha-tag mp-proxima">
                      Próxima: {new Date(s.proxima).toLocaleDateString('es-MX', {
                        day: '2-digit', month: 'short',
                      })}
                    </span>
                  )}
                </div>

                <span className="mp-arrow">›</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}