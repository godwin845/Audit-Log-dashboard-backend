import mongoose from "mongoose";

export async function connectDB(): Promise<void> {

  const uri = process.env.MONGO_URI;

  if (!uri) {
    throw new Error("MONGO_URI is not set in the environment");
  }

  mongoose.set("strictQuery", true);
  await mongoose.connect(uri, {
    maxPoolSize: 20,
  });
  console.log(`[mongo] connected -> ${mongoose.connection.name}`);
}
