const bcrypt   = require('bcrypt');
const { pool } = require('../db/client');
function sendTokens(reply, accessToken, refreshToken, usuario = null) {
  const isProd = process.env.NODE_ENV === 'production';
  const body = { accessToken, ...(usuario ? { usuario } : {}) };

  if (isProd) {
    reply.setCookie('refreshToken', refreshToken, {
      httpOnly: true,
      secure:   true,
      sameSite: 'strict',
      maxAge:   30 * 24 * 60 * 60,
      path:     '/',
    });
    return reply.send(body);
  }

  // En desarrollo: ambos tokens en el body
  return reply.send({ ...body, refreshToken });
}
module.exports = async function authRoutes(fastify) {

  // ── POST /auth/register ───────────────────────────────────────────
  fastify.post('/auth/register', {
    schema: {
      body: {
        type: 'object',
        required: ['email', 'password', 'rol'],
        properties: {
          email:    { type: 'string', format: 'email' },
          password: { type: 'string', minLength: 8 },
          rol:      { type: 'string', enum: ['admin', 'terapeuta'] },
        },
      },
    },
  }, async (request, reply) => {
    const { email, password, rol } = request.body;

    const existing = await pool.query(
      'SELECT id FROM usuarios WHERE email = $1', [email]
    );
    if (existing.rows.length > 0) {
      return reply.code(409).send({ error: 'El email ya está registrado' });
    }

    const password_hash = await bcrypt.hash(password, 12);
    const { rows } = await pool.query(
      `INSERT INTO usuarios (email, password_hash, rol)
       VALUES ($1, $2, $3)
       RETURNING id, email, rol, created_at`,
      [email, password_hash, rol]
    );

    return reply.code(201).send({ usuario: rows[0] });
  });

  // ── POST /auth/login ──────────────────────────────────────────────
  fastify.post('/auth/login', {
    schema: {
      body: {
        type: 'object',
        required: ['email', 'password'],
        properties: {
          email:    { type: 'string' },
          password: { type: 'string' },
        },
      },
    },
  }, async (request, reply) => {
    const { email, password } = request.body;

    const { rows } = await pool.query(
      'SELECT * FROM usuarios WHERE email = $1 AND deleted_at IS NULL',
      [email]
    );

    const usuario = rows[0];
    if (!usuario) {
      return reply.code(401).send({ error: 'Credenciales incorrectas' });
    }

    if (!usuario.activo) {
      return reply.code(403).send({ error: 'Cuenta desactivada' });
    }

    const valid = await bcrypt.compare(password, usuario.password_hash);
    if (!valid) {
      return reply.code(401).send({ error: 'Credenciales incorrectas' });
    }

    // Generar tokens
    const payload = { id: usuario.id, email: usuario.email, rol: usuario.rol };
    const accessToken  = await reply.accessSign(payload);
    const refreshToken = await reply.refreshSign({ id: usuario.id });

    // Guardar refresh token hasheado en DB
    const tokenHash = fastify.hashToken(refreshToken);
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    await pool.query(
      `INSERT INTO refresh_tokens (usuario_id, token_hash, expires_at)
       VALUES ($1, $2, $3)`,
      [usuario.id, tokenHash, expiresAt]
    );
    return sendTokens(reply, accessToken, refreshToken, usuario);
  });

  // ── POST /auth/refresh ────────────────────────────────────────────
  fastify.post('/auth/refresh', async (request, reply) => {
      console.log('Cookies recibidas:', request.cookies);
  console.log('Headers:', request.headers.cookie);
  const refreshToken = request.cookies?.refreshToken
  || request.body?.refreshToken;

if (!refreshToken) {
  return reply.code(400).send({ error: 'Refresh token requerido' });
}

    let payload;
    try {
      payload = await request.refreshVerify({ onlyCookie: false, token: refreshToken });
    } catch {
      return reply.code(401).send({ error: 'Refresh token inválido' });
    }

    const tokenHash = fastify.hashToken(refreshToken);
    const { rows } = await pool.query(
      `SELECT * FROM refresh_tokens
       WHERE token_hash = $1
         AND revoked_at IS NULL
         AND expires_at > NOW()`,
      [tokenHash]
    );

    if (rows.length === 0) {
      return reply.code(401).send({ error: 'Refresh token expirado o revocado' });
    }

    // Rotar: revocar el anterior y emitir uno nuevo
    await pool.query(
      'UPDATE refresh_tokens SET revoked_at = NOW() WHERE token_hash = $1',
      [tokenHash]
    );

    const usuario = await pool.query(
      'SELECT id, email, rol FROM usuarios WHERE id = $1',
      [payload.id]
    );

    const newPayload      = { id: usuario.rows[0].id, email: usuario.rows[0].email, rol: usuario.rows[0].rol };
    const newAccessToken  = await reply.accessSign(newPayload);
    const newRefreshToken = await reply.refreshSign({ id: payload.id });

    const newHash      = fastify.hashToken(newRefreshToken);
    const newExpiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    await pool.query(
      `INSERT INTO refresh_tokens (usuario_id, token_hash, expires_at)
       VALUES ($1, $2, $3)`,
      [payload.id, newHash, newExpiresAt]
    );


    return sendTokens(reply, newAccessToken, newRefreshToken, usuario.rows[0]);
  });

  // ── POST /auth/logout ─────────────────────────────────────────────
  fastify.post('/auth/logout', {
    preHandler: [fastify.verifyToken],
  }, async (request, reply) => {
    const refreshToken = request.cookies?.refreshToken;
    if (refreshToken) {
      const tokenHash = fastify.hashToken(refreshToken);
      await pool.query(
        'UPDATE refresh_tokens SET revoked_at = NOW() WHERE token_hash = $1',
        [tokenHash]
      );
    }
    reply.clearCookie('refreshToken', { path: '/' });
    return reply.send({ ok: true });
  });

  // ── GET /auth/me ──────────────────────────────────────────────────
  fastify.get('/auth/me', {
    preHandler: [fastify.verifyToken],
  }, async (request, reply) => {
    return reply.send({ usuario: request.user });
  });
};