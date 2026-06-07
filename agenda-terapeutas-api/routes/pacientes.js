const { pool } = require('../db/client');

module.exports = async function pacientesRoutes(fastify) {

  // ── GET /pacientes ────────────────────────────────────────────────
fastify.get('/pacientes', {
  preHandler: [fastify.verifyToken],
}, async (request, reply) => {
  const { busqueda, limit = 50, offset = 0 } = request.query;
  const { rol, id: userId } = request.user;

  let query    = `SELECT * FROM pacientes WHERE deleted_at IS NULL`;
  const params = [];

  if (rol === 'terapeuta') {
    const { rows: [ter] } = await pool.query(
      'SELECT id FROM terapeutas WHERE usuario_id = $1 AND deleted_at IS NULL',
      [userId]
    );
    if (!ter) return reply.send({ pacientes: [] });
    params.push(ter.id);
    query += ` AND terapeuta_id = $${params.length}`;
  }

  if (busqueda) {
    params.push(`%${busqueda}%`);
    query += ` AND (nombre ILIKE $${params.length}
                 OR email  ILIKE $${params.length}
                 OR telefono ILIKE $${params.length})`;
  }

  params.push(limit, offset);
  query += ` ORDER BY nombre ASC
             LIMIT $${params.length - 1}
             OFFSET $${params.length}`;

  const { rows } = await pool.query(query, params);
  return reply.send({ pacientes: rows });
});

  // ── GET /pacientes/:id ────────────────────────────────────────────
  fastify.get('/pacientes/:id', {
    preHandler: [fastify.verifyToken],
  }, async (request, reply) => {
    const { id } = request.params;

    const { rows } = await pool.query(
      `SELECT * FROM pacientes WHERE id = $1 AND deleted_at IS NULL`,
      [id]
    );

    if (rows.length === 0) {
      return reply.code(404).send({ error: 'Paciente no encontrado' });
    }

    return reply.send({ paciente: rows[0] });
  });

  // ── POST /pacientes ───────────────────────────────────────────────
  fastify.post('/pacientes', {
  preHandler: [fastify.verifyToken],
  schema: {
    body: {
      type: 'object',
      required: ['nombre'],
      properties: {
        id:               { type: 'string' },
        nombre:           { type: 'string', minLength: 1 },
        email:            { type: 'string' },
        telefono:         { type: 'string' },
        fecha_nacimiento: { type: 'string' },
        notas_generales:  { type: 'string' },
      },
    },
  },
}, async (request, reply) => {
  const { rol, id: userId } = request.user;
  const { id, nombre, email = null, telefono = null,
          fecha_nacimiento = null, notas_generales = null } = request.body;

  // Si es terapeuta, resolver su terapeuta_id automáticamente
  let terapeuta_id = null;
  if (rol === 'terapeuta') {
    const { rows: [ter] } = await pool.query(
      'SELECT id FROM terapeutas WHERE usuario_id = $1 AND deleted_at IS NULL',
      [userId]
    );
    terapeuta_id = ter?.id ?? null;
  }

  const { rows } = await pool.query(
    `INSERT INTO pacientes
       (id, nombre, email, telefono, fecha_nacimiento, notas_generales, terapeuta_id)
     VALUES
       (COALESCE($1::uuid, gen_random_uuid()), $2, $3, $4, $5, $6, $7)
     ON CONFLICT (id) DO UPDATE SET
       nombre           = EXCLUDED.nombre,
       email            = EXCLUDED.email,
       telefono         = EXCLUDED.telefono,
       fecha_nacimiento = EXCLUDED.fecha_nacimiento,
       notas_generales  = EXCLUDED.notas_generales,
       updated_at       = NOW()
     RETURNING *`,
    [id || null, nombre, email, telefono, fecha_nacimiento, notas_generales, terapeuta_id]
  );

  return reply.code(201).send({ paciente: rows[0] });
});

  // ── PATCH /pacientes/:id ──────────────────────────────────────────
  fastify.patch('/pacientes/:id', {
    preHandler: [fastify.verifyToken],
  }, async (request, reply) => {
    const { id } = request.params;
    const campos = ['nombre','email','telefono','fecha_nacimiento','notas_generales'];
    const updates = [];
    const values  = [];

    campos.forEach(campo => {
      if (request.body[campo] !== undefined) {
        values.push(request.body[campo]);
        updates.push(`${campo} = $${values.length}`);
      }
    });

    if (updates.length === 0) {
      return reply.code(400).send({ error: 'Sin campos para actualizar' });
    }

    values.push(id);
    const { rows } = await pool.query(
      `UPDATE pacientes
       SET ${updates.join(', ')}, updated_at = NOW()
       WHERE id = $${values.length} AND deleted_at IS NULL
       RETURNING *`,
      values
    );

    if (rows.length === 0) {
      return reply.code(404).send({ error: 'Paciente no encontrado' });
    }

    return reply.send({ paciente: rows[0] });
  });

  // ── DELETE /pacientes/:id (soft delete) ───────────────────────────
  fastify.delete('/pacientes/:id', {
    preHandler: [fastify.verifyToken],
  }, async (request, reply) => {
    const { id } = request.params;

    const { rows } = await pool.query(
      `UPDATE pacientes
       SET deleted_at = NOW(), updated_at = NOW()
       WHERE id = $1 AND deleted_at IS NULL
       RETURNING id`,
      [id]
    );

    if (rows.length === 0) {
      return reply.code(404).send({ error: 'Paciente no encontrado' });
    }

    return reply.send({ ok: true });
  });

  // ── GET /pacientes/:id/citas ──────────────────────────────────────
  fastify.get('/pacientes/:id/citas', {
    preHandler: [fastify.verifyToken],
  }, async (request, reply) => {
    const { id } = request.params;

    const { rows } = await pool.query(
      `SELECT c.*, t.nombre AS terapeuta_nombre
       FROM citas c
       JOIN terapeutas t ON t.id = c.terapeuta_id
       WHERE c.paciente_id = $1 AND c.deleted_at IS NULL
       ORDER BY c.fecha_hora DESC`,
      [id]
    );

    return reply.send({ citas: rows });
  });

  // ── GET /pacientes/:id/notas ──────────────────────────────────────
  fastify.get('/pacientes/:id/notas', {
    preHandler: [fastify.verifyToken],
  }, async (request, reply) => {
    const { id } = request.params;

    const { rows } = await pool.query(
      `SELECT n.*, t.nombre AS terapeuta_nombre
       FROM expediente_notas n
       LEFT JOIN terapeutas t ON t.id = n.terapeuta_id
       WHERE n.paciente_id = $1
       ORDER BY n.fecha DESC`,
      [id]
    );

    return reply.send({ notas: rows });
  });
  // ── POST /pacientes/:id/notas ─────────────────────────────────────
fastify.post('/pacientes/:id/notas', {
  preHandler: [fastify.verifyToken],
  schema: {
    body: {
      type: 'object',
      required: ['contenido'],
      properties: {
        contenido:    { type: 'string', minLength: 1 },
        cita_id:      { type: 'string', nullable: true },
        terapeuta_id: { type: 'string', nullable: true },
      },
    },
  },
}, async (request, reply) => {
  const { id: paciente_id } = request.params;
  const { contenido, cita_id = null, terapeuta_id = null } = request.body;

  // Verificar que el paciente existe
  const { rows: pac } = await pool.query(
    'SELECT id FROM pacientes WHERE id = $1 AND deleted_at IS NULL',
    [paciente_id]
  );
  if (pac.length === 0) {
    return reply.code(404).send({ error: 'Paciente no encontrado' });
  }

  const { rows } = await pool.query(
    `INSERT INTO expediente_notas
       (paciente_id, cita_id, terapeuta_id, contenido, fecha)
     VALUES ($1, $2, $3, $4, NOW())
     RETURNING *`,
    [paciente_id, cita_id, terapeuta_id, contenido]
  );

  return reply.code(201).send({ nota: rows[0] });
});
};