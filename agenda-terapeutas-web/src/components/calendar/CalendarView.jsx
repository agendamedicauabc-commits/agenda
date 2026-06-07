import { useState, useEffect, useCallback } from 'react';
import { Calendar, dateFnsLocalizer } from 'react-big-calendar';
import { format, parse, startOfWeek, getDay } from 'date-fns';
import { es } from 'date-fns/locale';
import 'react-big-calendar/lib/css/react-big-calendar.css';
import { authService } from '../../services/authService';
import { CitaModal } from './CitaModal';
import './CalendarView.css';
import { BloqueoModal } from '../terapeutas/BloqueoModal';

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
  format,
  parse,
  startOfWeek: () => startOfWeek(new Date(), { weekStartsOn: 1 }),
  getDay,
  locales: { es },
});

const messages = {
  allDay: 'Todo el día', previous: '‹', next: '›', today: 'Hoy',
  month: 'Mes', week: 'Semana', day: 'Día', agenda: 'Agenda',
  date: 'Fecha', time: 'Hora', event: 'Cita', noEventsInRange: 'Sin citas en este rango',
};

export function CalendarView() {
  const [events,       setEvents]       = useState([]);
  const [terapeutas,   setTerapeutas]   = useState([]);
  const [filtroId,     setFiltroId]     = useState('todos');
  const [blockedSlots, setBlocked]      = useState({});
  const [bloqueos,     setBloqueos]     = useState({});
  const [modal,        setModal]        = useState({ open: false, data: null });
  const [view,         setView]         = useState('week');
  const [date,         setDate]         = useState(new Date());
  const [slotMenu,     setSlotMenu]     = useState({ open: false, start: null });
  const [bloqueoModal, setBloqueoModal] = useState({ open: false, start: null });

  const loadData = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (filtroId !== 'todos') params.set('terapeuta_id', filtroId);

      const [{ citas }, { terapeutas: tList }] = await Promise.all([
        apiFetch(`/citas?${params}`),
        apiFetch('/terapeutas?soloActivos=true'),
      ]);

      setTerapeutas(tList);

      // Construir eventos para react-big-calendar
      const evs = citas.map(c => ({
        id:       c.id,
        title:    c.paciente_nombre ?? 'Paciente',
        start:    new Date(c.fecha_hora),
        end:      new Date(new Date(c.fecha_hora).getTime() + (c.duracion_minutos ?? 60) * 60000),
        resource: c,
      }));
      setEvents(evs);

      // Horarios por terapeuta (vienen dentro de cada terapeuta)
      const hMap = {};
      tList.forEach(t => {
        if (t.horarios) hMap[t.id] = t.horarios;
      });
      setBlocked(hMap);

      // Bloqueos — necesitamos un endpoint, por ahora cargamos por terapeuta si hay filtro
      if (filtroId !== 'todos') {
        try {
          const { bloqueos: bList } = await apiFetch(`/bloqueos?terapeuta_id=${filtroId}`);
          setBloqueos({ [filtroId]: bList });
        } catch {
          setBloqueos({});
        }
      } else {
        setBloqueos({});
      }
    } catch (e) {
      console.error('Error cargando calendario:', e.message);
    }
  }, [filtroId]);

  useEffect(() => { loadData(); }, [loadData]);
const handleSelectSlot = ({ start, action }) => {
  if (filtroId !== 'todos') {

    // ── Validar bloqueos ──────────────────────────────────────────
    const bloqueosDelTerapeuta = bloqueos[filtroId] ?? [];
    const slotTime = new Date(start).getTime();
    const hasBloqueo = bloqueosDelTerapeuta.some(b => {
      const bloqInicio = new Date(b.fecha_inicio).getTime();
      const bloqFin    = new Date(b.fecha_fin).getTime();
      return slotTime >= bloqInicio && slotTime < bloqFin;
    });
    if (hasBloqueo) {
      alert('❌ Este horario está bloqueado por el terapeuta');
      return;
    }

    // ── Validar horario disponible ────────────────────────────────
    const horariosTerapeuta = blockedSlots[filtroId] ?? [];

    if (horariosTerapeuta.length > 0) {
      const diaSemana = new Date(start).getDay();

      if (view === 'month') {
        // En mes: verificar si el terapeuta trabaja ese día de la semana
        const trabajaEseDia = horariosTerapeuta.some(h => h.dia_semana === diaSemana);
        if (!trabajaEseDia) {
          alert('❌ El terapeuta no atiende ese día');
          return;
        }
        // En mes abrimos directo el modal con la hora de inicio del horario ese día
        const horarioDelDia = horariosTerapeuta.find(h => h.dia_semana === diaSemana);
        const [hIni, mIni]  = horarioDelDia.hora_inicio.split(':').map(Number);
        const startConHora  = new Date(start);
        startConHora.setHours(hIni, mIni, 0, 0);
        setModal({ open: true, data: { start: startConHora, citaId: null } });
        return;
      }

      // En semana y día: validar hora específica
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
        alert('❌ El terapeuta no tiene disponibilidad en este horario');
        return;
      }
    }

    setSlotMenu({ open: true, start });

  } else {
    setModal({ open: true, data: { start, citaId: null } });
  }
};
  const handleSelectEvent = (event) => {
    setModal({ open: true, data: { ...event.resource, citaId: event.id } });
  };

  const slotPropGetter = (slotDate) => {
    if (filtroId === 'todos') return {};
    const horariosTerapeuta = blockedSlots[filtroId] ?? [];
    const diaSemana = slotDate.getDay();
    const hora      = slotDate.getHours();
    const tieneHorario = horariosTerapeuta.some(h => {
      const [hIni] = h.hora_inicio.split(':').map(Number);
      const [hFin] = h.hora_fin.split(':').map(Number);
      return h.dia_semana === diaSemana && hora >= hIni && hora < hFin;
    });
    if (!tieneHorario) return { className: 'slot-blocked' };
    return {};
  };

  const eventPropGetter = (event) => {
    const clases = {
      pendiente:  'event-pendiente',
      confirmada: 'event-confirmada',
      cancelada:  'event-cancelada',
      completada: 'event-completada',
    };
    return { className: clases[event.resource?.estado] ?? 'event-pendiente' };
  };

  return (
    <div className="calendar-wrapper">
      <div className="calendar-toolbar">
        <h2>Calendario</h2>
        <div className="calendar-filters">
          <label>Terapeuta</label>
          <select value={filtroId} onChange={e => setFiltroId(e.target.value)}>
            <option value="todos">Todos</option>
            {terapeutas.map(t => (
              <option key={t.id} value={t.id}>{t.nombre}</option>
            ))}
          </select>
        </div>
      </div>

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
        slotPropGetter={slotPropGetter}
        eventPropGetter={eventPropGetter}
        style={{ height: 680 }}
      />

      {modal.open && (
        <CitaModal
          data={modal.data}
          terapeutas={terapeutas}
          onClose={() => setModal({ open: false, data: null })}
          onSave={() => { setModal({ open: false, data: null }); loadData(); }}
        />
      )}

      {slotMenu.open && (
        <div className="slot-menu-overlay" onClick={() => setSlotMenu({ open: false, start: null })}>
          <div className="slot-menu-card" onClick={e => e.stopPropagation()}>
            <p className="slot-menu-fecha">
              {new Date(slotMenu.start).toLocaleDateString('es-MX', {
                weekday: 'long', day: '2-digit', month: 'long',
              })} · {new Date(slotMenu.start).toLocaleTimeString('es-MX', {
                hour: '2-digit', minute: '2-digit',
              })}
            </p>
            <button className="slot-menu-btn" onClick={() => {
              setSlotMenu({ open: false, start: null });
              setModal({ open: true, data: { start: slotMenu.start, citaId: null } });
            }}>
              📅 Nueva cita
            </button>
            <button className="slot-menu-btn slot-menu-btn-bloqueo" onClick={() => {
              setSlotMenu({ open: false, start: null });
              setBloqueoModal({ open: true, start: slotMenu.start });
            }}>
              🔒 Bloquear horario
            </button>
          </div>
        </div>
      )}

      {bloqueoModal.open && (
        <BloqueoModal
          terapeutaId={filtroId}
          defaultStart={new Date(bloqueoModal.start).toISOString().slice(0, 10)}
          onClose={() => setBloqueoModal({ open: false, start: null })}
          onSave={() => { setBloqueoModal({ open: false, start: null }); loadData(); }}
        />
      )}
    </div>
  );
}