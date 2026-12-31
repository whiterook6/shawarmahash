import { createServer } from "./server/server";
import { broadcast } from "./broadcast/instance";
import { join } from "path";
import { EnvController } from "./env";
import { Announcer } from "./announcer";
import { startHealthcheckPing } from "./healthcheck";
import { closeDatabase, initializeDatabase } from "./database";
import { TeamsService } from "./teams";

// Start server
const start = async () => {
  EnvController.verifyEnv();
  EnvController.printENV();

  const databasePath = EnvController.env.DATABASE_PATH;
  const migrationsPath = join(process.cwd(), "src", "database", "migrations");

  const database = initializeDatabase(databasePath);
  database.createMigrationsTable();
  await database.runMigrations(migrationsPath);

  try {
    new TeamsService().verifyAllChains();
  } catch (error) {
    console.error(
      error instanceof Error ? error.message : "Chain verification failed",
    );
    closeDatabase();
    process.exit(1);
  }

  const announcer = new Announcer();
  announcer.start();

  const fastify = await createServer();
  let stopHealthcheckPing: (() => void) | null = null;

  const shutdown = async () => {
    if (stopHealthcheckPing) {
      stopHealthcheckPing();
    }
    announcer.stop();
    console.log("[Shutdown] Starting graceful shutdown...");
    try {
      // Close all SSE connections first to allow the server to exit cleanly
      broadcast.closeAll();
      // Give connections a moment to close
      await new Promise((resolve) => setTimeout(resolve, 100));
      await fastify.close();
    } catch (err) {
      fastify.log.error(err, "Failed to close Fastify");
    }
    closeDatabase();
  };

  // Set up a timeout to force exit if shutdown takes too long
  let shutdownTimeout: NodeJS.Timeout | null = null;
  const forceExit = () => {
    if (shutdownTimeout) {
      clearTimeout(shutdownTimeout);
    }
    console.log("[Shutdown] Forcing exit after timeout");
    process.exit(0);
  };

  process.on("SIGTERM", () => {
    shutdownTimeout = setTimeout(forceExit, 5000); // Force exit after 5 seconds
    shutdown().finally(() => {
      if (shutdownTimeout) {
        clearTimeout(shutdownTimeout);
      }
      process.exit(0);
    });
  });
  process.on("SIGINT", () => {
    shutdownTimeout = setTimeout(forceExit, 5000); // Force exit after 5 seconds
    shutdown().finally(() => {
      if (shutdownTimeout) {
        clearTimeout(shutdownTimeout);
      }
      process.exit(0);
    });
  });
  process.on("uncaughtException", (err) => {
    fastify.log.error(err, "Uncaught exception");
    shutdown().finally(() => {
      process.exit(1);
    });
  });
  process.on("unhandledRejection", (err) => {
    fastify.log.error(err, "Unhandled rejection");
    shutdown().finally(() => {
      process.exit(1);
    });
  });

  try {
    await fastify.listen({ port: 3000, host: "0.0.0.0" });
    console.log("🚀 Server running on http://0.0.0.0:3000");
    if (EnvController.env.HEALTHCHECK_PING_URL) {
      stopHealthcheckPing = startHealthcheckPing(
        EnvController.env.HEALTHCHECK_PING_URL,
      );
    }
  } catch (err) {
    fastify.log.error(err, "Failed to start Fastify");
    await shutdown();
    process.exit(1);
  }
};

start();
