import { useState, useEffect } from 'react';
import { db } from '../../db/db';
import './CitaModal.css';

const ESTADOS = ['pendiente', 'confirmada', 'cancelada', 'completada'];
const TIPOS   = ['presencial', 'videollamada'];

export function CitaModal({ data, terapeutas, onClose, onSave }) {
  const esNueva = !data.citaId;

  const [pacientes,  setPacientes]  = useState([]);
  const [pacienteId, setPacienteId] = useState(data.paciente_id ?? '');
  const [terapeutaId,setTerapeutaId]= useState(data.terapeuta_id ?? terapeutas[0]?.id ?? '');
  const [fechaHora,  setFechaHora]  = useState(
    data.start ? toLocalISO(data.start) : toLocalISO(new Date())
  );
  const [duracion,   setDuracion]   = useState(data.duracion_minutos ?? 60);
  const [estado,     setEstado]     = useState(data.estado ?? 'pendiente');
  const [tipo,       setTipo]       = useState(data.tipo ?? 'presencial');
  const [notas,      setNotas]      = useState(data.notas ?? '');
  const [saving,     setSaving]     = useState(false);
  const [error,      setError]      = useState('');

  useEffect(() => {
    db.pacientes.toArray().then(lista =>
      setPacientes(lista.filter(p => !p.deleted_at))
    );
  }, []);

  function toLocalISO(date) {
    const d = new Date(date);
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 16);
  }

  // Verificar si hay bloqueos que conflicten con la cita
  const checkBloqueo = async (terapId, inicio, fin) => {
    const bloqueos = await db.bloqueos
      .where('terapeuta_id').equals(terapId)
      .toArray();
    
    const inicioTime = new Date(inicio).getTime();
    const finTime = new Date(fin).getTime();

    for (const bloqueo of bloqueos) {
      const bloqInicio = new Date(bloqueo.fecha_inicio).getTime();
      const bloqFin = new Date(bloqueo.fecha_fin).getTime();
      
      // Verificar overlap: cita overlap con bloqueo si:
      // inicio_cita < fin_bloqueo AND fin_cita > inicio_bloqueo
      if (inicioTime < bloqFin && finTime > bloqInicio) {
        return true; // Hay conflicto
      }
    }
    return false; // Sin conflictos
  };

  const handleSave = async () => {
    if (!pacienteId)  return setError('Selecciona un paciente');
    if (!terapeutaId) return setError('Selecciona un terapeuta');
    
    setSaving(true);
    try {
      const fechaInicioISO = new Date(fechaHora).toISOString();
      const duracionMs = Number(duracion) * 60 * 1000;
      const fechaFinISO = new Date(new Date(fechaHora).getTime() + duracionMs).toISOString();

      // Verificar bloqueos (solo si es cita nueva)
      if (esNueva) {
        const hayBloqueo = await checkBloqueo(terapeutaId, fechaInicioISO, fechaFinISO);
        if (hayBloqueo) {
          return setError('❌ El terapeuta tiene un bloqueo en ese horario');
        }
      }

      const now = new Date().toISOString();
      if (esNueva) {
        await db.citas.add({
          id:               crypto.randomUUID(),
          paciente_id:      pacienteId,
          terapeuta_id:     terapeutaId,
          fecha_hora:       fechaInicioISO,
          duracion_minutos: Number(duracion),
          estado,
          tipo,
          notas,
          created_at:  now,
          updated_at:  now,
          deleted_at:  null,
          sync_status: 'local',
        });
      } else {
        await db.citas.update(data.citaId, {
          paciente_id:      pacienteId,
          terapeuta_id:     terapeutaId,
          fecha_hora:       fechaInicioISO,
          duracion_minutos: Number(duracion),
          estado,
          tipo,
          notas,
          updated_at:  now,
          sync_status: 'local',
        });
      }
      onSave();
    } catch (err) {
      setError('Error al guardar');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm('¿Cancelar esta cita?')) return;
    const now = new Date().toISOString();
    await db.citas.update(data.citaId, {
      deleted_at:  now,
      updated_at:  now,
      sync_status: 'local',
    });
    onSave();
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
            <select value={pacienteId} onChange={e => setPacienteId(e.target.value)}>
              <option value="">— selecciona —</option>
              {pacientes.map(p => (
                <option key={p.id} value={p.id}>{p.nombre}</option>
              ))}
            </select>
          </label>

          <label>Terapeuta
            <select value={terapeutaId} onChange={e => setTerapeutaId(e.target.value)}>
              {terapeutas.map(t => (
                <option key={t.id} value={t.id}>{t.nombre}</option>
              ))}
            </select>
          </label>

          <label>Fecha y hora
            <input type="datetime-local" value={fechaHora}
              onChange={e => setFechaHora(e.target.value)} />
          </label>

          <label>Duración
            <select value={duracion} onChange={e => setDuracion(e.target.value)}>
              {[30, 45, 60, 90].map(m => (
                <option key={m} value={m}>{m} min</option>
              ))}
            </select>
          </label>

          <div className="modal-row">
            <label>Estado
              <select value={estado} onChange={e => setEstado(e.target.value)}>
                {ESTADOS.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>
            <label>Tipo
              <select value={tipo} onChange={e => setTipo(e.target.value)}>
                {TIPOS.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>
          </div>

          <label>Notas
            <textarea rows={3} value={notas}
              onChange={e => setNotas(e.target.value)}
              placeholder="Observaciones opcionales..." />
          </label>
        </div>

        <div className="modal-footer">
          {!esNueva && (
            <button className="btn-delete" onClick={handleDelete}>
              Cancelar cita
            </button>
          )}
          <button className="btn-secondary" onClick={onClose}>Cerrar</button>
          <button className="btn-primary" onClick={handleSave} disabled={saving}>
            {saving ? 'Guardando…' : 'Guardar'}
          </button>
        </div>
      </div>
    </div>
  );
}