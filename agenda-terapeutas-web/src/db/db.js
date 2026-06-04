import Dexie from 'dexie';

class AgendaDatabase extends Dexie {
  constructor() {
    super('AgendaTerapeutas');

    this.version(4).stores({
      usuarios:
        'id, email, rol, sync_status',

      terapeutas:
        'id, usuario_id, nombre, activo, sync_status',

      pacientes:
        'id, usuario_id, nombre, email, sync_status',

      horarios:
        'id, terapeuta_id, dia_semana, activo',

      citas:
        'id, paciente_id, terapeuta_id, fecha_hora, estado, sync_status',

      visitas:
        'id, cita_id, paciente_id, terapeuta_id, sync_status',

      expediente_notas:
        'id, paciente_id, cita_id, terapeuta_id, sync_status',
    
      bloqueos: 
        'id, terapeuta_id, fecha_inicio, fecha_fin, tipo, sync_status',


      syncQueue:
        'id, entity, entity_id, status, created_at',
    });
  }
}

export const db = new AgendaDatabase();