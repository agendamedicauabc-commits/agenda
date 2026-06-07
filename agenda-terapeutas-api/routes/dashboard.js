const { pool } = require('../db/client');

module.exports = async function dashboardRoutes(fastify) {

  fastify.get('/dashboard/stats', {
    preHandler: [fastify.verifyToken],
  }, async (request, reply) => {
    const { terapeuta_id } = request.query;

    const { rows: terapeutas } = await pool.query(
      `SELECT t.*, u.email AS usuario_email
       FROM terapeutas t
       LEFT JOIN usuarios u ON u.id = t.usuario_id
       WHERE t.deleted_at IS NULL
       ORDER BY t.nombre ASC`
    );

    const params = [];
    let citasQuery = `
      SELECT c.*, p.nombre AS paciente_nombre
      FROM citas c
      JOIN pacientes p ON p.id = c.paciente_id
      WHERE c.deleted_at IS NULL
    `;
    if (terapeuta_id) {
      params.push(terapeuta_id);
      citasQuery += ` AND c.terapeuta_id = $${params.length}`;
    }
    citasQuery += ` ORDER BY c.fecha_hora DESC`;

    const { rows: citas }     = await pool.query(citasQuery, params);
    const { rows: pacientes } = await pool.query(
      `SELECT id FROM pacientes WHERE deleted_at IS NULL`
    );

    return reply.send({ terapeutas, citas, pacientes });
  });
};