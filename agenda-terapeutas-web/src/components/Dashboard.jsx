import { useEffect, useState, useMemo } from 'react';
import { authService } from '../services/authService';
import './Dashboard.css';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

async function apiFetch(path, options = {}) {
  const res = await authService.fetchWithAuth(`${API_URL}${path}`, options);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? `Error ${res.status}`);
  }
  return res.json();
}

export function Dashboard() {
  const [terapeutas,        setTerapeutas]        = useState([]);
  const [citas,             setCitas]             = useState([]);
  const [pacientes,         setPacientes]         = useState([]);
  const [loading,           setLoading]           = useState(true);
  const [error,             setError]             = useState('');
  const [selectedTerapeuta, setSelectedTerapeuta] = useState(null);

  const usuario = authService.getUsuario();

  const loadAll = async (terapeutaId = selectedTerapeuta) => {
    try {
      setLoading(true);
      setError('');

      const params = terapeutaId ? `?terapeuta_id=${terapeutaId}` : '';
      const { terapeutas: ters, citas: cits, pacientes: pacs } =
        await apiFetch(`/dashboard/stats${params}`);

      setTerapeutas(ters);
      setCitas(cits);
      setPacientes(pacs);

      // Si es terapeuta, auto-seleccionar su perfil
      if (usuario?.rol === 'terapeuta' && !terapeutaId) {
        const self = ters.find(t => t.usuario_id === usuario.id);
        if (self) {
          setSelectedTerapeuta(self.id);
          // Recargar con filtro
          const { citas: citasFiltradas } =
            await apiFetch(`/dashboard/stats?terapeuta_id=${self.id}`);
          setCitas(citasFiltradas);
        }
      }
    } catch (err) {
      setError(err.message ?? 'Error al cargar datos');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadAll(); }, []);

  const handleTerapeutaChange = async (id) => {
    setSelectedTerapeuta(id || null);
    await loadAll(id || null);
  };

  // ── Estadísticas calculadas ────────────────────────────────────────
  const stats = useMemo(() => {
    const byEstado = { pendiente: 0, confirmada: 0, cancelada: 0, completada: 0 };
    const pacientesSet = new Set();
    const mesesMap = {};

    citas.forEach(c => {
      const estado = c.estado || 'pendiente';
      byEstado[estado] = (byEstado[estado] || 0) + 1;
      if (c.paciente_id) pacientesSet.add(c.paciente_id);
      const d = new Date(c.fecha_hora);
      if (!Number.isNaN(d.getTime())) {
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        mesesMap[key] = (mesesMap[key] || 0) + 1;
      }
    });

    const now = new Date();
    const months = [];
    for (let i = 5; i >= 0; i--) {
      const m   = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}`;
      months.push({
        key,
        label: m.toLocaleString('es', { month: 'short', year: 'numeric' }),
        value: mesesMap[key] || 0,
      });
    }

    return {
      byEstado,
      pacientesCount: pacientesSet.size,
      months,
      total:       citas.length,
      completadas: byEstado.completada || 0,
      canceladas:  byEstado.cancelada  || 0,
    };
  }, [citas]);

  // ── Gráfica de pie ─────────────────────────────────────────────────
  function PieChart({ data, size = 160 }) {
    const total = Object.values(data).reduce((s, v) => s + v, 0) || 1;
    const colors = {
      pendiente:  '#F59E0B',
      confirmada: '#0EA5A4',
      cancelada:  '#EF4444',
      completada: '#10B981',
    };
    let angle = 0;
    const cx = size / 2, cy = size / 2, r = size / 2 - 8;

    return (
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {Object.entries(data).map(([key, value]) => {
          const slice = (value / total) * 2 * Math.PI;
          const x1 = cx + r * Math.cos(angle);
          const y1 = cy + r * Math.sin(angle);
          angle += slice;
          const x2 = cx + r * Math.cos(angle);
          const y2 = cy + r * Math.sin(angle);
          const largeArc = slice > Math.PI ? 1 : 0;
          const d = `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`;
          return (
            <path key={key} d={d} fill={colors[key] ?? '#ccc'} stroke="#fff" strokeWidth={1} />
          );
        })}
        <circle cx={cx} cy={cy} r={r - 18} fill="#fff" />
        <text x={cx} y={cy} textAnchor="middle" dominantBaseline="middle"
          style={{ fontSize: 13, fontWeight: 700, fill: '#1f2937' }}>
          {stats.total}
        </text>
      </svg>
    );
  }

  // ── Gráfica de barras ──────────────────────────────────────────────
  function BarsChart({ months }) {
    const max = Math.max(...months.map(m => m.value), 1);
    return (
      <div style={{
        display: 'flex', gap: 8, alignItems: 'flex-end',
        height: 140, padding: '0 4px',
      }}>
        {months.map(month => (
          <div key={month.key} style={{
            flex: 1, display: 'flex', flexDirection: 'column',
            alignItems: 'center', gap: 6, height: '100%', justifyContent: 'flex-end',
          }}>
            <span style={{ fontSize: 11, color: '#6b7280' }}>{month.value || ''}</span>
            <div style={{
              width: '100%',
              height: `${Math.max((month.value / max) * 100, month.value > 0 ? 4 : 0)}%`,
              background: 'linear-gradient(180deg, #6EE7B7, #34D399)',
              borderRadius: '6px 6px 0 0',
              transition: 'height .3s ease',
              minHeight: month.value > 0 ? 4 : 0,
            }} title={`${month.value} citas`} />
            <div style={{ fontSize: 11, color: '#6b7280', whiteSpace: 'nowrap' }}>
              {month.label}
            </div>
          </div>
        ))}
      </div>
    );
  }

  const therapist     = terapeutas.find(t => t.id === selectedTerapeuta);

  if (loading) return (
    <div style={{ padding: '2rem', color: '#888', fontSize: 14 }}>Cargando panel…</div>
  );

  return (
    <div className="dashboard-container">

      {/* ── Header ─────────────────────────────────────────────────── */}
      <div className="dashboard-header">
        <div>
          <h2>Panel de desempeño</h2>
          <p style={{ margin: '4px 0 0', color: '#6b7280', fontSize: 13 }}>
            {usuario?.rol === 'terapeuta'
              ? 'Métricas para tu perfil'
              : 'Resumen por terapeuta'}
          </p>
        </div>
        <div className="dashboard-actions">
          {usuario?.rol === 'admin' && (
            <select
              value={selectedTerapeuta || ''}
              onChange={e => handleTerapeutaChange(e.target.value)}
              style={{
                padding: '8px 12px', borderRadius: 8,
                border: '1px solid #e5e7eb', fontSize: 13,
                minWidth: 180, background: 'white',
              }}
            >
              <option value="">Todos los terapeutas</option>
              {terapeutas.map(t => (
                <option key={t.id} value={t.id}>{t.nombre}</option>
              ))}
            </select>
          )}
          <button className="btn-refresh" onClick={() => loadAll()}>
            Actualizar
          </button>
        </div>
      </div>

      {error && <div className="dashboard-error">{error}</div>}

      {/* ── Stats rápidas ───────────────────────────────────────────── */}
      <div className="dashboard-stats">
        {[
          { label: 'Citas totales',    value: stats.total           },
          { label: 'Pacientes únicos', value: stats.pacientesCount  },
          { label: 'Completadas',      value: stats.completadas     },
          { label: 'Canceladas',       value: stats.canceladas      },
          { label: 'Terapeutas',       value: terapeutas.length     },
        ].map(s => (
          <div key={s.label} className="stat-card">
            <div className="stat-card-label">{s.label}</div>
            <div className="stat-card-value">{s.value}</div>
          </div>
        ))}
      </div>

      {/* ── Perfil del terapeuta seleccionado ───────────────────────── */}
      {therapist && (
        <div className="dashboard-profile-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{
              width: 44, height: 44, borderRadius: '50%',
              background: '#E1F5EE', color: '#0F6E56',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 18, fontWeight: 700, flexShrink: 0,
            }}>
              {therapist.nombre.charAt(0).toUpperCase()}
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: 15 }}>{therapist.nombre}</h3>
              <p style={{ margin: '2px 0 0', color: '#6b7280', fontSize: 13 }}>
                {therapist.especialidad || 'Sin especialidad'} · {therapist.telefono || 'Sin teléfono'}
              </p>
              <p style={{ margin: '2px 0 0', color: '#6b7280', fontSize: 13 }}>
                {therapist.usuario_email || therapist.email || 'Sin email'}
              </p>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <span className={`status-pill ${therapist.activo ? '' : 'inactive'}`}>
              {therapist.activo ? 'Activo' : 'Inactivo'}
            </span>
            <span className="status-pill">
              {therapist.horarios?.length ?? 0} horarios
            </span>
          </div>
        </div>
      )}

      {/* ── Gráficas ────────────────────────────────────────────────── */}
      <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>

        <section className="table-section" style={{ flex: '1 1 300px', padding: 20 }}>
          <h3 style={{ marginBottom: 16, fontSize: 14, fontWeight: 600 }}>
            Distribución de estados
          </h3>
          <div style={{ display: 'flex', gap: 20, alignItems: 'center', flexWrap: 'wrap' }}>
            <PieChart data={stats.byEstado} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {Object.entries(stats.byEstado).map(([key, value]) => {
                const colors = {
                  pendiente: '#F59E0B', confirmada: '#0EA5A4',
                  cancelada: '#EF4444', completada: '#10B981',
                };
                return (
                  <div key={key} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <span style={{
                      width: 10, height: 10, borderRadius: 2,
                      background: colors[key] ?? '#ccc', flexShrink: 0,
                    }} />
                    <span style={{
                      width: 84, fontSize: 13, textTransform: 'capitalize', color: '#374151',
                    }}>
                      {key}
                    </span>
                    <span style={{ fontWeight: 600, fontSize: 13 }}>{value}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <section className="table-section" style={{ flex: '2 1 400px', padding: 20 }}>
          <h3 style={{ marginBottom: 16, fontSize: 14, fontWeight: 600 }}>
            Citas últimos 6 meses
          </h3>
          <BarsChart months={stats.months} />
        </section>

      </div>

      {/* ── Lista de terapeutas (solo admin sin filtro) ──────────────── */}
      {usuario?.rol === 'admin' && !selectedTerapeuta && (
        <section className="table-section" style={{ padding: 20, marginTop: 20 }}>
          <h3 style={{ marginBottom: 16, fontSize: 14, fontWeight: 600 }}>
            Terapeutas ({terapeutas.length})
          </h3>
          <table className="data-table">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Especialidad</th>
                <th>Email</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {terapeutas.map(t => (
                <tr key={t.id}>
                  <td style={{ fontWeight: 500 }}>{t.nombre}</td>
                  <td style={{ color: '#6b7280' }}>{t.especialidad || '—'}</td>
                  <td style={{ color: '#6b7280' }}>{t.usuario_email || t.email || '—'}</td>
                  <td>
                    <span style={{
                      fontSize: 11, padding: '2px 8px', borderRadius: 6,
                      background: t.activo ? '#E1F5EE' : '#F1EFE8',
                      color:      t.activo ? '#0F6E56' : '#888780',
                    }}>
                      {t.activo ? 'Activo' : 'Inactivo'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

    </div>
  );
}