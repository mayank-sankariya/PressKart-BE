import mongoose from 'mongoose';

let cached = globalThis.__mongooseConn;

/**
 * Connect to MongoDB using MONGODB_URI from environment variables.
 * Connection is cached so serverless invocations reuse the same socket.
 */
export async function connectDB(uri = process.env.MONGODB_URI) {
  if (!uri) {
    throw new Error(
      'MONGODB_URI is not set. Add it to server/.env (see server/.env.example).'
    );
  }

  if (cached?.conn && mongoose.connection.readyState === 1) {
    return cached.conn;
  }

  if (!cached) {
    cached = globalThis.__mongooseConn = { conn: null, promise: null };
  }

  if (!cached.promise) {
    cached.promise = mongoose.connect(uri).then((m) => {
      cached.conn = m.connection;
      return m.connection;
    });
  }

  try {
    cached.conn = await cached.promise;
  } catch (err) {
    cached.promise = null;
    throw err;
  }

  return cached.conn;
}
