import { FastifyReply } from "fastify";
import { BroadcastMessage } from "../broadcast/broadcast.types";
import { broadcast } from "../broadcast/instance";
import { EnvController } from "../env";
import { IdentityService } from "../identity";

export class EventsService {
  getEvents(
    args: {
      team: string;
      player: string;
      identity: string;
    },
    reply: FastifyReply,
  ): void {
    const { team, player, identity } = args;
    const derivedIdentity = new IdentityService().generateDerivedIdentityToken({
      identityToken: identity,
      secret: EnvController.env.IDENTITY_SECRET,
    });

    reply.hijack();

    // Set SSE headers
    reply.raw.setHeader("Content-Type", "text/event-stream");
    reply.raw.setHeader("Cache-Control", "no-cache");
    reply.raw.setHeader("Connection", "keep-alive");
    reply.raw.setHeader("X-Accel-Buffering", "no");

    // Send initial connection message
    try {
      reply.raw.write(
        `data: ${JSON.stringify({ type: "connection", payload: { status: "open", identity: derivedIdentity } })}\n\n`,
      );
    } catch {
      // Client may have disconnected immediately
      return;
    }

    let isClosed = false;
    const unsubscribe = broadcast.subscribe({
      team,
      player,
      identity: derivedIdentity,
      send: (data: BroadcastMessage) => {
        if (!isClosed) {
          try {
            reply.raw.write(`data: ${JSON.stringify(data)}\n\n`);
          } catch {
            // Connection closed or error writing
            isClosed = true;
            unsubscribe();
          }
        }
      },
      close: () => {
        if (!isClosed) {
          isClosed = true;
          try {
            // End the response and destroy the socket to ensure clean closure
            reply.raw.end();
            // Also destroy the socket if it exists to force immediate closure
            if (reply.raw.socket && !reply.raw.socket.destroyed) {
              reply.raw.socket.destroy();
            }
          } catch {
            // Ignore errors when closing
          }
        }
      },
    });

    // Clean up on client disconnect
    reply.raw.on("close", () => {
      unsubscribe();
    });
    reply.raw.on("error", () => {
      unsubscribe();
    });
  }
}
