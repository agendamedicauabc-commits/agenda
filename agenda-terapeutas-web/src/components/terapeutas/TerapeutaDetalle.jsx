import { useState, useEffect, useCallback } from 'react';
import { authService } from '../../services/authService';
import './TerapeutaDetalle.css';
import { BloqueosTab } from './BloqueosTab';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

async function apiFetch(path, options = {}) {
  const res = await authService.fetchWithAuth(`${API_URL}${path}`, options);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? `Error ${res.status}`);
  }
  return res.json();
}

const DIAS = [
  { value: 1, label: 'Lunes'     },
  { value: 2, label: 'Martes'    },
  { value: 3, label: 'Miércoles' },
  { value: 4, label: 'Jueves'    },
  { value: 5, label: 'Viernes'   },
  { value: 6, label: 'Sábado'    },
  { value: 0, label: 'Domingo'   },
];

const HORAS = Array.from({ length: 29 }, (_, i) => {
  const h = Math.floor(i / 2) + 7;
  const m = i % 2 === 0 ? '00' : '30';
  return `${String(h).padStart(2, '0')}:${m}`;
});

const ESTADO_BADGE = {
  pendiente:  { label: 'Pendiente',  cls: 'cb-pendiente'  },
  confirmada: { label: 'Confirmada', cls: 'cb-confirmada' },
  cancelada:  { label: 'Cancelada',  cls: 'cb-cancelada'  },
  completada: { label: 'Completada', cls: 'cb-completada' },
};

export function TerapeutaDetalle({ terapeutaId, onBack }) {
  const [terapeuta, setTerapeuta] = useState(null);
  const [citas,     setCitas]     = useState([]);
  const [pacMap,    setPacMap]    = useState({});
  const [tab,       setTab]       = useState('datos');
  const [editando,  setEditando]  = useState(false);
  const [form,      setForm]      = useState({});
  const [saving,    setSaving]    = useState(false);
  const [savingHor, setSavingHor] = useState(false);
  const [error,     setError]     = useState('');
  const [horMap,    setHorMap]    = useState({});

  const load = useCallback(async () => {
    setError('');
    try {
      // El endpoint GET /terapeutas/:id ya incluye horarios en el campo `horarios`
      const [{ terapeuta: ter }, { citas: todasCitas }, { pacientes }] = await Promise.all([
        apiFetch(`/terapeutas/${terapeutaId}`),
        apiFetch(`/terapeutas/${terapeutaId}/citas`),
        apiFetch('/pacientes'),
      ]);

      setTerapeuta(ter);
      setForm({
        nombre:       ter.nombre       ?? '',
        email:        ter.email        ?? '',
        especialidad: ter.especialidad ?? '',
        telefono:     ter.telefono     ?? '',
      });

      // Inicializar mapa de horarios desde los que vienen en el terapeuta
      const hors = ter.horarios ?? [];
      const map = {};
      DIAS.forEach(d => {
        const existing = hors.find(h => h.dia_semana === d.value);
        map[d.value] = existing
          ? { activo: existing.activo, hora_inicio: existing.hora_inicio.slice(0, 5), hora_fin: existing.hora_fin.slice(0, 5) }
          : { activo: false, hora_inicio: '09:00', hora_fin: '18:00' };
      });
      setHorMap(map);

      const pMap = {};
      pacientes.forEach(p => { pMap[p.id] = p.nombre; });
      setPacMap(pMap);

      const ahora    = new Date();
      const semanaMs = 7 * 24 * 60 * 60 * 1000;
      setCitas(
        todasCitas
          .filter(c => new Date(c.fecha_hora) >= new Date(ahora - semanaMs))
          .sort((a, b) => new Date(a.fecha_hora) - new Date(b.fecha_hora))
      );
    } catch (e) {
      setError(e.message);
    }
  }, [terapeutaId]);

  useEffect(() => { load(); }, [load]);

  // ── Guardar datos personales ──────────────────────────────────────
  const handleSaveDatos = async () => {
    setSaving(true);
    try {
      await apiFetch(`/terapeutas/${terapeutaId}`, {
        method: 'PATCH',
        body: JSON.stringify(form),
      });
      setEditando(false);
      load();
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  // ── Toggle activo / inactivo ──────────────────────────────────────
  const handleToggleActivo = async () => {
    if (!confirm(`¿${terapeuta.activo ? 'Desactivar' : 'Activar'} a ${terapeuta.nombre}?`)) return;
    try {
      await apiFetch(`/terapeutas/${terapeutaId}`, {
        method: 'PATCH',
        body: JSON.stringify({ activo: !terapeuta.activo }),
      });
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  // ── Guardar horarios ──────────────────────────────────────────────
  const handleSaveHorarios = async () => {
    setSavingHor(true);
    try {
      // PUT /terapeutas/:id/horarios reemplaza todos de una vez
      await apiFetch(`/terapeutas/${terapeutaId}/horarios`, {
        method: 'PUT',
        body: JSON.stringify({
          horarios: DIAS.map(d => ({
            dia_semana:  d.value,
            hora_inicio: horMap[d.value].hora_inicio,
            hora_fin:    horMap[d.value].hora_fin,
            activo:      horMap[d.value].activo,
          })),
        }),
      });
      load();
    } catch (e) {
      setError(e.message);
    } finally {
      setSavingHor(false);
    }
  };

  const updateHor = (dia, field, value) =>
    setHorMap(m => ({ ...m, [dia]: { ...m[dia], [field]: value } }));

  if (!terapeuta) return (
    <div className="td-loading">
      {error ? <span style={{ color: 'red' }}>{error}</span> : 'Cargando…'}
    </div>
  );

  const citasHoy    = citas.filter(c => new Date(c.fecha_hora).toDateString() === new Date().toDateString());
  const citasSemana = citas;
  const diasActivos = Object.values(horMap).filter(h => h.activo).length;

  return (
    <div className="td-wrapper">

      <div className="td-header">
        <button className="td-back" onClick={onBack}>‹ Terapeutas</button>
        <div className="td-title">
          <div className="td-avatar" style={{
            background: terapeuta.activo ? '#E1F5EE' : '#F1EFE8',
            color:      terapeuta.activo ? '#0F6E56' : '#888780',
          }}>
            {terapeuta.nombre.charAt(0).toUpperCase()}
          </div>
          <div>
            <h2>{terapeuta.nombre}</h2>
            <span className="td-sub">{terapeuta.especialidad || '—'}</span>
          </div>
        </div>
        <div className="td-header-actions">
          <button
            className={`btn-toggle-activo ${terapeuta.activo ? 'btn-desactivar' : 'btn-activar'}`}
            onClick={handleToggleActivo}
          >
            {terapeuta.activo ? 'Desactivar' : 'Activar'}
          </button>
          <button className="btn-edit" onClick={() => { setTab('datos'); setEditando(true); }}>
            Editar datos
          </button>
        </div>
      </div>

      {error && <p style={{ color: 'red', padding: '0 1rem' }}>{error}</p>}

      <div className="td-stats">
        <div className="td-stat">
          <span className="td-stat-num">{citasHoy.length}</span>
          <span className="td-stat-label">Citas hoy</span>
        </div>
        <div className="td-stat">
          <span className="td-stat-num">{citasSemana.length}</span>
          <span className="td-stat-label">Esta semana</span>
        </div>
        <div className="td-stat">
          <span className="td-stat-num">{diasActivos}</span>
          <span className="td-stat-label">Días activos</span>
        </div>
        <div className="td-stat">
          <span className={`td-stat-badge ${terapeuta.activo ? 'badge-activo' : 'badge-inactivo'}`}>
            {terapeuta.activo ? 'Activo' : 'Inactivo'}
          </span>
          <span className="td-stat-label">Estado</span>
        </div>
      </div>

      <div className="td-tabs">
        {[
          { id: 'datos',    label: 'Datos personales'          },
          { id: 'horarios', label: 'Horarios'                  },
          { id: 'bloqueos', label: 'Bloqueos'                  },
          { id: 'citas',    label: `Citas (${citasSemana.length})` },
        ].map(t => (
          <button key={t.id}
            className={`td-tab ${tab === t.id ? 'active' : ''}`}
            onClick={() => { setTab(t.id); setEditando(false); }}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'datos' && (
        <div className="td-card">
          {editando ? (
            <div className="td-form">
              {[
                { key: 'nombre',       label: 'Nombre',       type: 'text' },
                { key: 'email',        label: 'Email',        type: 'email' },
                { key: 'especialidad', label: 'Especialidad', type: 'text' },
                { key: 'telefono',     label: 'Teléfono',     type: 'tel'  },
              ].map(({ key, label, type }) => (
                <label key={key}>{label}
                  <input type={type} value={form[key]}
                    onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))} />
                </label>
              ))}
              <div className="td-form-actions">
                <button className="btn-secondary" onClick={() => setEditando(false)}>Cancelar</button>
                <button className="btn-primary" onClick={handleSaveDatos} disabled={saving}>
                  {saving ? 'Guardando…' : 'Guardar cambios'}
                </button>
              </div>
            </div>
          ) : (
            <div className="td-datos">
              {[
                { label: 'Nombre',       value: terapeuta.nombre       },
                { label: 'Email',        value: terapeuta.email        },
                { label: 'Especialidad', value: terapeuta.especialidad },
                { label: 'Teléfono',     value: terapeuta.telefono     },
                { label: 'Creado',       value: terapeuta.created_at
                    ? new Date(terapeuta.created_at).toLocaleDateString('es-MX') : '—' },
              ].map(({ label, value }) => (
                <div key={label} className="td-dato-row">
                  <span className="td-dato-label">{label}</span>
                  <span className="td-dato-value">{value || '—'}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'horarios' && (
        <div className="td-card">
          <p className="td-horarios-hint">
            Activa los días disponibles y ajusta el rango horario de cada uno.
          </p>
          <div className="td-horarios-grid">
            {DIAS.map(dia => {
              const h = horMap[dia.value];
              return (
                <div key={dia.value} className={`td-horario-row ${h.activo ? 'hor-activo' : 'hor-inactivo'}`}>
                  <label className="hor-toggle">
                    <input type="checkbox" checked={h.activo}
                      onChange={e => updateHor(dia.value, 'activo', e.target.checked)} />
                    <span className="hor-dia">{dia.label}</span>
                  </label>
                  <div className={`hor-rango ${!h.activo ? 'hor-rango-disabled' : ''}`}>
                    <select value={h.hora_inicio} disabled={!h.activo}
                      onChange={e => updateHor(dia.value, 'hora_inicio', e.target.value)}>
                      {HORAS.map(hr => <option key={hr} value={hr}>{hr}</option>)}
                    </select>
                    <span className="hor-sep">—</span>
                    <select value={h.hora_fin} disabled={!h.activo}
                      onChange={e => updateHor(dia.value, 'hora_fin', e.target.value)}>
                      {HORAS.map(hr => <option key={hr} value={hr}>{hr}</option>)}
                    </select>
                  </div>
                </div>
              );
            })}
          </div>
          <button className="btn-primary td-save-hor" onClick={handleSaveHorarios} disabled={savingHor}>
            {savingHor ? 'Guardando…' : 'Guardar horarios'}
          </button>
        </div>
      )}

      {tab === 'bloqueos' && (
        <div className="td-card">
          <BloqueosTab terapeutaId={terapeutaId} />
        </div>
      )}

      {tab === 'citas' && (
        <div className="td-card">
          {citasSemana.length === 0 ? (
            <p className="td-empty">Sin citas en los últimos 7 días ni próximas.</p>
          ) : (
            citasSemana.map(cita => {
              const badge   = ESTADO_BADGE[cita.estado] ?? ESTADO_BADGE.pendiente;
              const esPasada = new Date(cita.fecha_hora) < new Date();
              return (
                <div key={cita.id} className={`td-cita-row ${esPasada ? 'cita-pasada' : ''}`}>
                  <div className="td-cita-main">
                    <span className="td-cita-fecha">
                      {new Date(cita.fecha_hora).toLocaleDateString('es-MX', {
                        weekday: 'short', day: '2-digit', month: 'short',
                      })}
                    </span>
                    <span className="td-cita-hora">
                      {new Date(cita.fecha_hora).toLocaleTimeString('es-MX', {
                        hour: '2-digit', minute: '2-digit',
                      })}
                    </span>
                    <span className="td-cita-paciente">
                      {pacMap[cita.paciente_id] ?? cita.paciente_nombre ?? 'Paciente'} · {cita.duracion_minutos ?? 60} min
                    </span>
                  </div>
                  <span className={`cita-badge ${badge.cls}`}>{badge.label}</span>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}