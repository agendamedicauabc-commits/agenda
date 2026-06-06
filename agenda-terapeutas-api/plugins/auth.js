const fp = require('fastify-plugin');
const crypto = require('crypto');

module.exports = fp(async function authPlugin(fastify) {

  // Registrar JWT para access token (15 minutos)
  await fastify.register(require('@fastify/jwt'), {
    secret:    process.env.JWT_SECRET,
    namespace: 'access',
    jwtVerify: 'accessVerify',
    jwtSign:   'accessSign',
    sign: { expiresIn: '15m' },
  });

  // Registrar JWT para refresh token (30 días)
  await fastify.register(require('@fastify/jwt'), {
    secret:    process.env.JWT_REFRESH_SECRET,
    namespace: 'refresh',
    jwtVerify: 'refreshVerify',
    jwtSign:   'refreshSign',
    sign: { expiresIn: '30d' },
  });

  // Decorador: verifica access token en el header
  fastify.decorate('verifyToken', async function(request, reply) {
    try {
      await request.accessVerify();
    } catch {
      reply.code(401).send({ error: 'Token inválido o expirado' });
    }
  });

  // Decorador: verifica rol
  fastify.decorate('requireRole', function(rol) {
    return async function(request, reply) {
      await request.accessVerify();
      if (request.user.rol !== rol && request.user.rol !== 'admin') {
        reply.code(403).send({ error: 'Sin permisos suficientes' });
      }
    };
  });

  // Helper: hashear refresh token antes de guardarlo en DB
  fastify.decorate('hashToken', function(token) {
    return crypto.createHash('sha256').update(token).digest('hex');
  });
});