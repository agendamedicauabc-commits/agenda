import { useState, useEffect } from 'react';
import { authService } from '../../services/authService';
import { citasService } from '../../services/citasService';
import './CitaModal.css';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

async function apiFetch(path, options = {}) {
  const res = await authService.fetchWithAuth(`${API_URL}${path}`, options);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? `Error ${res.status}`);
  }
  return res.json();
}

const ESTADOS = ['pendiente', 'confirmada', 'cancelada', 'completada'];
const TIPOS   = ['presencial', 'videollamada'];

function toLocalISO(date) {
  const d = new Date(date);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

export function CitaModal({ data, terapeutas: terapeutasProp, onClose, onSave }) {
  const esNueva = !data.citaId;
  const isCompleted = data.estado === 'completada';

  const [pacientes,        setPacientes]        = useState([]);
  const [terapeutasLocales,setTerapeutasLocales] = useState(terapeutasProp ?? []);
  const [pacienteId,       setPacienteId]        = useState(data.paciente_id  ?? '');
  const [terapeutaId,      setTerapeutaId]       = useState(data.terapeuta_id ?? terapeutasProp[0]?.id ?? '');
  const [fechaHora,        setFechaHora]         = useState(data.start ? toLocalISO(data.start) : toLocalISO(new Date()));
  const [duracion,         setDuracion]          = useState(data.duracion_minutos ?? 60);
  const [estado,           setEstado]            = useState(data.estado ?? 'pendiente');
  const [tipo,             setTipo]              = useState(data.tipo   ?? 'presencial');
  const [notas,            setNotas]             = useState(data.notas  ?? '');
  const [saving,           setSaving]            = useState(false);
  const [error,            setError]             = useState('');

  // Cargar pacientes y terapeutas (si la prop llegó vacía)
  useEffect(() => {
    Promise.all([
      apiFetch('/pacientes?limit=500'),
      terapeutasProp.length === 0
        ? apiFetch('/terapeutas?soloActivos=true')
        : Promise.resolve(null),
    ])
      .then(([{ pacientes: lista }, tRes]) => {
        setPacientes(lista);
        if (tRes) setTerapeutasLocales(tRes.terapeutas);
      })
      .catch(e => setError(e.message));
  }, []);

  // Si cargaron terapeutas y aún no hay uno seleccionado, seleccionar el primero
  useEffect(() => {
    if (!terapeutaId && terapeutasLocales.length > 0) {
      setTerapeutaId(terapeutasLocales[0].id);
    }
  }, [terapeutasLocales]);

  const handleSave = async () => {
    if (!pacienteId)  return setError('Selecciona un paciente');
    if (!terapeutaId) return setError('Selecciona un terapeuta');
    setSaving(true);
    setError('');
    try {
      const payload = {
        paciente_id:      pacienteId,
        terapeuta_id:     terapeutaId,
        fecha_hora:       new Date(fechaHora).toISOString(),
        duracion_minutos: Number(duracion),
        estado,
        tipo,
        notas,
      };
      if (esNueva) {
        await citasService.crear(payload);
      } else {
        await citasService.actualizar(data.citaId, payload);
      }
      onSave();
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm('¿Cancelar esta cita?')) return;
    try {
      await citasService.actualizar(data.citaId, { estado: 'cancelada' });
      onSave();
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h3>{esNueva ? 'Nueva cita' : 'Editar cita'}</h3>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>

        {error && <p className="modal-error">{error}</p>}

        <div className="modal-body">
          <label>Paciente
            <select value={pacienteId} onChange={e => setPacienteId(e.target.value)} disabled={isCompleted}>
              <option value="">— selecciona —</option>
              {pacientes.map(p => (
                <option key={p.id} value={p.id}>{p.nombre}</option>
              ))}
            </select>
          </label>

          <label>Terapeuta
            <select value={terapeutaId} onChange={e => setTerapeutaId(e.target.value)} disabled={isCompleted}>
              <option value="">— selecciona —</option>
              {terapeutasLocales.map(t => (
                <option key={t.id} value={t.id}>{t.nombre}</option>
              ))}
            </select>
          </label>

          <label>Fecha y hora
            <input type="datetime-local" value={fechaHora}
              onChange={e => setFechaHora(e.target.value)}
              disabled={isCompleted} />
          </label>

          <label>Duración
            <select value={duracion} onChange={e => setDuracion(e.target.value)} disabled={isCompleted}>
              {[30, 45, 60, 90].map(m => (
                <option key={m} value={m}>{m} min</option>
              ))}
            </select>
          </label>

          <div className="modal-row">
            <label>Estado
              <select value={estado} onChange={e => setEstado(e.target.value)} disabled={isCompleted}>
                {ESTADOS.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>
            <label>Tipo
              <select value={tipo} onChange={e => setTipo(e.target.value)} disabled={isCompleted}>
                {TIPOS.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>
          </div>

          <label>Notas
            <textarea rows={3} value={notas}
              onChange={e => setNotas(e.target.value)}
              placeholder="Observaciones opcionales…"
              disabled={isCompleted} />
          </label>
        </div>

        <div className="modal-footer">
          {!esNueva && !isCompleted && (
            <button className="btn-delete" onClick={handleDelete}>
              Cancelar cita
            </button>
          )}
          <button className="btn-secondary" onClick={onClose}>Cerrar</button>
          {!isCompleted && (
            <button className="btn-primary" onClick={handleSave} disabled={saving}>
              {saving ? 'Guardando…' : 'Guardar'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}