import cookie from "@fastify/cookie";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import staticFiles from "@fastify/static";
import Fastify, { FastifyReply, FastifyRequest } from "fastify";
import { dirname, join } from "path";
import { fileURLToPath } from "url";
import { errorHandler } from "../error/errors";
import { loadRoutes } from "./routes";

export async function createServer() {
  const fastify = Fastify({
    logger: false,
    // Behind Caddy, so take the client IP from X-Forwarded-For. Otherwise every
    // player shares one rate limit bucket.
    trustProxy: true,
  });

  fastify.register(helmet, {
    contentSecurityPolicy: {
      directives: {
        scriptSrc: ["'self'", "'unsafe-inline'"],
      },
    },
  });
  fastify.register(rateLimit, {
    max: 250,
    timeWindow: "1m",
  });

  await fastify.register(cookie);

  fastify.setErrorHandler(errorHandler);

  loadRoutes(fastify);

  // Serve static files from webui/dist directory (registered last so API routes take precedence)
  // Use WEBUI_DIST_PATH environment variable if set, otherwise use relative path from built output
  const webuiDistPath =
    process.env.WEBUI_DIST_PATH ||
    (() => {
      const __filename = fileURLToPath(import.meta.url);
      const __dirname = dirname(__filename);
      return join(__dirname, "../../webui/dist");
    })();

  fastify.register(staticFiles, {
    root: webuiDistPath,
    prefix: "/",
  });

  // Catch-all route for SPA: serve index.html for any non-API route
  fastify.setNotFoundHandler(
    async (request: FastifyRequest, reply: FastifyReply) => {
      // Don't serve index.html for API routes
      if (request.url.startsWith("/api")) {
        return reply.status(404).send({ error: "Not found" });
      }

      // Serve index.html for all other routes (SPA routing)
      return reply.sendFile("index.html", webuiDistPath);
    },
  );

  return fastify;
}
