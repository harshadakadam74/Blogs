import { GridFSBucket, MongoClient } from "mongodb";

const uri = process.env.MONGODB_URI;
const databaseName = process.env.MONGODB_DATABASE || "scriptora";

if (!uri) {
  throw new Error("MONGODB_URI must be set in scriptora-ai-server/.env");
}

const client = new MongoClient(uri);
let database;
let filesBucket;

export async function connectDatabase() {
  await client.connect();
  database = client.db(databaseName);
  filesBucket = new GridFSBucket(database, { bucketName: "uploads" });

  await Promise.all([
    database.collection("users").createIndex({ email: 1 }, { unique: true }),
    database.collection("posts").createIndex({ slug: 1 }, { unique: true }),
    database.collection("posts").createIndex({ status: 1, createdAt: -1 }),
    database.collection("posts").createIndex({ status: 1, category: 1, createdAt: -1 }),
    database.collection("posts").createIndex({ userId: 1, status: 1, createdAt: -1 }),
    database.collection("posts").createIndex({ title: "text", content: "text", authorName: "text", category: "text" }),
    database.collection("sessions").createIndex({ tokenHash: 1 }, { unique: true }),
    database.collection("sessions").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    database.collection("passwordResets").createIndex({ tokenHash: 1 }, { unique: true }),
    database.collection("passwordResets").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    database.collection("likes").createIndex({ postId: 1, userId: 1 }, { unique: true }),
    database.collection("likes").createIndex({ userId: 1, createdAt: -1 }),
    database.collection("bookmarks").createIndex({ postId: 1, userId: 1 }, { unique: true }),
    database.collection("bookmarks").createIndex({ userId: 1, createdAt: -1 }),
    database.collection("follows").createIndex({ followerId: 1, followingId: 1 }, { unique: true }),
    database.collection("follows").createIndex({ followerId: 1, createdAt: -1 }),
    database.collection("follows").createIndex({ followingId: 1, createdAt: -1 }),
    database.collection("userSettings").createIndex({ userId: 1 }, { unique: true }),
    database.collection("comments").createIndex({ postId: 1, createdAt: 1 }),
    database.collection("comments").createIndex({ userId: 1, createdAt: -1 }),
    database.collection("notifications").createIndex({ recipientId: 1, createdAt: -1 }),
    database.collection("notifications").createIndex({ recipientId: 1, read: 1, createdAt: -1 }),
    database.collection("newsletterSubscriptions").createIndex({ email: 1 }, { unique: true }),
  ]);
}

export function getDatabase() {
  if (!database) {
    throw new Error("MongoDB has not connected");
  }
  return database;
}

export function getFilesBucket() {
  if (!filesBucket) {
    throw new Error("MongoDB GridFS has not connected");
  }
  return filesBucket;
}
