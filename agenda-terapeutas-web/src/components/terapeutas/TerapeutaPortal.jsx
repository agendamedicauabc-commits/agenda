import { useState, useEffect, useCallback } from 'react';
import { authService } from '../../services/authService';
import { Calendar, dateFnsLocalizer } from 'react-big-calendar';
import { format, parse, startOfWeek, getDay } from 'date-fns';
import { es } from 'date-fns/locale';
import 'react-big-calendar/lib/css/react-big-calendar.css';
import { CitaModal }      from '../calendar/CitaModal';
import { MisPacientes }   from './MisPacientes';
import { ExpedienteView } from '../pacientes/ExpedienteView';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

async function apiFetch(path, options = {}) {
  const res = await authService.fetchWithAuth(`${API_URL}${path}`, options);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? `Error ${res.status}`);
  }
  return res.json();
}

const localizer = dateFnsLocalizer({
  format, parse,
  startOfWeek: () => startOfWeek(new Date(), { weekStartsOn: 1 }),
  getDay, locales: { es },
});

const messages = {
  previous: '‹', next: '›', today: 'Hoy',
  month: 'Mes', week: 'Semana', day: 'Día',
  noEventsInRange: 'Sin citas', event: 'Cita',
};

const ESTADO_BADGE = {
  pendiente:  { label: 'Pendiente',  cls: 'badge-pendiente'  },
  confirmada: { label: 'Confirmada', cls: 'badge-confirmada' },
  cancelada:  { label: 'Cancelada',  cls: 'badge-cancelada'  },
  completada: { label: 'Completada', cls: 'badge-completada' },
};
const handleRecordatorio = (cita, canal) => {
  const fecha = new Date(cita.fecha_hora).toLocaleDateString('es-MX', {
    weekday: 'long', day: '2-digit', month: 'long',
  });
  const hora = new Date(cita.fecha_hora).toLocaleTimeString('es-MX', {
    hour: '2-digit', minute: '2-digit',
  });

  const mensaje = `Hola ${cita.paciente_nombre}, te recordamos tu cita con ${terapeuta.nombre} el *${fecha}* a las *${hora}*. ¡Te esperamos!`;

  if (canal === 'whatsapp') {
    // Necesita el teléfono del paciente
    const paciente = pacientes.find(p => p.id === cita.paciente_id);
    const telefono = paciente?.telefono?.replace(/\D/g, ''); // solo números
    if (!telefono) return alert('El paciente no tiene teléfono registrado');
    const url = `https://wa.me/52${telefono}?text=${encodeURIComponent(mensaje)}`;
    window.open(url, '_blank');
  }

  if (canal === 'email') {
    const paciente = pacientes.find(p => p.id === cita.paciente_id);
    if (!paciente?.email) return alert('El paciente no tiene email registrado');
    // Opción A: mailto simple (sin backend)
    const subject = encodeURIComponent('Recordatorio de tu cita');
    const body    = encodeURIComponent(mensaje);
    window.open(`mailto:${paciente.email}?subject=${subject}&body=${body}`);
  }
};

export function TerapeutaPortal() {
  const [terapeuta,         setTerapeuta]         = useState(null);
  const [citas,             setCitas]             = useState([]);
  const [pacientes,         setPacientes]         = useState([]);
  const [tab,               setTab]               = useState('agenda');
  const [view,              setView]              = useState('week');
  const [date,              setDate]              = useState(new Date());
  const [error,             setError]             = useState('');
  const [loading,           setLoading]           = useState(true);
  const [modalCita,         setModalCita]         = useState(null);
  const [selectedPacienteId, setSelectedPacienteId] = useState(null);
  const [horMap,    setHorMap]    = useState({});
  const [savingHor, setSavingHor] = useState(false);

  const DIAS = [
  { value: 1, label: 'Lunes'     },
  { value: 2, label: 'Martes'    },
  { value: 3, label: 'Miércoles' },
  { value: 4, label: 'Jueves'    },
  { value: 5, label: 'Viernes'   },
  { value: 6, label: 'Sábado'    },
  { value: 0, label: 'Domingo'   },
];
const HORAS = Array.from({ length: 29 }, (_, i) => {
  const h = Math.floor(i / 2) + 7;
  const m = i % 2 === 0 ? '00' : '30';
  return `${String(h).padStart(2, '0')}:${m}`;
});

  const loadData = useCallback(async () => {
    setError('');
    try {
      const { terapeuta: ter } = await apiFetch('/terapeutas/perfil/me');
      setTerapeuta(ter);
      // Dentro del try de loadData, después de setTerapeuta(ter):
const hors = ter.horarios ?? [];
const map  = {};
DIAS.forEach(d => {
  const existing = hors.find(h => h.dia_semana === d.value);
  map[d.value] = existing
    ? { activo: true,  hora_inicio: existing.hora_inicio.slice(0, 5), hora_fin: existing.hora_fin.slice(0, 5) }
    : { activo: false, hora_inicio: '09:00', hora_fin: '18:00' };
});
setHorMap(map);
      const [{ citas: misCitas }, { pacientes: misPacientes }] = await Promise.all([
        apiFetch(`/citas?terapeuta_id=${ter.id}`),
        apiFetch('/pacientes'),
      ]);

      setCitas(misCitas);
      setPacientes(misPacientes);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const events = citas.map(c => ({
    id:       c.id,
    title:    c.paciente_nombre ?? 'Paciente',
    start:    new Date(c.fecha_hora),
    end:      new Date(new Date(c.fecha_hora).getTime() + (c.duracion_minutos ?? 60) * 60000),
    resource: c,
  }));

  const eventPropGetter = (event) => {
    const clases = {
      pendiente:  'event-pendiente',
      confirmada: 'event-confirmada',
      cancelada:  'event-cancelada',
      completada: 'event-completada',
    };
    return { className: clases[event.resource?.estado] ?? 'event-pendiente' };
  };
const handleSaveHorarios = async () => {
  setSavingHor(true);
  try {
    await apiFetch(`/terapeutas/${terapeuta.id}/horarios`, {
      method: 'PUT',
      body: JSON.stringify({
        horarios: DIAS.map(d => ({
          dia_semana:  d.value,
          hora_inicio: horMap[d.value].hora_inicio,
          hora_fin:    horMap[d.value].hora_fin,
          activo:      horMap[d.value].activo,
        })),
      }),
    });
    loadData();
  } catch (e) {
    setError(e.message);
  } finally {
    setSavingHor(false);
  }
};

const updateHor = (dia, field, value) =>
  setHorMap(m => ({ ...m, [dia]: { ...m[dia], [field]: value } }));
const handleSelectSlot = ({ start }) => {
  const horariosTerapeuta = terapeuta.horarios ?? [];

  if (horariosTerapeuta.length > 0) {
    const diaSemana = new Date(start).getDay();

    if (view === 'month') {
      const trabajaEseDia = horariosTerapeuta.some(h => h.dia_semana === diaSemana);
      if (!trabajaEseDia) {
        alert('❌ No tienes disponibilidad ese día');
        return;
      }
      const horarioDelDia = horariosTerapeuta.find(h => h.dia_semana === diaSemana);
      const [hIni, mIni]  = horarioDelDia.hora_inicio.split(':').map(Number);
      const startConHora  = new Date(start);
      startConHora.setHours(hIni, mIni, 0, 0);
      setModalCita({ start: startConHora, citaId: null, terapeuta_id: terapeuta.id });
      return;
    }

    const hora     = new Date(start).getHours();
    const minutos  = new Date(start).getMinutes();
    const totalMin = hora * 60 + minutos;

    const dentroDeHorario = horariosTerapeuta.some(h => {
      const [hIni, mIni] = h.hora_inicio.split(':').map(Number);
      const [hFin, mFin] = h.hora_fin.split(':').map(Number);
      const inicioMin    = hIni * 60 + mIni;
      const finMin       = hFin * 60 + mFin;
      return h.dia_semana === diaSemana && totalMin >= inicioMin && totalMin < finMin;
    });

    if (!dentroDeHorario) {
      alert('❌ No tienes disponibilidad en este horario');
      return;
    }
  }

  setModalCita({ start, citaId: null, terapeuta_id: terapeuta.id });
};
  const handleSelectEvent = (event)     => setModalCita({ ...event.resource, citaId: event.id });

  const handleChangeTab = (id) => {
    setTab(id);
    setSelectedPacienteId(null); // limpiar expediente al cambiar tab
  };

  const ahora    = new Date();
  const proximas = citas
    .filter(c => new Date(c.fecha_hora) > ahora && c.estado !== 'cancelada')
    .sort((a, b) => new Date(a.fecha_hora) - new Date(b.fecha_hora));
  const citasHoy = citas.filter(c =>
    new Date(c.fecha_hora).toDateString() === ahora.toDateString()
  );

  if (loading) return <div style={{ padding: '2rem', color: '#888' }}>Cargando tu portal…</div>;
  if (error)   return <div style={{ padding: '2rem', color: '#a32d2d' }}>{error}</div>;
  if (!terapeuta) return <div style={{ padding: '2rem' }}>No tienes un perfil de terapeuta asignado.</div>;

  return (
    <div style={{ padding: '1.5rem', maxWidth: 1100, margin: '0 auto' }}>

      {/* ── Header ─────────────────────────────────────────────────── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.5rem' }}>
        <div style={{
          width: 52, height: 52, borderRadius: '50%',
          background: '#E1F5EE', color: '#0F6E56',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 22, fontWeight: 700, flexShrink: 0,
        }}>
          {terapeuta.nombre.charAt(0).toUpperCase()}
        </div>
        <div>
          <h2 style={{ margin: 0, fontSize: '1.25rem' }}>{terapeuta.nombre}</h2>
          <span style={{ color: '#888', fontSize: 14 }}>
            {terapeuta.especialidad || 'Terapeuta'} · {citasHoy.length} cita{citasHoy.length !== 1 ? 's' : ''} hoy
          </span>
        </div>
      </div>

      {/* ── Stats ──────────────────────────────────────────────────── */}
      <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
        {[
          { label: 'Citas hoy',     value: citasHoy.length  },
          { label: 'Próximas',      value: proximas.length  },
          { label: 'Mis pacientes', value: pacientes.length },
          { label: 'Total citas',   value: citas.length     },
        ].map(s => (
          <div key={s.label} style={{
            background: '#fff', border: '0.5px solid #e5e4de', borderRadius: 10,
            padding: '0.75rem 1.25rem', minWidth: 110, textAlign: 'center',
          }}>
            <div style={{ fontSize: 24, fontWeight: 700, color: '#0F6E56' }}>{s.value}</div>
            <div style={{ fontSize: 12, color: '#888' }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* ── Tabs ───────────────────────────────────────────────────── */}
      <div style={{
        display: 'flex', gap: '4px',
        borderBottom: '0.5px solid #e5e4de',
        marginBottom: '1.25rem',
      }}>
        {[
          { id: 'agenda',    label: 'Mi agenda'                          },
          { id: 'proximas',  label: `Próximas (${proximas.length})`      },
          { id: 'pacientes', label: `Mis pacientes (${pacientes.length})` },
          { id: 'horario', label: 'Mi horario' }
        ].map(t => (
          <button key={t.id}
            onClick={() => handleChangeTab(t.id)}
            style={{
              padding: '8px 16px', border: 'none', cursor: 'pointer',
              background: 'none', fontSize: 13,
              fontWeight: tab === t.id ? 500 : 400,
              color:      tab === t.id ? '#1D9E75' : '#888780',
              borderBottom: tab === t.id ? '2px solid #1D9E75' : '2px solid transparent',
              marginBottom: '-0.5px',
            }}>
            {t.label}
          </button>
        ))}
      </div>

      {/* ── Tab: Agenda ─────────────────────────────────────────────── */}
      {tab === 'agenda' && (
        <>
          <Calendar
            localizer={localizer}
            culture="es"
            messages={messages}
            events={events}
            view={view}
            date={date}
            onView={setView}
            onNavigate={setDate}
            defaultView="week"
            views={['month', 'week', 'day']}
            step={30}
            timeslots={2}
            min={new Date(0, 0, 0, 7, 0)}
            max={new Date(0, 0, 0, 21, 0)}
            selectable
            onSelectSlot={handleSelectSlot}
            onSelectEvent={handleSelectEvent}
            eventPropGetter={eventPropGetter}
            style={{ height: 580 }}
          />

          {modalCita && (
           <CitaModal
    data={modalCita}
    terapeutas={[terapeuta]}
    horarios={terapeuta.horarios ?? []}  // ← agrega
    bloqueos={[]}  // puedes cargar bloqueos del terapeuta si lo necesitas
    onClose={() => setModalCita(null)}
    onSave={() => { setModalCita(null); loadData(); }}
  />
          )}
        </>
      )}

      {/* ── Tab: Próximas citas ──────────────────────────────────────── */}
      {tab === 'proximas' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {proximas.length === 0 ? (
            <p style={{ color: '#888', fontSize: 14 }}>Sin citas próximas.</p>
          ) : proximas.map(cita => {
            const badge = ESTADO_BADGE[cita.estado] ?? ESTADO_BADGE.pendiente;
            return (
              <div key={cita.id} style={{
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                padding: '12px 16px',
                background: '#fff', border: '0.5px solid #e5e4de', borderRadius: 8,
                gap: '1rem',
              }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                  <span style={{ fontWeight: 500, fontSize: 14 }}>{cita.paciente_nombre}</span>
                  <span style={{ fontSize: 13, color: '#888' }}>
                    {new Date(cita.fecha_hora).toLocaleDateString('es-MX', {
                      weekday: 'short', day: '2-digit', month: 'short',
                    })} · {new Date(cita.fecha_hora).toLocaleTimeString('es-MX', {
                      hour: '2-digit', minute: '2-digit',
                    })} · {cita.duracion_minutos ?? 60} min · {cita.tipo}
                  </span>
                </div>
                <span className={`badge ${badge.cls}`} style={{
                  fontSize: 11, padding: '3px 8px', borderRadius: 6, flexShrink: 0,
                }}>
                  {badge.label}
                </span>
<div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
  <span className={`badge ${badge.cls}`}>{badge.label}</span>
  <button
    onClick={() => handleRecordatorio(cita, 'whatsapp')}
    title="Recordatorio WhatsApp"
    style={{ background: '#25D366', color: '#fff', border: 'none',
             borderRadius: 6, padding: '4px 10px', cursor: 'pointer', fontSize: 12 }}>
    WhatsApp
  </button>
  <button
    onClick={() => handleRecordatorio(cita, 'email')}
    title="Recordatorio Email"
    style={{ background: '#4A90D9', color: '#fff', border: 'none',
             borderRadius: 6, padding: '4px 10px', cursor: 'pointer', fontSize: 12 }}>
    Email
  </button>
</div>
              </div>
            );
          })}
        </div>
      )}
{tab === 'horario' && (
  <div style={{ maxWidth: 500 }}>
    <p style={{ color: '#888', fontSize: 13, marginBottom: '1rem' }}>
      Activa los días en que atiendes y ajusta tu horario.
    </p>
    {DIAS.map(dia => {
      const h = horMap[dia.value] ?? { activo: false, hora_inicio: '09:00', hora_fin: '18:00' };
      return (
        <div key={dia.value} style={{
          display: 'flex', alignItems: 'center', gap: '1rem',
          padding: '10px 14px', marginBottom: 6,
          background: '#fff', border: '0.5px solid #e5e4de', borderRadius: 8,
          opacity: h.activo ? 1 : 0.5,
        }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 100, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={h.activo}
              onChange={e => updateHor(dia.value, 'activo', e.target.checked)}
            />
            <span style={{ fontSize: 13, fontWeight: h.activo ? 500 : 400 }}>{dia.label}</span>
          </label>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', opacity: h.activo ? 1 : 0.4 }}>
            <select
              value={h.hora_inicio}
              disabled={!h.activo}
              onChange={e => updateHor(dia.value, 'hora_inicio', e.target.value)}
              style={{ padding: '4px 6px', borderRadius: 6, border: '1px solid #ddd', fontSize: 13 }}
            >
              {HORAS.map(hr => <option key={hr} value={hr}>{hr}</option>)}
            </select>
            <span style={{ color: '#aaa', fontSize: 12 }}>—</span>
            <select
              value={h.hora_fin}
              disabled={!h.activo}
              onChange={e => updateHor(dia.value, 'hora_fin', e.target.value)}
              style={{ padding: '4px 6px', borderRadius: 6, border: '1px solid #ddd', fontSize: 13 }}
            >
              {HORAS.map(hr => <option key={hr} value={hr}>{hr}</option>)}
            </select>
          </div>
        </div>
      );
    })}

    <button
      onClick={handleSaveHorarios}
      disabled={savingHor}
      className="btn-primary"
      style={{ marginTop: '1rem', width: '100%' }}
    >
      {savingHor ? 'Guardando…' : 'Guardar horarios'}
    </button>
  </div>
)}
      {/* ── Tab: Mis pacientes ───────────────────────────────────────── */}
      {tab === 'pacientes' && !selectedPacienteId && (
        <MisPacientes
          terapeutaId={terapeuta.id}
          onSelectPaciente={id => setSelectedPacienteId(id)}
        />
      )}

      {tab === 'pacientes' && selectedPacienteId && (
        <ExpedienteView
          pacienteId={selectedPacienteId}
          onBack={() => setSelectedPacienteId(null)}
        />
      )}

    </div>
  );
}

export default TerapeutaPortal;