import { FastifyReply, FastifyRequest } from "fastify";
import { EventsService } from "./events.service";

export const EventsController = {
  getEvents: async (
    request: FastifyRequest<{
      Querystring: {
        team: string;
        player: string;
        identity: string;
      };
    }>,
    reply: FastifyReply,
  ) => {
    const { team, player, identity } = request.query;
    if (!team || !player || !identity) {
      return reply
        .status(400)
        .send({ error: "Missing required query parameters" });
    }

    new EventsService().getEvents({ team, player, identity }, reply);
  },
};
