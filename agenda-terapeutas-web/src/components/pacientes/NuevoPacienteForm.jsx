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
      setStatus('Paciente guardado');
      setForm({ nombre: '', email: '', telefono: '', fecha_nacimiento: '', notas_generales: '' });
      onCreado?.(paciente); // notifica al padre con el paciente creado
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

  return (
    <div style={compact ? {} : {
      background: '#fff', border: '1px solid #eee',
      borderRadius: 10, padding: '1.25rem',
    }}>
      {!compact && <h3 style={{ margin: '0 0 1rem' }}>Nuevo paciente</h3>}

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
        <input
          type="text"
          placeholder="Nombre completo *"
          required
          {...field('nombre')}
        />
        <input
          type="email"
          placeholder="Email"
          {...field('email')}
        />
        <input
          type="tel"
          placeholder="Teléfono"
          {...field('telefono')}
        />
        <input
          type="date"
          title="Fecha de nacimiento"
          {...field('fecha_nacimiento')}
        />
        <textarea
          placeholder="Notas generales"
          rows={compact ? 2 : 3}
          {...field('notas_generales')}
        />

        {error  && <p style={{ color: '#c0392b', fontSize: 13, margin: 0 }}>{error}</p>}
        {status && <p style={{ color: '#0F6E56', fontSize: 13, margin: 0 }}>{status}</p>}

        <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
          {onCancelar && (
            <button type="button" className="btn-secondary" onClick={onCancelar}>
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