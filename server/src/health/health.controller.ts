import { FastifyReply, FastifyRequest } from "fastify";
import { HealthService } from "./health.service";

export const HealthController = {
  getHealth: async (_: FastifyRequest, reply: FastifyReply) => {
    const health = await new HealthService().getHealth();
    return reply.status(200).send(health);
  },
};
