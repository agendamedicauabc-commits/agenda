const Fastify = require('fastify');

const app = Fastify({ logger: true });

app.get('/health', async () => ({
  status: 'ok'
}));

const PORT = process.env.PORT || 3000;
app.listen({ port: PORT }).then(() => {
  app.log.info(`Server listening on http://localhost:${PORT}`);
});