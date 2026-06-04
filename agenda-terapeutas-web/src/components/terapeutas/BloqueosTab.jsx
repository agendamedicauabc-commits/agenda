import { useState, useEffect } from 'react';
import { db } from '../../db/db';
import { BloqueoModal } from './BloqueoModal';
import './BloqueosTab.css';

const TIPO_LABEL = {
  dia_completo: 'Día completo',
  horas:        'Horas específicas',
  rango_fechas: 'Rango de días',
};

const MOTIVO_COLOR = {
  vacaciones:       { bg: '#E6F1FB', color: '#185FA5' },
  cita_personal:    { bg: '#EEEDFE', color: '#534AB7' },
  capacitacion:     { bg: '#E1F5EE', color: '#0F6E56' },
  ausencia:         { bg: '#FAECE7', color: '#993C1D' },
  otro:             { bg: '#F1EFE8', color: '#5F5E5A' },
};

export function BloqueosTab({ terapeutaId }) {
  const [bloqueos, setBloqueos] = useState([]);
  const [modal,    setModal]    = useState(false);

  const load = async () => {
    const lista = await db.bloqueos
      .where('terapeuta_id').equals(terapeutaId)
      .toArray();
    lista.sort((a, b) => new Date(a.fecha_inicio) - new Date(b.fecha_inicio));
    setBloqueos(lista);
  };

  useEffect(() => { load(); }, [terapeutaId]);

  const handleDelete = async (id) => {
    if (!confirm('¿Eliminar este bloqueo?')) return;
    await db.bloqueos.delete(id);
    load();
  };

  const proximos  = bloqueos.filter(b => new Date(b.fecha_fin) >= new Date());
  const pasados   = bloqueos.filter(b => new Date(b.fecha_fin) <  new Date());

  return (
    <div className="bloqueos-wrapper">
      <div className="bloqueos-header">
        <p className="bloqueos-hint">
          Los bloqueos impiden que se agenden citas en ese período.
        </p>
        <button className="btn-primary" onClick={() => setModal(true)}>
          + Agregar bloqueo
        </button>
      </div>

      {proximos.length === 0 && pasados.length === 0 && (
        <p className="bloqueos-empty">Sin bloqueos registrados.</p>
      )}

      {proximos.length > 0 && (
        <>
          <p className="bloqueos-section-label">Próximos y activos</p>
          {proximos.map(b => (
            <BloqueoRow key={b.id} bloqueo={b} onDelete={handleDelete} />
          ))}
        </>
      )}

      {pasados.length > 0 && (
        <>
          <p className="bloqueos-section-label pasados-label">Pasados</p>
          {pasados.map(b => (
            <BloqueoRow key={b.id} bloqueo={b} onDelete={handleDelete} faded />
          ))}
        </>
      )}

      {modal && (
        <BloqueoModal
          terapeutaId={terapeutaId}
          onClose={() => setModal(false)}
          onSave={() => { setModal(false); load(); }}
        />
      )}
    </div>
  );
}

function BloqueoRow({ bloqueo: b, onDelete, faded }) {
  const motivo = MOTIVO_COLOR[b.motivo] ?? MOTIVO_COLOR.otro;
  const esRango = b.tipo === 'rango_fechas';
  const esDia   = b.tipo === 'dia_completo';

  const formatFecha = (iso) =>
    new Date(iso).toLocaleDateString('es-MX', {
      weekday: 'short', day: '2-digit', month: 'short', year: 'numeric',
    });

  const formatHora = (iso) =>
    new Date(iso).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });

  return (
    <div className={`bloqueo-row ${faded ? 'bloqueo-faded' : ''}`}>
      <div className="bloqueo-main">
        <div className="bloqueo-fechas">
          {esRango ? (
            <span>{formatFecha(b.fecha_inicio)} → {formatFecha(b.fecha_fin)}</span>
          ) : esDia ? (
            <span>{formatFecha(b.fecha_inicio)}</span>
          ) : (
            <span>
              {formatFecha(b.fecha_inicio)} · {formatHora(b.fecha_inicio)} – {formatHora(b.fecha_fin)}
            </span>
          )}
        </div>
        <div className="bloqueo-meta">
          <span className="bloqueo-tipo">{TIPO_LABEL[b.tipo]}</span>
          {b.notas && <span className="bloqueo-notas">· {b.notas}</span>}
        </div>
      </div>
      <div className="bloqueo-right">
        <span className="bloqueo-motivo-badge" style={{ background: motivo.bg, color: motivo.color }}>
          {b.motivo.replace('_', ' ')}
        </span>
        <button className="bloqueo-delete" onClick={() => onDelete(b.id)}>✕</button>
      </div>
    </div>
  );
}