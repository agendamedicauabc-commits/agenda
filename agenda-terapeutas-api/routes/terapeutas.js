const bcrypt = require('bcrypt');
const { pool } = require('../db/client');

const DEFAULT_TERAPEUTA_PASSWORD = process.env.DEFAULT_TERAPEUTA_PASSWORD || 'Terapeuta123!';

module.exports = async function terapeutasRoutes(fastify) {

  // ── GET /terapeutas ───────────────────────────────────────────────
  fastify.get('/terapeutas', {
    preHandler: [fastify.verifyToken],
  }, async (request, reply) => {
    const { soloActivos } = request.query;

    let query = `SELECT t.*,
                   json_agg(h ORDER BY h.dia_semana) FILTER (WHERE h.id IS NOT NULL) AS horarios
                 FROM terapeutas t
                 LEFT JOIN horarios h ON h.terapeuta_id = t.id AND h.activo = true
                 WHERE t.deleted_at IS NULL`;

    if (soloActivos === 'true') query += ` AND t.activo = true`;

    query += ` GROUP BY t.id ORDER BY t.nombre ASC`;

    const { rows } = await pool.query(query);
    return reply.send({ terapeutas: rows });
  });
// GET /terapeutas/me — resuelve el terapeuta del usuario logueado
fastify.get('/terapeutas/perfil/me', {
  preHandler: [fastify.verifyToken],
}, async (request, reply) => {
  // Debug logs para identificar fallos de coincidencia usuario->terapeuta
  console.log('[DEBUG] /terapeutas/perfil/me - headers.authorization:', request.headers?.authorization);
  console.log('[DEBUG] /terapeutas/perfil/me - cookie refreshToken present:', !!request.cookies?.refreshToken);
  console.log('[DEBUG] /terapeutas/perfil/me - request.user:', request.user);
  const { id: userId } = request.user;

  const { rows } = await pool.query(
    `SELECT t.*,
       json_agg(h ORDER BY h.dia_semana) FILTER (WHERE h.id IS NOT NULL) AS horarios
     FROM terapeutas t
     LEFT JOIN horarios h ON h.terapeuta_id = t.id AND h.activo = true
     WHERE t.usuario_id = $1 AND t.deleted_at IS NULL
     GROUP BY t.id`,
    [userId]
  );

  if (rows.length === 0) {
    console.log(`[DEBUG] /terapeutas/perfil/me - no rows for usuario_id=${userId}`);
    return reply.code(404).send({ error: 'No tienes un perfil de terapeuta asignado' });
  }

  return reply.send({ terapeuta: rows[0] });
});
  // ── GET /terapeutas/:id ───────────────────────────────────────────
  fastify.get('/terapeutas/:id', {
    preHandler: [fastify.verifyToken],
  }, async (request, reply) => {
    const { id } = request.params;

    const { rows } = await pool.query(
      `SELECT t.*,
         json_agg(h ORDER BY h.dia_semana) FILTER (WHERE h.id IS NOT NULL) AS horarios
       FROM terapeutas t
       LEFT JOIN horarios h ON h.terapeuta_id = t.id
       WHERE t.id = $1 AND t.deleted_at IS NULL
       GROUP BY t.id`,
      [id]
    );

    if (rows.length === 0) {
      return reply.code(404).send({ error: 'Terapeuta no encontrado' });
    }

    return reply.send({ terapeuta: rows[0] });
  });

  // ── POST /terapeutas ──────────────────────────────────────────────
  fastify.post('/terapeutas', {
    preHandler: [fastify.verifyToken],
    schema: {
      body: {
        type: 'object',
        required: ['nombre'],
        properties: {
          id:           { type: 'string' },
          email:        { type: 'string', format: 'email' },
          password:     { type: 'string', minLength: 8 },
          nombre:       { type: 'string', minLength: 1 },
          especialidad: { type: 'string' },
          telefono:     { type: 'string' },
          activo:       { type: 'boolean' },
        },
      },
    },
  }, async (request, reply) => {
    const {
      id, nombre,
      email = null,
      password = null,
      especialidad = null,
      telefono     = null,
      activo       = true,
    } = request.body;

    let usuario_id = null;

    if (email) {
      const existingUser = await pool.query(
        'SELECT id, rol FROM usuarios WHERE email = $1 AND deleted_at IS NULL',
        [email]
      );

      if (existingUser.rows.length > 0) {
        const usuario = existingUser.rows[0];
        if (usuario.rol !== 'terapeuta') {
          return reply.code(409).send({ error: 'El email ya pertenece a otro tipo de usuario' });
        }
        usuario_id = usuario.id;
      } else {
        const userPassword = password || DEFAULT_TERAPEUTA_PASSWORD;
        const password_hash = await bcrypt.hash(userPassword, 12);
        const { rows: userRows } = await pool.query(
          `INSERT INTO usuarios (email, password_hash, rol)
           VALUES ($1, $2, 'terapeuta')
           RETURNING id`,
          [email, password_hash]
        );
        usuario_id = userRows[0].id;
      }
    }

    const { rows } = await pool.query(
      `INSERT INTO terapeutas (id, usuario_id, nombre, email, especialidad, telefono, activo)
       VALUES (COALESCE($1::uuid, gen_random_uuid()), $2, $3, $4, $5, $6, $7)
       ON CONFLICT (id) DO UPDATE SET
         usuario_id   = EXCLUDED.usuario_id,
         nombre       = EXCLUDED.nombre,
         email        = EXCLUDED.email,
         especialidad = EXCLUDED.especialidad,
         telefono     = EXCLUDED.telefono,
         activo       = EXCLUDED.activo,
         updated_at   = NOW()
       RETURNING *`,
      [id || null, usuario_id, nombre, email, especialidad, telefono, activo]
    );

    return reply.code(201).send({ terapeuta: rows[0] });
  });

  // ── PATCH /terapeutas/:id ─────────────────────────────────────────
  fastify.patch('/terapeutas/:id', {
    preHandler: [fastify.verifyToken],
  }, async (request, reply) => {
    const { id } = request.params;
    const campos  = ['nombre','email','especialidad','telefono','activo'];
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
      `UPDATE terapeutas
       SET ${updates.join(', ')}, updated_at = NOW()
       WHERE id = $${values.length} AND deleted_at IS NULL
       RETURNING *`,
      values
    );

    if (rows.length === 0) {
      return reply.code(404).send({ error: 'Terapeuta no encontrado' });
    }

    return reply.send({ terapeuta: rows[0] });
  });

  // ── DELETE /terapeutas/:id (soft delete) ──────────────────────────
  fastify.delete('/terapeutas/:id', {
    preHandler: [fastify.verifyToken],
  }, async (request, reply) => {
    const { id } = request.params;

    const { rows } = await pool.query(
      `UPDATE terapeutas
       SET deleted_at = NOW(), updated_at = NOW()
       WHERE id = $1 AND deleted_at IS NULL
       RETURNING id`,
      [id]
    );

    if (rows.length === 0) {
      return reply.code(404).send({ error: 'Terapeuta no encontrado' });
    }

    return reply.send({ ok: true });
  });

  // ── PUT /terapeutas/:id/horarios ──────────────────────────────────
  fastify.put('/terapeutas/:id/horarios', {
    preHandler: [fastify.verifyToken],
  }, async (request, reply) => {
    const { id }      = request.params;
    const { horarios } = request.body; // array de { dia_semana, hora_inicio, hora_fin, activo }

    if (!Array.isArray(horarios)) {
      return reply.code(400).send({ error: 'horarios debe ser un array' });
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // Borrar horarios anteriores y reemplazar
      await client.query(
        'DELETE FROM horarios WHERE terapeuta_id = $1', [id]
      );

      for (const h of horarios) {
        if (!h.activo) continue;
        await client.query(
          `INSERT INTO horarios (terapeuta_id, dia_semana, hora_inicio, hora_fin, activo)
           VALUES ($1, $2, $3, $4, true)`,
          [id, h.dia_semana, h.hora_inicio, h.hora_fin]
        );
      }

      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }

    return reply.send({ ok: true });
  });
// ── GET /terapeutas/:id/pacientes ─────────────────────────────────
fastify.get('/terapeutas/:id/pacientes', {
  preHandler: [fastify.verifyToken],
}, async (request, reply) => {
  const { id } = request.params;
  const { rows } = await pool.query(
    `SELECT * FROM pacientes
     WHERE terapeuta_id = $1 AND deleted_at IS NULL
     ORDER BY nombre ASC`,
    [id]
  );
  return reply.send({ pacientes: rows });
});

// ── GET /terapeutas/:id/citas ─────────────────────────────────────
fastify.get('/terapeutas/:id/citas', {
  preHandler: [fastify.verifyToken],
}, async (request, reply) => {
  const { id } = request.params;
  const { rows } = await pool.query(
    `SELECT c.*, p.nombre AS paciente_nombre
     FROM citas c
     JOIN pacientes p ON p.id = c.paciente_id
     WHERE c.terapeuta_id = $1 AND c.deleted_at IS NULL
     ORDER BY c.fecha_hora DESC`,
    [id]
  );
  return reply.send({ citas: rows });
});

  // ── GET /terapeutas/:id/disponibilidad ────────────────────────────
  fastify.get('/terapeutas/:id/disponibilidad', {
    preHandler: [fastify.verifyToken],
  }, async (request, reply) => {
    const { id }    = request.params;
    const { fecha } = request.query; // YYYY-MM-DD

    if (!fecha) {
      return reply.code(400).send({ error: 'Parámetro fecha requerido' });
    }

    // Citas del día
    const { rows: citas } = await pool.query(
      `SELECT fecha_hora, duracion_minutos
       FROM citas
       WHERE terapeuta_id = $1
         AND DATE(fecha_hora) = $2
         AND estado != 'cancelada'
         AND deleted_at IS NULL`,
      [id, fecha]
    );

    // Bloqueos que cubren ese día
    const { rows: bloqueos } = await pool.query(
      `SELECT fecha_inicio, fecha_fin
       FROM bloqueos
       WHERE terapeuta_id = $1
         AND deleted_at IS NULL
         AND fecha_inicio::date <= $2
         AND fecha_fin::date    >= $2`,
      [id, fecha]
    );

    return reply.send({ citas, bloqueos });
  });
};