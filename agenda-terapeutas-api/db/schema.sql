-- Extensión para UUIDs
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Usuarios (autenticación)
CREATE TABLE IF NOT EXISTS usuarios (
  id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  email             TEXT        NOT NULL UNIQUE,
  password_hash     TEXT        NOT NULL,
  rol               TEXT        NOT NULL DEFAULT 'terapeuta' CHECK (rol IN ('admin', 'terapeuta')),
  activo            BOOLEAN     NOT NULL DEFAULT true,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at        TIMESTAMPTZ
);

-- Refresh tokens
CREATE TABLE IF NOT EXISTS refresh_tokens (
  id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id        UUID        NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  token_hash        TEXT        NOT NULL UNIQUE,
  expires_at        TIMESTAMPTZ NOT NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  revoked_at        TIMESTAMPTZ
);

-- Terapeutas
CREATE TABLE IF NOT EXISTS terapeutas (
  id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id        UUID        REFERENCES usuarios(id) ON DELETE SET NULL,
  nombre            TEXT        NOT NULL,
  email             TEXT,
  especialidad      TEXT,
  telefono          TEXT,
  activo            BOOLEAN     NOT NULL DEFAULT true,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at        TIMESTAMPTZ
);

-- Pacientes
CREATE TABLE IF NOT EXISTS pacientes (
  id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre            TEXT        NOT NULL,
  email             TEXT,
  telefono          TEXT,
  fecha_nacimiento  DATE,
  notas_generales   TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at        TIMESTAMPTZ
);

-- Horarios de terapeutas
CREATE TABLE IF NOT EXISTS horarios (
  id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  terapeuta_id      UUID        NOT NULL REFERENCES terapeutas(id) ON DELETE CASCADE,
  dia_semana        SMALLINT    NOT NULL CHECK (dia_semana BETWEEN 0 AND 6),
  hora_inicio       TIME        NOT NULL,
  hora_fin          TIME        NOT NULL,
  activo            BOOLEAN     NOT NULL DEFAULT true,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Bloqueos de horario
CREATE TABLE IF NOT EXISTS bloqueos (
  id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  terapeuta_id      UUID        NOT NULL REFERENCES terapeutas(id) ON DELETE CASCADE,
  fecha_inicio      TIMESTAMPTZ NOT NULL,
  fecha_fin         TIMESTAMPTZ NOT NULL,
  tipo              TEXT        NOT NULL CHECK (tipo IN ('dia_completo', 'horas', 'rango_fechas')),
  motivo            TEXT        NOT NULL,
  notas             TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at        TIMESTAMPTZ
);

-- Citas
CREATE TABLE IF NOT EXISTS citas (
  id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  paciente_id       UUID        NOT NULL REFERENCES pacientes(id) ON DELETE RESTRICT,
  terapeuta_id      UUID        NOT NULL REFERENCES terapeutas(id) ON DELETE RESTRICT,
  fecha_hora        TIMESTAMPTZ NOT NULL,
  duracion_minutos  SMALLINT    NOT NULL DEFAULT 60,
  estado            TEXT        NOT NULL DEFAULT 'pendiente'
                                CHECK (estado IN ('pendiente','confirmada','cancelada','completada')),
  tipo              TEXT        NOT NULL DEFAULT 'presencial'
                                CHECK (tipo IN ('presencial','videollamada')),
  notas             TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at        TIMESTAMPTZ
);

-- Visitas (registro de sesión completada)
CREATE TABLE IF NOT EXISTS visitas (
  id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  cita_id           UUID        REFERENCES citas(id) ON DELETE SET NULL,
  paciente_id       UUID        NOT NULL REFERENCES pacientes(id) ON DELETE RESTRICT,
  terapeuta_id      UUID        NOT NULL REFERENCES terapeutas(id) ON DELETE RESTRICT,
  fecha_hora        TIMESTAMPTZ NOT NULL,
  motivo            TEXT,
  observaciones     TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Notas clínicas
CREATE TABLE IF NOT EXISTS expediente_notas (
  id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  paciente_id       UUID        NOT NULL REFERENCES pacientes(id) ON DELETE RESTRICT,
  cita_id           UUID        REFERENCES citas(id) ON DELETE SET NULL,
  terapeuta_id      UUID        REFERENCES terapeutas(id) ON DELETE SET NULL,
  contenido         TEXT        NOT NULL,
  fecha             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Índices para queries frecuentes
CREATE INDEX IF NOT EXISTS idx_citas_terapeuta    ON citas(terapeuta_id, fecha_hora);
CREATE INDEX IF NOT EXISTS idx_citas_paciente     ON citas(paciente_id);
CREATE INDEX IF NOT EXISTS idx_citas_estado       ON citas(estado);
CREATE INDEX IF NOT EXISTS idx_visitas_paciente   ON visitas(paciente_id);
CREATE INDEX IF NOT EXISTS idx_notas_paciente     ON expediente_notas(paciente_id);
CREATE INDEX IF NOT EXISTS idx_refresh_usuario    ON refresh_tokens(usuario_id);
CREATE INDEX IF NOT EXISTS idx_bloqueos_terapeuta ON bloqueos(terapeuta_id, fecha_inicio);