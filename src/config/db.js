import mongoose from 'mongoose';

/**
 * Connect to MongoDB using MONGODB_URI from environment variables.
 * The URI must be configured in server/.env (see server/.env.example).
 */
export async function connectDB(uri = process.env.MONGODB_URI) {
  if (!uri) {
    throw new Error(
      'MONGODB_URI is not set. Add it to server/.env (see server/.env.example).'
    );
  }
  await mongoose.connect(uri);
  return mongoose.connection;
}
