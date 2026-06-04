import { useState } from 'react';
import { db } from '../../db/db';
import './BloqueoModal.css';

const MOTIVOS = [
  { value: 'vacaciones',    label: 'Vacaciones'      },
  { value: 'cita_personal', label: 'Cita personal'   },
  { value: 'capacitacion',  label: 'Capacitación'    },
  { value: 'ausencia',      label: 'Ausencia'        },
  { value: 'otro',          label: 'Otro'            },
];

const TIPOS = [
  { value: 'dia_completo', label: 'Día completo'              },
  { value: 'horas',        label: 'Horas específicas'         },
  { value: 'rango_fechas', label: 'Rango de días seguidos'    },
];

const hoy = () => new Date().toISOString().slice(0, 10);

function toISO(dateStr, timeStr = '00:00') {
  return new Date(`${dateStr}T${timeStr}:00`).toISOString();
}

export function BloqueoModal({ terapeutaId, defaultStart, onClose, onSave }) {
  const [tipo,       setTipo]       = useState('dia_completo');
  const [motivo,     setMotivo]     = useState('vacaciones');
  const [fecha,      setFecha]      = useState(defaultStart ?? hoy());
  const [fechaFin,   setFechaFin]   = useState(defaultStart ?? hoy());
  const [horaInicio, setHoraInicio] = useState('09:00');
  const [horaFin,    setHoraFin]    = useState('11:00');
  const [notas,      setNotas]      = useState('');
  const [saving,     setSaving]     = useState(false);
  const [error,      setError]      = useState('');

  const handleSave = async () => {
    setError('');

    let fechaInicioISO, fechaFinISO;

    if (tipo === 'dia_completo') {
      fechaInicioISO = toISO(fecha, '00:00');
      fechaFinISO    = toISO(fecha, '23:59');
    } else if (tipo === 'horas') {
      if (horaInicio >= horaFin) return setError('La hora de fin debe ser mayor a la de inicio');
      fechaInicioISO = toISO(fecha, horaInicio);
      fechaFinISO    = toISO(fecha, horaFin);
    } else {
      // rango_fechas
      if (fechaFin < fecha) return setError('La fecha de fin debe ser posterior a la de inicio');
      fechaInicioISO = toISO(fecha,    '00:00');
      fechaFinISO    = toISO(fechaFin, '23:59');
    }

    setSaving(true);
    try {
      const now = new Date().toISOString();
      await db.bloqueos.add({
        id:           crypto.randomUUID(),
        terapeuta_id: terapeutaId,
        fecha_inicio: fechaInicioISO,
        fecha_fin:    fechaFinISO,
        tipo,
        motivo,
        notas:        notas.trim(),
        created_at:   now,
        updated_at:   now,
        sync_status:  'local',
      });
      onSave();
    } catch {
      setError('Error al guardar el bloqueo');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bm-overlay" onClick={onClose}>
      <div className="bm-card" onClick={e => e.stopPropagation()}>
        <div className="bm-header">
          <h3>Agregar bloqueo</h3>
          <button className="bm-close" onClick={onClose}>✕</button>
        </div>

        {error && <p className="bm-error">{error}</p>}

        <div className="bm-body">

          {/* Tipo de bloqueo */}
          <div className="bm-tipo-grid">
            {TIPOS.map(t => (
              <button
                key={t.value}
                className={`bm-tipo-btn ${tipo === t.value ? 'active' : ''}`}
                onClick={() => setTipo(t.value)}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Fecha(s) */}
          {tipo === 'dia_completo' && (
            <label>Fecha
              <input type="date" value={fecha} min={hoy()}
                onChange={e => setFecha(e.target.value)} />
            </label>
          )}

          {tipo === 'horas' && (
            <>
              <label>Fecha
                <input type="date" value={fecha} min={hoy()}
                  onChange={e => setFecha(e.target.value)} />
              </label>
              <div className="bm-row">
                <label>Hora inicio
                  <input type="time" value={horaInicio}
                    onChange={e => setHoraInicio(e.target.value)} />
                </label>
                <label>Hora fin
                  <input type="time" value={horaFin}
                    onChange={e => setHoraFin(e.target.value)} />
                </label>
              </div>
            </>
          )}

          {tipo === 'rango_fechas' && (
            <div className="bm-row">
              <label>Desde
                <input type="date" value={fecha} min={hoy()}
                  onChange={e => setFecha(e.target.value)} />
              </label>
              <label>Hasta
                <input type="date" value={fechaFin} min={fecha}
                  onChange={e => setFechaFin(e.target.value)} />
              </label>
            </div>
          )}

          {/* Motivo */}
          <label>Motivo
            <select value={motivo} onChange={e => setMotivo(e.target.value)}>
              {MOTIVOS.map(m => (
                <option key={m.value} value={m.value}>{m.label}</option>
              ))}
            </select>
          </label>

          {/* Notas opcionales */}
          <label>Notas <span className="bm-optional">(opcional)</span>
            <input type="text" value={notas} placeholder="Ej. Congreso anual"
              onChange={e => setNotas(e.target.value)} />
          </label>

        </div>

        <div className="bm-footer">
          <button className="btn-secondary" onClick={onClose}>Cancelar</button>
          <button className="btn-primary" onClick={handleSave} disabled={saving}>
            {saving ? 'Guardando…' : 'Guardar bloqueo'}
          </button>
        </div>
      </div>
    </div>
  );
}