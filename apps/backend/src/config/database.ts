import mongoose from 'mongoose';
import { env } from './env.js';

let memoryServer: { stop: () => Promise<boolean>; getUri: () => string } | null = null;
let connectedUri = '';
let isInMemory = false;

export function getDbStatus() {
  return {
    connected: mongoose.connection.readyState === 1,
    readyState: mongoose.connection.readyState,
    mode: isInMemory ? 'in-memory' : 'external-mongodb',
    host: mongoose.connection.host || null,
  };
}

export async function connectDatabase(): Promise<{ uri: string; inMemory: boolean }> {
  if (mongoose.connection.readyState === 1) {
    return { uri: connectedUri, inMemory: isInMemory };
  }

  if (env.MONGODB_URI && (!env.isTest || process.env.TEST_USE_EXTERNAL_DB === 'true')) {
    await mongoose.connect(env.MONGODB_URI, {
      serverSelectionTimeoutMS: 10000,
    });
    connectedUri = env.MONGODB_URI;
    isInMemory = false;
    console.log('[DB] Connected to configured MongoDB URI');
    return { uri: connectedUri, inMemory: false };
  }

  if (!env.isProduction && env.USE_IN_MEMORY_DB) {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    const server = await MongoMemoryServer.create({
      instance: { dbName: 'mosaicmarket_ai' },
    });
    memoryServer = server;
    const uri = server.getUri();
    await mongoose.connect(uri);
    connectedUri = uri;
    isInMemory = true;
    console.log('[DB] Started embedded MongoMemoryServer for zero-config development/testing');
    return { uri, inMemory: true };
  }

  throw new Error('MONGODB_URI is required when USE_IN_MEMORY_DB is disabled or in production');
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
