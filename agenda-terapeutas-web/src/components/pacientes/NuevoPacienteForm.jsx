import { useState } from 'react';
import { pacientesService } from '../../services/pacientesService';

export function NuevoPacienteForm({ onCreado, onCancelar, compact = false }) {
  const [form, setForm] = useState({
    nombre: '', email: '', telefono: '',
    fecha_nacimiento: '', notas_generales: '',
  });
  const [saving,  setSaving]  = useState(false);
  const [error,   setError]   = useState('');
  const [status,  setStatus]  = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(''); setStatus('');
    const nombreTrim = form.nombre.trim();
    if (!nombreTrim) return setError('El nombre es obligatorio');

    setSaving(true);
    try {
      const { paciente } = await pacientesService.crear({
        nombre:           nombreTrim,
        email:            form.email.trim()           || null,
        telefono:         form.telefono.trim()        || null,
        fecha_nacimiento: form.fecha_nacimiento       || null,
        notas_generales:  form.notas_generales.trim() || null,
      });
      setStatus('¡Paciente guardado con éxito!');
      setForm({ nombre: '', email: '', telefono: '', fecha_nacimiento: '', notas_generales: '' });
      onCreado?.(paciente);
    } catch (e) {
      setError(e.message ?? 'Error al guardar el paciente');
    } finally {
      setSaving(false);
    }
  };

  const field = (key) => ({
    value: form[key],
    onChange: e => setForm(f => ({ ...f, [key]: e.target.value })),
  });

  // Si es compacto no envuelve en la tarjeta principal, de lo contrario usa las clases globales
  const containerClass = compact ? "" : "form-section paciente-form-card";

  return (
    <div className={containerClass}>
      {!compact && <h2>Nuevo paciente</h2>}

      <form onSubmit={handleSubmit}>
        <label>
          <span>Nombre completo *</span>
          <input
            type="text"
            placeholder="Ej. María Pérez"
            required
            {...field('nombre')}
          />
        </label>

        <label>
          <span>Correo electrónico</span>
          <input
            type="email"
            placeholder="ejemplo@correo.com"
            {...field('email')}
          />
        </label>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '14px' }}>
          <label>
            <span>Teléfono</span>
            <input
              type="tel"
              placeholder="664 123 4567"
              {...field('telefono')}
            />
          </label>

          <label>
            <span>Fecha de nacimiento</span>
            <input
              type="date"
              {...field('fecha_nacimiento')}
            />
          </label>
        </div>

        <label>
          <span>Notas generales</span>
          <textarea
            placeholder="Alergias, antecedentes o comentarios importantes..."
            rows={compact ? 2 : 3}
            {...field('notas_generales')}
          />
        </label>

        {error  && <div className="status error">{error}</div>}
        {status && <div className="status success">{status}</div>}

        <div style={{ display: 'flex', gap: '10px', marginTop: '8px', justifyContent: 'flex-end' }}>
          {onCancelar && (
            <button type="button" className="btn-secondary" onClick={onCancelar} style={{ width: 'auto' }}>
              Cancelar
            </button>
          )}
          <button type="submit" className="btn-primary" disabled={saving}>
            {saving ? 'Guardando…' : 'Guardar paciente'}
          </button>
        </div>
      </form>
    </div>
  );
}