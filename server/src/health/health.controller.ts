import { FastifyReply, FastifyRequest } from "fastify";
import { HealthService } from "./health.service";

export const HealthController = {
  getHealth: async (
    _: FastifyRequest,
    reply: FastifyReply,
    startTime: Date,
  ) => {
    const health = await new HealthService().getHealth(startTime);
    return reply.status(200).send(health);
  },
};
