import { useEffect, useState } from 'react';
import { db } from '../db/db';
import './Dashboard.css';

export function Dashboard() {
  const [data, setData]       = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState('');

  const loadAll = async () => {
    try {
      setLoading(true); setError('');
      const [usuarios, terapeutas, pacientes,
             horarios, citas, visitas,
             notas, syncQueue] = await Promise.all([
        db.usuarios.toArray(),
        db.terapeutas.toArray(),
        db.pacientes.toArray(),
        db.horarios.toArray(),
        db.citas.toArray(),
        db.visitas.toArray(),
        db.expediente_notas.toArray(),
        db.syncQueue.toArray(),
      ]);
      setData({ usuarios, terapeutas, pacientes,
                horarios, citas, visitas, notas, syncQueue });
    } catch (err) {
      setError('Error al cargar datos');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadAll(); }, []);

  const clearAll = async () => {
    if (!confirm('¿Eliminar todos los datos?')) return;
    await Promise.all([
      db.usuarios.clear(), db.terapeutas.clear(),
      db.pacientes.clear(), db.horarios.clear(),
      db.citas.clear(), db.visitas.clear(),
      db.expediente_notas.clear(), db.syncQueue.clear(),
    ]);
    loadAll();
  };

  if (loading) return <div>Cargando...</div>;

  const tables = [
    { key: 'usuarios',    label: 'Usuarios',    cols: ['id','email','rol'] },
    { key: 'terapeutas',  label: 'Terapeutas',  cols: ['id','nombre','especialidad','activo'] },
    { key: 'pacientes',   label: 'Pacientes',   cols: ['id','nombre','email','telefono'] },
    { key: 'horarios',    label: 'Horarios',    cols: ['id','terapeuta_id','dia_semana','hora_inicio','hora_fin'] },
    { key: 'citas',       label: 'Citas',       cols: ['id','paciente_id','terapeuta_id','fecha_hora','estado','tipo'] },
    { key: 'visitas',     label: 'Visitas',     cols: ['id','cita_id','paciente_id','fecha_hora'] },
    { key: 'notas',       label: 'Expediente',  cols: ['id','paciente_id','contenido','fecha'] },
    { key: 'syncQueue',   label: 'Sync queue',  cols: ['id','entity','operation','status','intentos'] },
  ];

  return (
    <div className="dashboard-container">
      <div className="dashboard-header">
        <h2>Panel — IndexedDB</h2>
        <div className="dashboard-actions">
          <button className="btn-refresh" onClick={loadAll}>Actualizar</button>
          <button className="btn-danger"  onClick={clearAll}>Limpiar todo</button>
        </div>
      </div>
      {error && <div className="dashboard-error">{error}</div>}

      <div className="dashboard-tables">
        {tables.map(({ key, label, cols }) => {
          const rows = data[key] ?? [];
          return (
            <section key={key} className="table-section">
              <h3>{label} ({rows.length})</h3>
              {rows.length === 0
                ? <p className="empty-table">Sin registros</p>
                : <table className="data-table">
                    <thead>
                      <tr>{cols.map(c => <th key={c}>{c}</th>)}</tr>
                    </thead>
                    <tbody>
                      {rows.map(row => (
                        <tr key={row.id}>
                          {cols.map(c => (
                            <td key={c} className={
                              c === 'id' || c.endsWith('_id')
                                ? 'cell-monospace' : ''}>
                              {c === 'id' || c.endsWith('_id')
                                ? String(row[c] ?? '').substring(0, 8) + '…'
                                : String(row[c] ?? '—')}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
              }
            </section>
          );
        })}
      </div>
    </div>
  );
}