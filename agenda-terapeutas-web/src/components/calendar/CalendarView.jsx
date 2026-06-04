import { useState, useEffect, useCallback } from 'react';
import { Calendar, dateFnsLocalizer } from 'react-big-calendar';
import { format, parse, startOfWeek, getDay } from 'date-fns';
import { es } from 'date-fns/locale';
import 'react-big-calendar/lib/css/react-big-calendar.css';
import { db } from '../../db/db';
import { CitaModal } from './CitaModal';
import './CalendarView.css';
import { BloqueoModal } from '../terapeutas/BloqueoModal';

const localizer = dateFnsLocalizer({
  format,
  parse,
  startOfWeek: () => startOfWeek(new Date(), { weekStartsOn: 1 }),
  getDay,
  locales: { es },
});

const messages = {
  allDay: 'Todo el día',
  previous: '‹',
  next: '›',
  today: 'Hoy',
  month: 'Mes',
  week: 'Semana',
  day: 'Día',
  agenda: 'Agenda',
  date: 'Fecha',
  time: 'Hora',
  event: 'Cita',
  noEventsInRange: 'Sin citas en este rango',
};

export function CalendarView() {
  const [events, setEvents]           = useState([]);
  const [terapeutas, setTerapeutas]   = useState([]);
  const [filtroId, setFiltroId]       = useState('todos');
  const [blockedSlots, setBlocked]    = useState([]);
  const [modal, setModal]             = useState({ open: false, data: null });
  const [view, setView]               = useState('week');
  const [date, setDate]               = useState(new Date());
  const [slotMenu, setSlotMenu] = useState({ open: false, start: null });
  const [bloqueoModal, setBloqueoModal] = useState({ open: false, start: null });
  const [bloqueos, setBloqueos]       = useState({});
  const loadData = useCallback(async () => {
    const [citas, allTerapeutas, horarios, todosBloqueos] = await Promise.all([
      db.citas.toArray(),
      db.terapeutas.toArray(),
      db.horarios.toArray(),
      db.bloqueos.toArray(),
    ]);

    // Filtrar terapeutas activos en código
    const terapeutasList = allTerapeutas.filter(t => t.activo === true);
    console.log('Terapeutas cargados:', terapeutasList);
    setTerapeutas(terapeutasList);

    // Convertir citas a eventos de react-big-calendar
    const evs = citas
      .filter(c => c.deleted_at === null)
      .filter(c => filtroId === 'todos' || c.terapeuta_id === filtroId)
      .map(c => ({
        id: c.id,
        title: '',           // se rellena abajo con nombre del paciente
        start: new Date(c.fecha_hora),
        end:   new Date(new Date(c.fecha_hora).getTime() + (c.duracion_minutos ?? 60) * 60000),
        resource: c,
      }));

    // Enriquecer con nombre del paciente
    const pacientesMap = {};
    const pacientes = await db.pacientes.toArray();
    pacientes.forEach(p => { pacientesMap[p.id] = p.nombre; });
    evs.forEach(e => {
      e.title = pacientesMap[e.resource.paciente_id] ?? 'Paciente';
    });

    setEvents(evs);

    // Calcular slots bloqueados (fuera del horario del terapeuta)
    // Los guardamos para pintarlos con slotPropGetter
    const hMap = {};
    horarios.forEach(h => {
      if (!hMap[h.terapeuta_id]) hMap[h.terapeuta_id] = [];
      hMap[h.terapeuta_id].push(h);
    });
    setBlocked(hMap);

    // Mapear bloqueos por terapeuta
    const bMap = {};
    todosBloqueos.forEach(b => {
      if (!bMap[b.terapeuta_id]) bMap[b.terapeuta_id] = [];
      bMap[b.terapeuta_id].push(b);
    });
    setBloqueos(bMap);
  }, [filtroId]);

  useEffect(() => { loadData(); }, [loadData]);

  // Clic en slot vacío → abrir modal para crear cita
  const handleSelectSlot = ({ start }) => {
    if (filtroId !== 'todos') {
      // Verificar si hay bloqueo en este horario
      const bloqueosDelTerapeuta = bloqueos[filtroId] ?? [];
      const slotTime = new Date(start).getTime();
      const hasBloqueo = bloqueosDelTerapeuta.some(b => {
        const bloqInicio = new Date(b.fecha_inicio).getTime();
        const bloqFin = new Date(b.fecha_fin).getTime();
        return slotTime >= bloqInicio && slotTime < bloqFin;
      });
      
      if (hasBloqueo) {
        alert('❌ Este horario está bloqueado por el terapeuta');
        return;
      }
      
      // hay terapeuta seleccionado → preguntar qué crear
      setSlotMenu({ open: true, start });
    } else {
      setModal({ open: true, data: { start, citaId: null } });
    }
  };

  // Clic en evento existente → abrir modal para ver/editar
  const handleSelectEvent = (event) => {
    setModal({ open: true, data: { ...event.resource, citaId: event.id } });
  };

  // Pintar slots fuera de horario con fondo diferente
  const slotPropGetter = (slotDate) => {
    if (filtroId === 'todos') return {};
    const horariosTerapeuta = blockedSlots[filtroId] ?? [];
    const diaSemana = slotDate.getDay(); // 0 = domingo
    const hora = slotDate.getHours();
    const tieneHorario = horariosTerapeuta.some(h => {
      const [hIni] = h.hora_inicio.split(':').map(Number);
      const [hFin] = h.hora_fin.split(':').map(Number);
      return h.dia_semana === diaSemana && hora >= hIni && hora < hFin;
    });
    if (!tieneHorario) return { className: 'slot-blocked' };
    return {};
  };

  // Color por estado de la cita
  const eventPropGetter = (event) => {
    const estado = event.resource?.estado ?? 'pendiente';
    const clases = {
      pendiente:   'event-pendiente',
      confirmada:  'event-confirmada',
      cancelada:   'event-cancelada',
      completada:  'event-completada',
    };
    return { className: clases[estado] ?? 'event-pendiente' };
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