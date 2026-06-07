import { useState, useEffect, useCallback } from 'react';
import { pacientesService } from '../../services/pacientesService';
import { citasService } from '../../services/citasService';
import { authService } from '../../services/authService';
import { NotaEditor } from '../editor/NotaEditor';
import './ExpedienteView.css';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

const ESTADO_BADGE = {
  pendiente:  { label: 'Pendiente',  cls: 'badge-pendiente'  },
  confirmada: { label: 'Confirmada', cls: 'badge-confirmada' },
  cancelada:  { label: 'Cancelada',  cls: 'badge-cancelada'  },
  completada: { label: 'Completada', cls: 'badge-completada' },
};

async function apiFetch(path, options = {}) {
  const res = await authService.fetchWithAuth(`${API_URL}${path}`, options);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? `Error ${res.status}`);
  }
  return res.json();
}

export function ExpedienteView({ pacienteId, onBack }) {
  const [paciente,   setPaciente]   = useState(null);
  const [terapeutas, setTerapeutas] = useState({});
  const [citas,      setCitas]      = useState([]);
  const [notas,      setNotas]      = useState([]);
  const [editando,   setEditando]   = useState(false);
  const [form,       setForm]       = useState({});
  const [nuevaNota,  setNuevaNota]  = useState({ citaId: '', contenido: '' });
  const [saving,     setSaving]     = useState(false);
  const [savingNota, setSavingNota] = useState(false);
  const [tab,        setTab]        = useState('historial');
  const [error,      setError]      = useState('');

  const loadData = useCallback(async () => {
    setError('');
    try {
      const [
        { paciente: pac },
        { citas: todasCitas },
        { notas: todasNotas },
        { terapeutas: tList },
      ] = await Promise.all([
        pacientesService.obtener(pacienteId),
        pacientesService.citas(pacienteId),
        pacientesService.notas(pacienteId),
        apiFetch('/terapeutas'),
      ]);

      const tMap = {};
      tList.forEach(t => { tMap[t.id] = t; });

      setPaciente(pac);
      setForm({
        nombre:           pac.nombre           ?? '',
        email:            pac.email            ?? '',
        telefono:         pac.telefono         ?? '',
        fecha_nacimiento: pac.fecha_nacimiento ?? '',
        notas_generales:  pac.notas_generales  ?? '',
      });
      setTerapeutas(tMap);
      setCitas(todasCitas.sort((a, b) => new Date(b.fecha_hora) - new Date(a.fecha_hora)));
      setNotas(todasNotas.sort((a, b) => new Date(b.fecha) - new Date(a.fecha)));
    } catch (e) {
      setError(e.message);
    }
  }, [pacienteId]);

  useEffect(() => { loadData(); }, [loadData]);

  // ── Guardar datos personales ──────────────────────────────────────
  const handleSavePaciente = async () => {
    setSaving(true);
    try {
      await pacientesService.actualizar(pacienteId, form);
      setEditando(false);
      loadData();
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  // ── Registrar visita ──────────────────────────────────────────────
  const handleRegistrarVisita = async (cita) => {
    try {
      await citasService.completar(cita.id);
      loadData();
    } catch (e) {
      alert(e.message);
    }
  };

  // ── Guardar nota clínica ──────────────────────────────────────────
  const handleSaveNota = async () => {
    // contenido puede ser HTML vacío como <p></p>, verificar texto real
    const textoPlano = nuevaNota.contenido.replace(/<[^>]*>/g, '').trim();
    if (!textoPlano) return;

    setSavingNota(true);
    try {
      await apiFetch(`/pacientes/${pacienteId}/notas`, {
        method: 'POST',
        body: JSON.stringify({
          contenido:    nuevaNota.contenido,
          cita_id:      nuevaNota.citaId || null,
          terapeuta_id: nuevaNota.citaId
            ? citas.find(c => c.id === nuevaNota.citaId)?.terapeuta_id ?? null
            : null,
        }),
      });
      // Resetear el editor limpiando el contenido
      setNuevaNota({ citaId: nuevaNota.citaId, contenido: '' });
      loadData();
    } catch (e) {
      alert(e.message);
    } finally {
      setSavingNota(false);
    }
  };

  if (!paciente) return (
    <div className="exp-loading">
      {error ? <span className="exp-error">{error}</span> : 'Cargando expediente…'}
    </div>
  );

  const ahora     = new Date();
  const proximas  = citas.filter(c => new Date(c.fecha_hora) > ahora && c.estado !== 'cancelada');
  const historial = citas.filter(c => new Date(c.fecha_hora) <= ahora || c.estado === 'completada');

  return (
    <div className="exp-wrapper">

      {/* ── Header ─────────────────────────────────────────────────── */}
      <div className="exp-header">
        <button className="exp-back" onClick={onBack}>‹ Pacientes</button>
        <div className="exp-title">
          <div className="exp-avatar">{paciente.nombre.charAt(0).toUpperCase()}</div>
          <div>
            <h2>{paciente.nombre}</h2>
            <span className="exp-sub">
              {citas.length} cita{citas.length !== 1 ? 's' : ''} · {notas.length} nota{notas.length !== 1 ? 's' : ''}
            </span>
          </div>
        </div>
        <button className="btn-edit" onClick={() => setEditando(!editando)}>
          {editando ? 'Cancelar' : 'Editar datos'}
        </button>
      </div>

      {error && <p className="exp-error">{error}</p>}

      {/* ── Datos personales ────────────────────────────────────────── */}
      <section className="exp-card">
        <h3>Datos personales</h3>
        {editando ? (
          <div className="exp-form">
            {[
              { key: 'nombre',           label: 'Nombre',              type: 'text'  },
              { key: 'email',            label: 'Email',               type: 'email' },
              { key: 'telefono',         label: 'Teléfono',            type: 'tel'   },
              { key: 'fecha_nacimiento', label: 'Fecha de nacimiento', type: 'date'  },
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
            <DataRow label="Email"      value={paciente.email            || '—'} />
            <DataRow label="Teléfono"   value={paciente.telefono         || '—'} />
            <DataRow label="Nacimiento" value={paciente.fecha_nacimiento || '—'} />
            <DataRow label="Notas"      value={paciente.notas_generales  || '—'} />
          </div>
        )}
      </section>

      {/* ── Tabs ────────────────────────────────────────────────────── */}
      <div className="exp-tabs">
        {[
          { id: 'proximas',  label: `Próximas (${proximas.length})`   },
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

      {/* ── Tab: Próximas ───────────────────────────────────────────── */}
      {tab === 'proximas' && (
        <section className="exp-card">
          {proximas.length === 0
            ? <p className="exp-empty">Sin citas próximas.</p>
            : proximas.map(cita => (
                <CitaRow key={cita.id} cita={cita}
                  terapeuta={terapeutas[cita.terapeuta_id]}
                  onRegistrarVisita={handleRegistrarVisita}
                  showRegistrar />
              ))
          }
        </section>
      )}

      {/* ── Tab: Historial ──────────────────────────────────────────── */}
      {tab === 'historial' && (
        <section className="exp-card">
          {historial.length === 0
            ? <p className="exp-empty">Sin citas en el historial.</p>
            : historial.map(cita => (
                <CitaRow key={cita.id} cita={cita}
                  terapeuta={terapeutas[cita.terapeuta_id]}
                  onRegistrarVisita={handleRegistrarVisita}
                  showRegistrar />
              ))
          }
        </section>
      )}

      {/* ── Tab: Notas clínicas ──────────────────────────────────────── */}
      {tab === 'notas' && (
        <section className="exp-card">

          {/* Formulario nueva nota */}
          <div className="nota-form">
            <select
              value={nuevaNota.citaId}
              onChange={e => setNuevaNota(n => ({ ...n, citaId: e.target.value }))}
            >
              <option value="">— Nota general (sin cita) —</option>
              {citas.map(c => (
                <option key={c.id} value={c.id}>
                  {new Date(c.fecha_hora).toLocaleDateString('es-MX', {
                    day: '2-digit', month: 'short', year: 'numeric',
                  })} — {terapeutas[c.terapeuta_id]?.nombre ?? 'Terapeuta'}
                </option>
              ))}
            </select>

            {/* ← Editor rico en lugar del textarea */}
            <NotaEditor
              value={nuevaNota.contenido}
              onChange={contenido => setNuevaNota(n => ({ ...n, contenido }))}
            />

            <button
              className="btn-primary"
              onClick={handleSaveNota}
              disabled={savingNota}
            >
              {savingNota ? 'Guardando…' : 'Agregar nota'}
            </button>
          </div>

          {/* Lista de notas guardadas */}
          {notas.length === 0
            ? <p className="exp-empty">Sin notas registradas.</p>
            : notas.map(nota => (
                <div key={nota.id} className="nota-item">
                  <div className="nota-meta">
                    <span>
                      {new Date(nota.fecha).toLocaleDateString('es-MX', {
                        day: '2-digit', month: 'short', year: 'numeric',
                      })} {new Date(nota.fecha).toLocaleTimeString('es-MX', {
                        hour: '2-digit', minute: '2-digit',
                      })}
                    </span>
                    {nota.terapeuta_nombre && (
                      <span className="nota-cita-ref">· {nota.terapeuta_nombre}</span>
                    )}
                    {nota.cita_id && (
                      <span className="nota-cita-ref">
                        · cita del {new Date(
                          citas.find(c => c.id === nota.cita_id)?.fecha_hora ?? nota.fecha
                        ).toLocaleDateString('es-MX')}
                      </span>
                    )}
                  </div>
                  {/* ← Renderiza HTML guardado por el editor */}
                  <div
                    className="nota-contenido nota-render"
                    dangerouslySetInnerHTML={{ __html: nota.contenido }}
                  />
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

function CitaRow({ cita, terapeuta, onRegistrarVisita, showRegistrar }) {
  const badge = ESTADO_BADGE[cita.estado] ?? ESTADO_BADGE.pendiente;

  return (
    <div className="cita-row">
      <div className="cita-row-main">
        <div className="cita-fecha">
          {new Date(cita.fecha_hora).toLocaleDateString('es-MX', {
            weekday: 'short', day: '2-digit', month: 'short', year: 'numeric',
          })}
          <span className="cita-hora">
            {new Date(cita.fecha_hora).toLocaleTimeString('es-MX', {
              hour: '2-digit', minute: '2-digit',
            })}
          </span>
        </div>
        <div className="cita-terapeuta">
          {terapeuta?.nombre ?? cita.terapeuta_nombre ?? 'Terapeuta'} · {cita.duracion_minutos ?? 60} min · {cita.tipo}
        </div>
      </div>
      <div className="cita-row-right">
        <span className={`badge ${badge.cls}`}>{badge.label}</span>
        {showRegistrar && cita.estado !== 'cancelada' && cita.estado !== 'completada' && (
          <button className="btn-visita" onClick={() => onRegistrarVisita(cita)}>
            Registrar visita
          </button>
        )}
        {cita.estado === 'completada' && <span className="visita-ok">✓ Completada</span>}
      </div>
    </div>
  );
}