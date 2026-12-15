import dns from "node:dns";
import mongoose, { type Mongoose } from "mongoose";
import { MongoClient } from "mongodb";
import { getEnv } from "@/lib/env";

function isSrvDnsError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  const code = (err as NodeJS.ErrnoException).code;
  return (
    err.message.includes("querySrv") &&
    (code === "ECONNREFUSED" || code === "ETIMEOUT" || code === "ENOTFOUND")
  );
}

// Enforce global Mongoose safety defaults against NoSQL injection
mongoose.set("strictQuery", true);
mongoose.set("sanitizeFilter", true);

interface MongooseCache {
  conn: Mongoose | null;
  promise: Promise<Mongoose> | null;
}

interface MongoClientCache {
  client: MongoClient | null;
  promise: Promise<MongoClient> | null;
}

declare global {
  var __mongooseCache: MongooseCache | undefined;
  var __mongoClientCache: MongoClientCache | undefined;
}

const mongooseCache: MongooseCache = globalThis.__mongooseCache ?? {
  conn: null,
  promise: null,
};
globalThis.__mongooseCache = mongooseCache;

const mongoClientCache: MongoClientCache = globalThis.__mongoClientCache ?? {
  client: null,
  promise: null,
};
globalThis.__mongoClientCache = mongoClientCache;

/**
 * Connects to MongoDB via Mongoose using a global cache safe for serverless runtimes.
 */
export async function connectDB(): Promise<Mongoose> {
  if (mongooseCache.conn) {
    return mongooseCache.conn;
  }

  if (!mongooseCache.promise) {
    const { MONGODB_URI } = getEnv();
    const opts = {
      bufferCommands: false,
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 15000,
    };

    mongooseCache.promise = mongoose
      .connect(MONGODB_URI, opts)
      .catch(async (err: unknown) => {
        // Windows local resolvers sometimes refuse SRV queries; retry once with public DNS
        if (isSrvDnsError(err)) {
          dns.setServers(["8.8.8.8", "1.1.1.1"]);
          return mongoose.connect(MONGODB_URI, opts);
        }
        throw err;
      })
      .catch((err: unknown) => {
        mongooseCache.promise = null;
        throw err;
      });
  }

  mongooseCache.conn = await mongooseCache.promise;
  return mongooseCache.conn;
}

/**
 * Returns a cached native MongoClient promise (for Auth.js MongoDB adapter).
 */
export async function getMongoClient(): Promise<MongoClient> {
  if (mongoClientCache.client) {
    return mongoClientCache.client;
  }

  if (!mongoClientCache.promise) {
    const { MONGODB_URI } = getEnv();
    const opts = {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 15000,
    };

    mongoClientCache.promise = new MongoClient(MONGODB_URI, opts)
      .connect()
      .catch(async (err: unknown) => {
        if (isSrvDnsError(err)) {
          dns.setServers(["8.8.8.8", "1.1.1.1"]);
          return new MongoClient(MONGODB_URI, opts).connect();
        }
        throw err;
      })
      .catch((err: unknown) => {
        mongoClientCache.promise = null;
        throw err;
      });
  }

  mongoClientCache.client = await mongoClientCache.promise;
  return mongoClientCache.client;
}
