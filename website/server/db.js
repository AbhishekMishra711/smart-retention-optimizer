import mongoose from "mongoose";

let mongoConnected = false;
let connectPromise = null;

export async function connectDB() {
  if (mongoConnected && mongoose.connection.readyState === 1) {
    return true;
  }
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    return false;
  }
  if (!connectPromise) {
    connectPromise = mongoose
      .connect(uri, { serverSelectionTimeoutMS: 5000 })
      .then(() => {
        mongoConnected = true;
        console.log("Connected to MongoDB.");
        return true;
      })
      .catch(() => {
        mongoConnected = false;
        connectPromise = null;
        return false;
      });
  }
  return connectPromise;
}

export function isMongoConnected() {
  return mongoConnected && mongoose.connection.readyState === 1;
}
