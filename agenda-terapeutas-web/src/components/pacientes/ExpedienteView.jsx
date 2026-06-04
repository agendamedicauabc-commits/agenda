import { useState, useEffect, useCallback } from 'react';
import { db } from '../../db/db';
import './ExpedienteView.css';

const ESTADO_BADGE = {
  pendiente:  { label: 'Pendiente',  cls: 'badge-pendiente'  },
  confirmada: { label: 'Confirmada', cls: 'badge-confirmada' },
  cancelada:  { label: 'Cancelada',  cls: 'badge-cancelada'  },
  completada: { label: 'Completada', cls: 'badge-completada' },
};

export function ExpedienteView({ pacienteId, onBack }) {
  const [paciente,    setPaciente]    = useState(null);
  const [terapeutas,  setTerapeutas]  = useState({});
  const [citas,       setCitas]       = useState([]);
  const [visitas,     setVisitas]     = useState([]);
  const [notas,       setNotas]       = useState([]);
  const [editando,    setEditando]    = useState(false);
  const [form,        setForm]        = useState({});
  const [nuevaNota,   setNuevaNota]   = useState({ citaId: '', contenido: '' });
  const [saving,      setSaving]      = useState(false);
  const [tab,         setTab]         = useState('historial'); // historial | proximas | notas

  const loadData = useCallback(async () => {
    const [pac, todasCitas, todasVisitas, todasNotas, terapeutasList] =
      await Promise.all([
        db.pacientes.get(pacienteId),
        db.citas.where('paciente_id').equals(pacienteId).toArray(),
        db.visitas.where('paciente_id').equals(pacienteId).toArray(),
        db.expediente_notas.where('paciente_id').equals(pacienteId).toArray(),
        db.terapeutas.toArray(),
      ]);

    const tMap = {};
    terapeutasList.forEach(t => { tMap[t.id] = t; });

    setPaciente(pac);
    setForm({
      nombre:          pac.nombre          ?? '',
      email:           pac.email           ?? '',
      telefono:        pac.telefono        ?? '',
      fecha_nacimiento:pac.fecha_nacimiento ?? '',
      notas_generales: pac.notas_generales ?? '',
    });
    setTerapeutas(tMap);
    setCitas(todasCitas.filter(c => !c.deleted_at)
      .sort((a, b) => new Date(b.fecha_hora) - new Date(a.fecha_hora)));
    setVisitas(todasVisitas.sort((a, b) =>
      new Date(b.fecha_hora) - new Date(a.fecha_hora)));
    setNotas(todasNotas.sort((a, b) =>
      new Date(b.fecha) - new Date(a.fecha)));
  }, [pacienteId]);

  useEffect(() => { loadData(); }, [loadData]);

  // ── Guardar datos personales ──────────────────────────────────────
  const handleSavePaciente = async () => {
    setSaving(true);
    await db.pacientes.update(pacienteId, {
      ...form,
      updated_at:  new Date().toISOString(),
      sync_status: 'local',
    });
    setSaving(false);
    setEditando(false);
    loadData();
  };

  // ── Registrar visita manualmente ──────────────────────────────────
  const handleRegistrarVisita = async (cita) => {
    const yaExiste = visitas.find(v => v.cita_id === cita.id);
    if (yaExiste) return alert('Esta cita ya tiene una visita registrada.');
    const now = new Date().toISOString();
    await db.visitas.add({
      id:           crypto.randomUUID(),
      cita_id:      cita.id,
      paciente_id:  pacienteId,
      terapeuta_id: cita.terapeuta_id,
      fecha_hora:   cita.fecha_hora,
      motivo:       '',
      observaciones:'',
      created_at:   now,
      updated_at:   now,
      sync_status:  'local',
    });
    // Marcar cita como completada automáticamente
    await db.citas.update(cita.id, {
      estado:      'completada',
      updated_at:  now,
      sync_status: 'local',
    });
    loadData();
  };

  // ── Guardar nota clínica ──────────────────────────────────────────
  const handleSaveNota = async () => {
    if (!nuevaNota.contenido.trim()) return;
    const now = new Date().toISOString();
    await db.expediente_notas.add({
      id:           crypto.randomUUID(),
      paciente_id:  pacienteId,
      cita_id:      nuevaNota.citaId || null,
      terapeuta_id: nuevaNota.citaId
        ? citas.find(c => c.id === nuevaNota.citaId)?.terapeuta_id ?? null
        : null,
      contenido:    nuevaNota.contenido.trim(),
      fecha:        now,
      created_at:   now,
      updated_at:   now,
      sync_status:  'local',
    });
    setNuevaNota({ citaId: '', contenido: '' });
    loadData();
  };

  if (!paciente) return <div className="exp-loading">Cargando expediente…</div>;

  const ahora      = new Date();
  const proximas   = citas.filter(c => new Date(c.fecha_hora) > ahora && c.estado !== 'cancelada');
  const historial  = citas.filter(c => new Date(c.fecha_hora) <= ahora || c.estado === 'completada');

  return (
    <div className="exp-wrapper">

      {/* Header */}
      <div className="exp-header">
        <button className="exp-back" onClick={onBack}>‹ Pacientes</button>
        <div className="exp-title">
          <div className="exp-avatar">{paciente.nombre.charAt(0).toUpperCase()}</div>
          <div>
            <h2>{paciente.nombre}</h2>
            <span className="exp-sub">
              {citas.length} cita{citas.length !== 1 ? 's' : ''} · {visitas.length} visita{visitas.length !== 1 ? 's' : ''}
            </span>
          </div>
        </div>
        <button className="btn-edit" onClick={() => setEditando(!editando)}>
          {editando ? 'Cancelar' : 'Editar datos'}
        </button>
      </div>

      {/* Datos personales */}
      <section className="exp-card">
        <h3>Datos personales</h3>
        {editando ? (
          <div className="exp-form">
            {[
              { key: 'nombre',          label: 'Nombre',           type: 'text'  },
              { key: 'email',           label: 'Email',            type: 'email' },
              { key: 'telefono',        label: 'Teléfono',         type: 'tel'   },
              { key: 'fecha_nacimiento',label: 'Fecha de nacimiento', type: 'date'},
            ].map(({ key, label, type }) => (
              <label key={key}>{label}
                <input type={type} value={form[key]}
                  onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))} />
              </label>
            ))}
            <label>Notas generales
              <textarea rows={3} value={form.notas_generales}
                onChange={e => setForm(f => ({ ...f, notas_generales: e.target.value }))} />
            </label>
            <button className="btn-primary" onClick={handleSavePaciente} disabled={saving}>
              {saving ? 'Guardando…' : 'Guardar cambios'}
            </button>
          </div>
        ) : (
          <div className="exp-datos">
            <DataRow label="Email"    value={paciente.email            || '—'} />
            <DataRow label="Teléfono" value={paciente.telefono         || '—'} />
            <DataRow label="Nacimiento" value={paciente.fecha_nacimiento || '—'} />
            <DataRow label="Notas"    value={paciente.notas_generales  || '—'} />
          </div>
        )}
      </section>

      {/* Tabs */}
      <div className="exp-tabs">
        {[
          { id: 'proximas',  label: `Próximas (${proximas.length})`  },
          { id: 'historial', label: `Historial (${historial.length})` },
          { id: 'notas',     label: `Notas (${notas.length})`         },
        ].map(t => (
          <button key={t.id}
            className={`exp-tab ${tab === t.id ? 'active' : ''}`}
            onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab: Próximas citas */}
      {tab === 'proximas' && (
        <section className="exp-card">
          {proximas.length === 0
            ? <p className="exp-empty">Sin citas próximas.</p>
            : proximas.map(cita => (
                <CitaRow key={cita.id} cita={cita}
                  terapeuta={terapeutas[cita.terapeuta_id]}
                  visitas={visitas}
                  onRegistrarVisita={handleRegistrarVisita}
                  showRegistrar />
              ))
          }
        </section>
      )}

      {/* Tab: Historial */}
      {tab === 'historial' && (
        <section className="exp-card">
          {historial.length === 0
            ? <p className="exp-empty">Sin citas en el historial.</p>
            : historial.map(cita => (
                <CitaRow key={cita.id} cita={cita}
                  terapeuta={terapeutas[cita.terapeuta_id]}
                  visitas={visitas}
                  onRegistrarVisita={handleRegistrarVisita}
                  showRegistrar />
              ))
          }
        </section>
      )}

      {/* Tab: Notas clínicas */}
      {tab === 'notas' && (
        <section className="exp-card">
          <div className="nota-form">
            <select value={nuevaNota.citaId}
              onChange={e => setNuevaNota(n => ({ ...n, citaId: e.target.value }))}>
              <option value="">— Nota general (sin cita) —</option>
              {citas.map(c => (
                <option key={c.id} value={c.id}>
                  {new Date(c.fecha_hora).toLocaleDateString('es-MX', {
                    day:'2-digit', month:'short', year:'numeric'
                  })} — {terapeutas[c.terapeuta_id]?.nombre ?? 'Terapeuta'}
                </option>
              ))}
            </select>
            <textarea rows={3}
              placeholder="Escribe una nota clínica…"
              value={nuevaNota.contenido}
              onChange={e => setNuevaNota(n => ({ ...n, contenido: e.target.value }))} />
            <button className="btn-primary" onClick={handleSaveNota}>
              Agregar nota
            </button>
          </div>

          {notas.length === 0
            ? <p className="exp-empty">Sin notas registradas.</p>
            : notas.map(nota => (
                <div key={nota.id} className="nota-item">
                  <div className="nota-meta">
                    <span>{new Date(nota.fecha).toLocaleDateString('es-MX', {
                      day: '2-digit', month: 'short', year: 'numeric',
                      hour: '2-digit', minute: '2-digit'
                    })}</span>
                    {nota.cita_id && (
                      <span className="nota-cita-ref">
                        · cita del {new Date(
                          citas.find(c => c.id === nota.cita_id)?.fecha_hora ?? nota.fecha
                        ).toLocaleDateString('es-MX')}
                      </span>
                    )}
                  </div>
                  <p className="nota-contenido">{nota.contenido}</p>
                </div>
              ))
          }
        </section>
      )}
    </div>
  );
}

function DataRow({ label, value }) {
  return (
    <div className="exp-dato-row">
      <span className="exp-dato-label">{label}</span>
      <span className="exp-dato-value">{value}</span>
    </div>
  );
}

function CitaRow({ cita, terapeuta, visitas, onRegistrarVisita, showRegistrar }) {
  const tieneVisita = visitas.some(v => v.cita_id === cita.id);
  const badge = ESTADO_BADGE[cita.estado] ?? ESTADO_BADGE.pendiente;

  return (
    <div className="cita-row">
      <div className="cita-row-main">
        <div className="cita-fecha">
          {new Date(cita.fecha_hora).toLocaleDateString('es-MX', {
            weekday: 'short', day: '2-digit', month: 'short', year: 'numeric'
          })}
          <span className="cita-hora">
            {new Date(cita.fecha_hora).toLocaleTimeString('es-MX', {
              hour: '2-digit', minute: '2-digit'
            })}
          </span>
        </div>
        <div className="cita-terapeuta">
          {terapeuta?.nombre ?? 'Terapeuta'} · {cita.duracion_minutos ?? 60} min · {cita.tipo}
        </div>
      </div>
      <div className="cita-row-right">
        <span className={`badge ${badge.cls}`}>{badge.label}</span>
        {showRegistrar && !tieneVisita && cita.estado !== 'cancelada' && (
          <button className="btn-visita" onClick={() => onRegistrarVisita(cita)}>
            Registrar visita
          </button>
        )}
        {tieneVisita && <span className="visita-ok">✓ Visita</span>}
      </div>
    </div>
  );
}