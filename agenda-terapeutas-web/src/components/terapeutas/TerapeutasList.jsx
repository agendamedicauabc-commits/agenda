import { useState, useEffect } from 'react';
import { authService } from '../../services/authService';
import './TerapeutasList.css';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

async function apiFetch(path, options = {}) {
  const res = await authService.fetchWithAuth(`${API_URL}${path}`, options);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? `Error ${res.status}`);
  }
  return res.json();
}

export function TerapeutasList({ onSelectTerapeuta }) {
  const [terapeutas, setTerapeutas] = useState([]);
  const [busqueda,   setBusqueda]   = useState('');
  const [loading,    setLoading]    = useState(true);
  const [showForm,   setShowForm]   = useState(false);
  const [form,       setForm]       = useState({ nombre: '', especialidad: '', telefono: '', email: '', password: '' });
  const [saving,     setSaving]     = useState(false);
  const [error,      setError]      = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const { terapeutas: lista } = await apiFetch('/terapeutas');
      setTerapeutas(lista);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const filtrados = terapeutas.filter(t =>
    t.nombre.toLowerCase().includes(busqueda.toLowerCase()) ||
    (t.especialidad ?? '').toLowerCase().includes(busqueda.toLowerCase())
  );

  const handleCreate = async () => {
    if (!form.nombre.trim()) return setError('El nombre es obligatorio');
    setSaving(true);
    setError('');
    try {
      const { terapeuta } = await apiFetch('/terapeutas', {
        method: 'POST',
        body: JSON.stringify({
          nombre:       form.nombre.trim(),
          email:        form.email.trim() || null,
          password:     form.password.trim() || null,
          especialidad: form.especialidad.trim() || null,
          telefono:     form.telefono.trim()     || null,
        }),
      });
      setForm({ nombre: '', especialidad: '', telefono: '', email: '', password: '' });
      setShowForm(false);
      await load();
      onSelectTerapeuta(terapeuta.id); // ir directo a horarios
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="ter-list-wrapper">
      <div className="ter-list-header">
        <h2>Terapeutas</h2>
        <div className="ter-list-actions">
          <input
            type="search"
            placeholder="Buscar…"
            value={busqueda}
            onChange={e => setBusqueda(e.target.value)}
            className="ter-search"
          />
          <button className="btn-primary" onClick={() => { setShowForm(s => !s); setError(''); }}>
            {showForm ? 'Cancelar' : '+ Nuevo'}
          </button>
        </div>
      </div>

      {showForm && (
        <div className="ter-new-form">
          <h3>Nuevo terapeuta</h3>
          {error && <p className="ter-error">{error}</p>}
          <div className="ter-form-row">
            {[
              { key: 'nombre',       label: 'Nombre',       placeholder: 'Dr. Martínez'        },
              { key: 'email',        label: 'Email',        placeholder: 'correo@ejemplo.com'  },
              { key: 'password',     label: 'Contraseña',   placeholder: 'Opcional, se usa por defecto si queda vacía' },
              { key: 'especialidad', label: 'Especialidad', placeholder: 'Psicología clínica'  },
              { key: 'telefono',     label: 'Teléfono',     placeholder: '664-000-0000'         },
            ].map(({ key, label, placeholder }) => (
              <label key={key}>{label}
                <input
                  type={key === 'telefono' ? 'tel' : key === 'email' ? 'email' : key === 'password' ? 'password' : 'text'}
                  placeholder={placeholder}
                  value={form[key]}
                  onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))}
                />
              </label>
            ))}
          </div>
          <button className="btn-primary" onClick={handleCreate} disabled={saving}>
            {saving ? 'Guardando…' : 'Crear y configurar horarios →'}
          </button>
        </div>
      )}

      {loading ? (
        <p className="ter-empty">Cargando…</p>
      ) : filtrados.length === 0 ? (
        <p className="ter-empty">
          {busqueda ? 'Sin resultados.' : 'No hay terapeutas registrados.'}
        </p>
      ) : (
        <div className="ter-grid">
          {filtrados.map(t => (
            <button
              key={t.id}
              className={`ter-card ${!t.activo ? 'ter-card-inactive' : ''}`}
              onClick={() => onSelectTerapeuta(t.id)}
            >
              <div className="ter-avatar" style={{ background: t.activo ? '#E1F5EE' : '#F1EFE8' }}>
                <span style={{ color: t.activo ? '#0F6E56' : '#888780' }}>
                  {t.nombre.charAt(0).toUpperCase()}
                </span>
              </div>
              <div className="ter-info">
                <span className="ter-nombre">{t.nombre}</span>
                <span className="ter-sub">{t.especialidad || '—'}</span>
                <span className="ter-sub">{t.email || '—'}</span>
                <span className="ter-sub">{t.telefono     || '—'}</span>
              </div>
              <div className="ter-right">
                <span className={`ter-badge ${t.activo ? 'badge-activo' : 'badge-inactivo'}`}>
                  {t.activo ? 'Activo' : 'Inactivo'}
                </span>
                <span className="ter-arrow">›</span>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}