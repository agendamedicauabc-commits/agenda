import { db } from './db';

const USER_ID_THERAPIST = 'seed-usuario-terapeuta-1';
const USER_ID_PATIENT = 'seed-usuario-paciente-1';
const THERAPIST_ID = 'seed-terapeuta-1';
const PATIENT_ID = 'seed-paciente-1';
const APPOINTMENT_ID = 'seed-cita-1';
const SCHEDULE_ID_1 = 'seed-horario-1';
const SCHEDULE_ID_2 = 'seed-horario-2';

export async function seedDatabase() {
  const existing = await db.terapeutas.count();
  if (existing > 0) return;

  const now = new Date().toISOString();
  const base = {
    created_at: now,
    updated_at: now,
    deleted_at: null,
    sync_status: 'local',
  };

  window.db = db;

  await db.transaction('rw', db.usuarios, db.terapeutas, db.horarios, db.pacientes, db.citas, async () => {
    await db.usuarios.bulkPut([
      {
        id: USER_ID_THERAPIST,
        email: 'dr.garcia@clinica.com',
        rol: 'terapeuta',
        ...base,
      },
      {
        id: USER_ID_PATIENT,
        email: 'ana.lopez@gmail.com',
        rol: 'paciente',
        ...base,
      },
    ]);

    await db.terapeutas.put({
      id: THERAPIST_ID,
      usuario_id: USER_ID_THERAPIST,
      nombre: 'Dr. García',
      especialidad: 'Psicología clínica',
      telefono: '664-000-0001',
      activo: true,
      ...base,
    });

    await db.horarios.bulkPut([
      {
        id: SCHEDULE_ID_1,
        terapeuta_id: THERAPIST_ID,
        dia_semana: 1,
        hora_inicio: '09:00',
        hora_fin: '18:00',
        activo: true,
        ...base,
      },
      {
        id: SCHEDULE_ID_2,
        terapeuta_id: THERAPIST_ID,
        dia_semana: 3,
        hora_inicio: '09:00',
        hora_fin: '18:00',
        activo: true,
        ...base,
      },
    ]);

    await db.pacientes.put({
      id: PATIENT_ID,
      usuario_id: USER_ID_PATIENT,
      nombre: 'Ana López',
      email: 'ana.lopez@gmail.com',
      telefono: '664-000-0002',
      fecha_nacimiento: '1990-05-14',
      notas_generales: '',
      ...base,
    });

    await db.citas.put({
      id: APPOINTMENT_ID,
      paciente_id: PATIENT_ID,
      terapeuta_id: THERAPIST_ID,
      fecha_hora: new Date(Date.now() + 86400000).toISOString(),
      duracion_minutos: 60,
      estado: 'pendiente',
      tipo: 'presencial',
      notas: '',
      ...base,
    });
  });

  console.log('✓ Seed completado');
}