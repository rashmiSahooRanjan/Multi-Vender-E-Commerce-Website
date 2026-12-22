import http from 'http';
import { Server as SocketIOServer } from 'socket.io';
import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { env } from './config/env.js';
import { runSeed } from './scripts/seed.js';
import { setSocketServer } from './services/socket.service.js';

async function bootstrap() {
  const db = await connectDatabase();
  if (!env.isProduction && (db.inMemory ? env.AUTO_SEED_IN_MEMORY : true)) {
    const seeded = await runSeed(false);
    if (seeded.seeded) {
      console.log(`[Seed] Populated ${db.inMemory ? 'in-memory' : 'empty'} MongoDB with demo data:`, seeded.counts);
    }
  }

  const app = createApp();
  const server = http.createServer(app);

  const io = new SocketIOServer(server, {
    cors: {
      origin: env.isProduction ? env.CORS_ORIGINS : true,
      credentials: true,
    },
  });
  setSocketServer(io);

  io.on('connection', (socket) => {
    socket.on('join:user', (userId: string) => {
      if (userId) socket.join(`user:${userId}`);
    });
    socket.on('join:room', (roomId: string) => {
      if (roomId) socket.join(`room:${roomId}`);
    });
  });

  server.listen(env.PORT, '0.0.0.0', () => {
    console.log(`\n🚀 SahooMart AI Backend running on ${env.BACKEND_URL} (port ${env.PORT})`);
    console.log(`📚 API Docs (Swagger): ${env.BACKEND_URL}/api/docs`);
    console.log(`💚 Health Check: ${env.BACKEND_URL}/api/v1/health\n`);
  });

  const shutdown = async () => {
    console.log('[Server] Shutting down gracefully...');
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrap().catch((err) => {
  console.error('[Bootstrap Error]', err);
  process.exit(1);
});
