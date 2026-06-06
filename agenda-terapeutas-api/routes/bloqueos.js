const { pool } = require('../db/client');

module.exports = async function bloqueosRoutes(fastify) {

  // ── GET /bloqueos ─────────────────────────────────────────────────
  fastify.get('/bloqueos', {
    preHandler: [fastify.verifyToken],
  }, async (request, reply) => {
    const { terapeuta_id } = request.query;

    let query  = `SELECT * FROM bloqueos WHERE deleted_at IS NULL`;
    const params = [];

    if (terapeuta_id) {
      params.push(terapeuta_id);
      query += ` AND terapeuta_id = $${params.length}`;
    }

    query += ` ORDER BY fecha_inicio ASC`;

    const { rows } = await pool.query(query, params);
    return reply.send({ bloqueos: rows });
  });

  // ── POST /bloqueos ────────────────────────────────────────────────
  fastify.post('/bloqueos', {
    preHandler: [fastify.verifyToken],
    schema: {
      body: {
        type: 'object',
        required: ['terapeuta_id', 'fecha_inicio', 'fecha_fin', 'tipo', 'motivo'],
        properties: {
          terapeuta_id: { type: 'string' },
          fecha_inicio: { type: 'string' },
          fecha_fin:    { type: 'string' },
          tipo:         { type: 'string', enum: ['dia_completo', 'horas', 'rango_fechas'] },
          motivo:       { type: 'string' },
          notas:        { type: 'string' },
        },
      },
    },
  }, async (request, reply) => {
    const { terapeuta_id, fecha_inicio, fecha_fin, tipo, motivo, notas = null } = request.body;

    const { rows } = await pool.query(
      `INSERT INTO bloqueos (terapeuta_id, fecha_inicio, fecha_fin, tipo, motivo, notas)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [terapeuta_id, fecha_inicio, fecha_fin, tipo, motivo, notas]
    );

    return reply.code(201).send({ bloqueo: rows[0] });
  });

  // ── DELETE /bloqueos/:id (soft delete) ────────────────────────────
  fastify.delete('/bloqueos/:id', {
    preHandler: [fastify.verifyToken],
  }, async (request, reply) => {
    const { id } = request.params;

    const { rows } = await pool.query(
      `UPDATE bloqueos
       SET deleted_at = NOW(), updated_at = NOW()
       WHERE id = $1 AND deleted_at IS NULL
       RETURNING id`,
      [id]
    );

    if (rows.length === 0) {
      return reply.code(404).send({ error: 'Bloqueo no encontrado' });
    }

    return reply.send({ ok: true });
  });
};