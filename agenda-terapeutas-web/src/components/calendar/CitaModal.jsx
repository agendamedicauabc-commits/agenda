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

// Agrega esta prop al componente
export function CitaModal({ data, terapeutas: terapeutasProp = [], onClose, onSave, bloqueos = [], horarios = [] }) {
  const esNueva = !data.citaId;
  const isCompleted = data.estado === 'completada';

  const [pacientes,        setPacientes]        = useState([]);
  const [terapeutasLocales, setTerapeutasLocales] = useState(terapeutasProp ?? []);
  const [pacienteId,       setPacienteId]        = useState(data.paciente_id  ?? '');
const [terapeutaId, setTerapeutaId] = useState(
  data.terapeuta_id ?? terapeutasProp?.[0]?.id ?? ''
);
  const [fechaHora,        setFechaHora]         = useState(data.start ? toLocalISO(data.start) : toLocalISO(new Date()));
  const [duracion,         setDuracion]          = useState(data.duracion_minutos ?? 60);
  const [estado,           setEstado]            = useState(data.estado ?? 'pendiente');
  const [tipo,             setTipo]              = useState(data.tipo   ?? 'presencial');
  const [notas,            setNotas]             = useState(data.notas  ?? '');
  const [saving,           setSaving]            = useState(false);
  const [error,            setError]             = useState('');
  const [reagendando, setReagendando] = useState(false);
const [nuevaFecha,  setNuevaFecha]  = useState(fechaHora);
const [bloqueosLocales, setBloqueosLocales] = useState(bloqueos);
const [horariosLocales, setHorariosLocales] = useState(horarios);


useEffect(() => {
  if (!terapeutaId) return;

  // Si los props ya tienen datos, úsalos directo
  if (bloqueos.length > 0 || horarios.length > 0) {
    setBloqueosLocales(bloqueos);
    setHorariosLocales(horarios);
    return;
  }

  // Si no, cargar desde la API según el terapeuta seleccionado
  Promise.all([
    apiFetch(`/bloqueos?terapeuta_id=${terapeutaId}`),
    apiFetch(`/terapeutas/${terapeutaId}`),
  ]).then(([{ bloqueos: b }, { terapeuta: t }]) => {
    setBloqueosLocales(b ?? []);
    setHorariosLocales(t.horarios ?? []);
  }).catch(() => {
    setBloqueosLocales([]);
    setHorariosLocales([]);
  });
}, [terapeutaId]);
  // Cargar pacientes y terapeutas (si la prop llegó vacía)
useEffect(() => {
  Promise.all([
    apiFetch('/pacientes?limit=500'),
    (terapeutasProp?.length ?? 0) === 0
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

  const errorDisp = validarDisponibilidad(fechaHora);
  if (errorDisp) return setError(errorDisp);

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
 const validarDisponibilidad = (fechaStr, duracionMin = Number(duracion)) => {
  const fecha     = new Date(fechaStr);
  const slotTime  = fecha.getTime();
  const finCita   = slotTime + duracionMin * 60000;
  const diaSemana = fecha.getDay();
  const totalMin  = fecha.getHours() * 60 + fecha.getMinutes();

  // ── Validar bloqueos ──────────────────────────────────────────
  const hayBloqueo = bloqueosLocales.some(b => {
    const ini = new Date(b.fecha_inicio).getTime();
    const fin = new Date(b.fecha_fin).getTime();
    return slotTime < fin && finCita > ini;
  });
  if (hayBloqueo) return 'El terapeuta tiene un bloqueo en ese horario';

  // ── Validar dentro de horario y que la duración cabe ─────────
  if (horariosLocales.length > 0) {
    const horarioDelDia = horariosLocales.find(h => h.dia_semana === diaSemana);

    if (!horarioDelDia) return 'El terapeuta no atiende ese día';

    const [hIni, mIni] = horarioDelDia.hora_inicio.split(':').map(Number);
    const [hFin, mFin] = horarioDelDia.hora_fin.split(':').map(Number);
    const inicioMin    = hIni * 60 + mIni;
    const finMin       = hFin * 60 + mFin;

    if (totalMin < inicioMin) return 'La cita empieza antes del horario del terapeuta';
    if (totalMin + duracionMin > finMin)
      return `La cita excede el horario del terapeuta (termina a las ${horarioDelDia.hora_fin.slice(0,5)}). Máximo ${finMin - totalMin} min disponibles.`;
  }

  return null;
};
const handleReagendar = async () => {
  if (!nuevaFecha) return setError('Selecciona una fecha');

  const errorDisp = validarDisponibilidad(nuevaFecha);
  if (errorDisp) return setError(errorDisp);

  setSaving(true);
  setError('');
  try {
    await citasService.actualizar(data.citaId, {
      fecha_hora: new Date(nuevaFecha).toISOString(),
      estado: 'pendiente',
    });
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
    <select value={terapeutaId} onChange={e => setTerapeutaId(e.target.value)}
      disabled={isCompleted || !esNueva}>
      <option value="">— selecciona —</option>
      {terapeutasLocales.map(t => (
        <option key={t.id} value={t.id}>{t.nombre}</option>
      ))}
    </select>
  </label>

  <label>Fecha y hora
    {esNueva ? (
      <input type="datetime-local" value={fechaHora}
        onChange={e => setFechaHora(e.target.value)} />
    ) : (
      // En cita existente: solo mostrar, no editar
      <div style={{
        padding: '6px 10px', background: '#f5f5f3',
        borderRadius: 6, border: '1px solid #e5e4de',
        fontSize: 14, color: '#555',
      }}>
        {new Date(fechaHora).toLocaleDateString('es-MX', {
          weekday: 'short', day: '2-digit', month: 'short', year: 'numeric',
        })} · {new Date(fechaHora).toLocaleTimeString('es-MX', {
          hour: '2-digit', minute: '2-digit',
        })}
      </div>
    )}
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
    <>
      {reagendando ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flex: 1 }}>
          <input
            type="datetime-local"
            value={nuevaFecha}
            onChange={e => setNuevaFecha(e.target.value)}
            style={{ flex: 1, padding: '6px 8px', borderRadius: 6, border: '1px solid #ddd' }}
          />
          <select
            value={duracion}
            onChange={e => setDuracion(e.target.value)}
            style={{ padding: '6px 8px', borderRadius: 6, border: '1px solid #ddd' }}
          >
            {[30, 45, 60, 90].map(m => (
              <option key={m} value={m}>{m} min</option>
            ))}
          </select>
          <button className="btn-primary" onClick={handleReagendar} disabled={saving}>
            {saving ? 'Guardando…' : 'Confirmar'}
          </button>
          <button className="btn-secondary" onClick={() => setReagendando(false)}>
            ✕
          </button>
        </div>
      ) : (
        <button className="btn-delete" onClick={handleDelete}>
          Cancelar cita
        </button>
      )}
    </>
  )}

  {!reagendando && (
    <div style={{ display: 'flex', gap: '0.5rem', marginLeft: 'auto' }}>
      <button className="btn-secondary" onClick={onClose}>Cerrar</button>
      {!isCompleted && !esNueva && (
        // Reagendar como botón principal en citas existentes
        <button className="btn-primary" onClick={() => {
          setNuevaFecha(fechaHora);
          setReagendando(true);
        }}>
          Reagendar
        </button>
      )}
      {!isCompleted && esNueva && (
        <button className="btn-primary" onClick={handleSave} disabled={saving}>
          {saving ? 'Guardando…' : 'Guardar'}
        </button>
      )}
      {!isCompleted && !esNueva && (
        // Guardar otros cambios (estado, tipo, notas) sin reagendar
        <button className="btn-secondary" onClick={handleSave} disabled={saving}
          style={{ order: -1 }}>
          {saving ? 'Guardando…' : 'Guardar cambios'}
        </button>
      )}
    </div>
  )}
</div>
      </div>
    </div>
  );
}