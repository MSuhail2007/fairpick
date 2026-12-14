import "dotenv/config";
import app from "./app.js";
import { connectDB } from "./config/db.js";
import mongoose from "mongoose";

const PORT = process.env.PORT || 5001;

async function start() {
  try {
    await connectDB(process.env.MONGODB_URI);
    const server = app.listen(PORT, () => {
      console.log(`FairPick API listening on http://localhost:${PORT}`);
    });

    const shutdown = async (signal) => {
      console.log(`\n${signal} received, shutting down...`);
      server.close(async () => {
        try {
          await mongoose.disconnect();
          console.log("MongoDB disconnected.");
        } catch (err) {
          console.error("Error disconnecting MongoDB:", err.message);
        }
        process.exit(0);
      });
      // Force exit if connections don't close within 5s
      setTimeout(() => {
        console.error("Forced shutdown: HTTP server did not close in time.");
        process.exit(1);
      }, 5000).unref();
    };

    process.on("SIGINT", () => shutdown("SIGINT"));
    process.on("SIGTERM", () => shutdown("SIGTERM"));
  } catch (err) {
    console.error("Failed to start server:", err.message);
    process.exit(1);
  }
}

start();
