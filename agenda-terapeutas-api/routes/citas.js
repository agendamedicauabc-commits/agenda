const { pool } = require('../db/client');

module.exports = async function citasRoutes(fastify) {

  // ── GET /citas ────────────────────────────────────────────────────
  fastify.post('/citas/test', async (request, reply) => {
  return reply.send({ ok: true, body: request.body });
});
  fastify.get('/citas', {
    preHandler: [fastify.verifyToken],
  }, async (request, reply) => {
    const { terapeuta_id, paciente_id, fecha_inicio, fecha_fin, estado } = request.query;

    let query  = `
      SELECT c.*,
             p.nombre AS paciente_nombre,
             t.nombre AS terapeuta_nombre
      FROM citas c
      JOIN pacientes  p ON p.id = c.paciente_id
      JOIN terapeutas t ON t.id = c.terapeuta_id
      WHERE c.deleted_at IS NULL
    `;
    const params = [];

    if (terapeuta_id) {
      params.push(terapeuta_id);
      query += ` AND c.terapeuta_id = $${params.length}`;
    }
    if (paciente_id) {
      params.push(paciente_id);
      query += ` AND c.paciente_id = $${params.length}`;
    }
    if (estado) {
      params.push(estado);
      query += ` AND c.estado = $${params.length}`;
    }
    if (fecha_inicio) {
      params.push(fecha_inicio);
      query += ` AND c.fecha_hora >= $${params.length}`;
    }
    if (fecha_fin) {
      params.push(fecha_fin);
      query += ` AND c.fecha_hora <= $${params.length}`;
    }

    query += ` ORDER BY c.fecha_hora ASC`;

    const { rows } = await pool.query(query, params);
    return reply.send({ citas: rows });
  });

  // ── GET /citas/:id ────────────────────────────────────────────────
  fastify.get('/citas/:id', {
    preHandler: [fastify.verifyToken],
  }, async (request, reply) => {
    const { id } = request.params;

    const { rows } = await pool.query(
      `SELECT c.*,
              p.nombre AS paciente_nombre,
              t.nombre AS terapeuta_nombre
       FROM citas c
       JOIN pacientes  p ON p.id = c.paciente_id
       JOIN terapeutas t ON t.id = c.terapeuta_id
       WHERE c.id = $1 AND c.deleted_at IS NULL`,
      [id]
    );

    if (rows.length === 0) {
      return reply.code(404).send({ error: 'Cita no encontrada' });
    }

    return reply.send({ cita: rows[0] });
  });

  // ── POST /citas ───────────────────────────────────────────────────
  fastify.post('/citas', {
    preHandler: [fastify.verifyToken],
    schema: {
      body: {
        type: 'object',
        required: ['paciente_id', 'terapeuta_id', 'fecha_hora'],
        properties: {
          id:               { type: 'string' },
          paciente_id:      { type: 'string' },
          terapeuta_id:     { type: 'string' },
          fecha_hora:       { type: 'string' },
          duracion_minutos: { type: 'number' },
          tipo:             { type: 'string', enum: ['presencial', 'videollamada'] },
          estado:           { type: 'string', enum: ['pendiente', 'confirmada', 'cancelada', 'completada'] },
          notas:            { type: 'string' },
        },
      },
    },
  }, async (request, reply) => {
    const {
      id,
      paciente_id,
      terapeuta_id,
      fecha_hora,
      duracion_minutos = 60,
      tipo             = 'presencial',
      estado           = 'pendiente',
      notas            = null,
    } = request.body;

    const { rows } = await pool.query(
      `INSERT INTO citas
         (id, paciente_id, terapeuta_id, fecha_hora, duracion_minutos, tipo, estado, notas)
       VALUES
         (COALESCE($1::uuid, gen_random_uuid()), $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (id) DO UPDATE SET
         paciente_id      = EXCLUDED.paciente_id,
         terapeuta_id     = EXCLUDED.terapeuta_id,
         fecha_hora       = EXCLUDED.fecha_hora,
         duracion_minutos = EXCLUDED.duracion_minutos,
         tipo             = EXCLUDED.tipo,
         estado           = EXCLUDED.estado,
         notas            = EXCLUDED.notas,
         updated_at       = NOW()
       RETURNING *`,
      [id || null, paciente_id, terapeuta_id, fecha_hora, duracion_minutos, tipo, estado, notas]
    );

    return reply.code(201).send({ cita: rows[0] });
  });

  // ── PATCH /citas/:id ──────────────────────────────────────────────
  fastify.patch('/citas/:id', {
    preHandler: [fastify.verifyToken],
  }, async (request, reply) => {
    const { id }  = request.params;
    const campos  = ['paciente_id', 'terapeuta_id', 'fecha_hora', 'duracion_minutos', 'tipo', 'estado', 'notas'];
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
      `UPDATE citas
       SET ${updates.join(', ')}, updated_at = NOW()
       WHERE id = $${values.length} AND deleted_at IS NULL
       RETURNING *`,
      values
    );

    if (rows.length === 0) {
      return reply.code(404).send({ error: 'Cita no encontrada' });
    }

    return reply.send({ cita: rows[0] });
  });

  // ── DELETE /citas/:id (soft delete) ───────────────────────────────
  fastify.delete('/citas/:id', {
    preHandler: [fastify.verifyToken],
  }, async (request, reply) => {
    const { id } = request.params;

    const { rows } = await pool.query(
      `UPDATE citas
       SET deleted_at = NOW(), updated_at = NOW()
       WHERE id = $1 AND deleted_at IS NULL
       RETURNING id`,
      [id]
    );

    if (rows.length === 0) {
      return reply.code(404).send({ error: 'Cita no encontrada' });
    }

    return reply.send({ ok: true });
  });

  // ── POST /citas/:id/cancelar ──────────────────────────────────────
  fastify.post('/citas/:id/cancelar', {
    preHandler: [fastify.verifyToken],
  }, async (request, reply) => {
    const { id } = request.params;

    const { rows } = await pool.query(
      `UPDATE citas
       SET estado = 'cancelada', updated_at = NOW()
       WHERE id = $1 AND deleted_at IS NULL
       RETURNING *`,
      [id]
    );

    if (rows.length === 0) {
      return reply.code(404).send({ error: 'Cita no encontrada' });
    }

    return reply.send({ cita: rows[0] });
  });

  // ── POST /citas/:id/completar ─────────────────────────────────────
  // Marca como completada y registra la visita automáticamente
  fastify.post('/citas/:id/completar', {
    preHandler: [fastify.verifyToken],
  }, async (request, reply) => {
    const { id } = request.params;
    const { motivo = '', observaciones = '' } = request.body ?? {};

    const { rows: citaRows } = await pool.query(
      `UPDATE citas
       SET estado = 'completada', updated_at = NOW()
       WHERE id = $1 AND deleted_at IS NULL AND estado != 'cancelada'
       RETURNING *`,
      [id]
    );

    if (citaRows.length === 0) {
      return reply.code(404).send({ error: 'Cita no encontrada o cancelada' });
    }

    const cita = citaRows[0];

    // Verificar que no exista ya una visita para esta cita
    const { rows: existente } = await pool.query(
      'SELECT id FROM visitas WHERE cita_id = $1', [id]
    );

    let visita = null;
    if (existente.length === 0) {
      const { rows: visitaRows } = await pool.query(
        `INSERT INTO visitas (cita_id, paciente_id, terapeuta_id, fecha_hora, motivo, observaciones)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING *`,
        [id, cita.paciente_id, cita.terapeuta_id, cita.fecha_hora, motivo, observaciones]
      );
      visita = visitaRows[0];
    }

    return reply.send({ cita, visita });
  });
};