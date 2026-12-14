import mongoose from "mongoose";

let mongoConnected = false;

export async function connectDB() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.log("MONGODB_URI not set; running with local JSON fallback store.");
    return false;
  }
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 2000 });
    mongoConnected = true;
    console.log("Connected to MongoDB.");
    return true;
  } catch (err) {
    console.log("MongoDB unavailable; running with local JSON fallback store.");
    mongoConnected = false;
    return false;
  }
}

export function isMongoConnected() {
  return mongoConnected;
}
