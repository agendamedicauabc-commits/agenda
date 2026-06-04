import { useState, useEffect, useCallback } from 'react';
import { db } from '../../db/db';
import './TerapeutaDetalle.css';
import { BloqueosTab } from './BloqueosTab';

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
  const h = Math.floor(i / 2) + 7; // 07:00 a 21:00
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
  const [terapeuta,  setTerapeuta]  = useState(null);
  const [horarios,   setHorarios]   = useState([]);
  const [citas,      setCitas]      = useState([]);
  const [pacMap,     setPacMap]     = useState({});
  const [tab,        setTab]        = useState('datos');
  const [editando,   setEditando]   = useState(false);
  const [form,       setForm]       = useState({});
  const [saving,     setSaving]     = useState(false);
  const [savingHor,  setSavingHor]  = useState(false);

  // Horarios editables: mapa diaValue → { activo, hora_inicio, hora_fin, id? }
  const [horMap, setHorMap] = useState({});

  const load = useCallback(async () => {
    const [ter, hors, todasCitas, pacientes] = await Promise.all([
      db.terapeutas.get(terapeutaId),
      db.horarios.where('terapeuta_id').equals(terapeutaId).toArray(),
      db.citas.where('terapeuta_id').equals(terapeutaId).toArray(),
      db.pacientes.toArray(),
    ]);

    setTerapeuta(ter);
    setForm({
      nombre:       ter.nombre       ?? '',
      especialidad: ter.especialidad ?? '',
      telefono:     ter.telefono     ?? '',
    });
    setHorarios(hors);

    // Inicializar mapa de horarios con defaults
    const map = {};
    DIAS.forEach(d => {
      const existing = hors.find(h => h.dia_semana === d.value);
      map[d.value] = existing
        ? { activo: existing.activo, hora_inicio: existing.hora_inicio, hora_fin: existing.hora_fin, id: existing.id }
        : { activo: false, hora_inicio: '09:00', hora_fin: '18:00', id: null };
    });
    setHorMap(map);

    const pMap = {};
    pacientes.forEach(p => { pMap[p.id] = p.nombre; });
    setPacMap(pMap);

    const ahora = new Date();
    const semanaMs = 7 * 24 * 60 * 60 * 1000;
    setCitas(
      todasCitas
        .filter(c => !c.deleted_at && new Date(c.fecha_hora) >= new Date(ahora - semanaMs))
        .sort((a, b) => new Date(a.fecha_hora) - new Date(b.fecha_hora))
    );
  }, [terapeutaId]);

  useEffect(() => { load(); }, [load]);

  // ── Guardar datos personales ─────────────────────────────────────
  const handleSaveDatos = async () => {
    setSaving(true);
    await db.terapeutas.update(terapeutaId, {
      ...form,
      updated_at:  new Date().toISOString(),
      sync_status: 'local',
    });
    setSaving(false);
    setEditando(false);
    load();
  };

  // ── Toggle activo / inactivo ─────────────────────────────────────
  const handleToggleActivo = async () => {
    if (!confirm(`¿${terapeuta.activo ? 'Desactivar' : 'Activar'} a ${terapeuta.nombre}?`)) return;
    await db.terapeutas.update(terapeutaId, {
      activo:      !terapeuta.activo,
      updated_at:  new Date().toISOString(),
      sync_status: 'local',
    });
    load();
  };

  // ── Guardar horarios ─────────────────────────────────────────────
  const handleSaveHorarios = async () => {
    setSavingHor(true);
    const now = new Date().toISOString();

    for (const dia of DIAS) {
      const h = horMap[dia.value];
      if (h.id) {
        // actualizar existente
        await db.horarios.update(h.id, {
          activo:      h.activo,
          hora_inicio: h.hora_inicio,
          hora_fin:    h.hora_fin,
          sync_status: 'local',
        });
      } else if (h.activo) {
        // crear solo si está activo
        await db.horarios.add({
          id:           crypto.randomUUID(),
          terapeuta_id: terapeutaId,
          dia_semana:   dia.value,
          hora_inicio:  h.hora_inicio,
          hora_fin:     h.hora_fin,
          activo:       true,
          created_at:   now,
          sync_status:  'local',
        });
      }
    }
    setSavingHor(false);
    load();
  };

  const updateHor = (dia, field, value) => {
    setHorMap(m => ({ ...m, [dia]: { ...m[dia], [field]: value } }));
  };

  if (!terapeuta) return <div className="td-loading">Cargando…</div>;

  const citasHoy    = citas.filter(c => {
    const f = new Date(c.fecha_hora);
    const hoy = new Date();
    return f.toDateString() === hoy.toDateString();
  });
  const citasSemana = citas;

  return (
    <div className="td-wrapper">

      {/* Header */}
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

      {/* Stats rápidas */}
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
          <span className="td-stat-num">
            {horarios.filter(h => h.activo).length}
          </span>
          <span className="td-stat-label">Días activos</span>
        </div>
        <div className="td-stat">
          <span className={`td-stat-badge ${terapeuta.activo ? 'badge-activo' : 'badge-inactivo'}`}>
            {terapeuta.activo ? 'Activo' : 'Inactivo'}
          </span>
          <span className="td-stat-label">Estado</span>
        </div>
      </div>

      {/* Tabs */}
      <div className="td-tabs">
        {[
          { id: 'datos',    label: 'Datos personales' },
          { id: 'horarios', label: 'Horarios'         },
          { id: 'bloqueos', label: 'Bloqueos' },
          { id: 'citas',    label: `Citas (${citasSemana.length})` },
        ].map(t => (
          <button
            key={t.id}
            className={`td-tab ${tab === t.id ? 'active' : ''}`}
            onClick={() => { setTab(t.id); setEditando(false); }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab: Datos personales */}
      {tab === 'datos' && (
        <div className="td-card">
          {editando ? (
            <div className="td-form">
              {[
                { key: 'nombre',       label: 'Nombre',       type: 'text' },
                { key: 'especialidad', label: 'Especialidad', type: 'text' },
                { key: 'telefono',     label: 'Teléfono',     type: 'tel'  },
              ].map(({ key, label, type }) => (
                <label key={key}>{label}
                  <input
                    type={type}
                    value={form[key]}
                    onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))}
                  />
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

      {/* Tab: Horarios */}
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
                    <input
                      type="checkbox"
                      checked={h.activo}
                      onChange={e => updateHor(dia.value, 'activo', e.target.checked)}
                    />
                    <span className="hor-dia">{dia.label}</span>
                  </label>
                  <div className={`hor-rango ${!h.activo ? 'hor-rango-disabled' : ''}`}>
                    <select
                      value={h.hora_inicio}
                      disabled={!h.activo}
                      onChange={e => updateHor(dia.value, 'hora_inicio', e.target.value)}
                    >
                      {HORAS.map(hr => <option key={hr} value={hr}>{hr}</option>)}
                    </select>
                    <span className="hor-sep">—</span>
                    <select
                      value={h.hora_fin}
                      disabled={!h.activo}
                      onChange={e => updateHor(dia.value, 'hora_fin', e.target.value)}
                    >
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
        {/* Tab: Bloqueos */}
{tab === 'bloqueos' && (
  <div className="td-card">
    <BloqueosTab terapeutaId={terapeutaId} />
  </div>
)}
      {/* Tab: Citas de la semana */}
      {tab === 'citas' && (
        <div className="td-card">
          {citasSemana.length === 0 ? (
            <p className="td-empty">Sin citas en los últimos 7 días ni próximas.</p>
          ) : (
            citasSemana.map(cita => {
              const badge = ESTADO_BADGE[cita.estado] ?? ESTADO_BADGE.pendiente;
              const esPasada = new Date(cita.fecha_hora) < new Date();
              return (
                <div key={cita.id} className={`td-cita-row ${esPasada ? 'cita-pasada' : ''}`}>
                  <div className="td-cita-main">
                    <span className="td-cita-fecha">
                      {new Date(cita.fecha_hora).toLocaleDateString('es-MX', {
                        weekday: 'short', day: '2-digit', month: 'short'
                      })}
                    </span>
                    <span className="td-cita-hora">
                      {new Date(cita.fecha_hora).toLocaleTimeString('es-MX', {
                        hour: '2-digit', minute: '2-digit'
                      })}
                    </span>
                    <span className="td-cita-paciente">
                      {pacMap[cita.paciente_id] ?? 'Paciente'} · {cita.duracion_minutos ?? 60} min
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