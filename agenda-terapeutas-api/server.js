require('dotenv').config();
const Fastify = require('fastify');
const fp      = require('fastify-plugin');

const app = Fastify({
  logger: process.env.NODE_ENV === 'development'
    ? { transport: { target: 'pino-pretty' } }
    : true,
});

async function start() {
  await app.register(require('@fastify/cors'), {
    origin: (origin, cb) => {
      const allowed = [
        'http://localhost:5173',
        'http://localhost:4173',
        process.env.FRONTEND_URL,
      ].filter(Boolean);
      if (!origin || allowed.includes(origin)) {
        cb(null, true);
      } else {
        cb(new Error('Not allowed by CORS'));
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });

  await app.register(require('@fastify/cookie'));
  await app.register(require('./plugins/auth'));

  await app.register(fp(require('./routes/auth')));
  await app.register(fp(require('./routes/pacientes')));
  await app.register(fp(require('./routes/terapeutas')));
  await app.register(fp(require('./routes/citas')));;
  await app.register(fp(require('./routes/bloqueos')));
  await app.register(require('./routes/dashboard'));
  
  // Mostrar rutas registradas en startup (útil para depuración)
  try {
    console.log('\n=== Registered routes ===\n');
    console.log(app.printRoutes());
    console.log('\n========================\n');
  } catch (e) {
    console.error('Error printing routes:', e);
  }


  app.get('/health', async () => ({ status: 'ok', ts: new Date() }));

  // ← debe ir antes del listen
  app.setErrorHandler((error, request, reply) => {
    app.log.error(error);
    const statusCode = error.statusCode ?? 500;
    reply.code(statusCode).send({
      error: error.message ?? 'Error interno del servidor',
    });
  });

  const PORT = process.env.PORT || 3000;
  await app.listen({ port: PORT, host: '0.0.0.0' });
}

start().catch(err => {
  console.error(err);
  process.exit(1);
});