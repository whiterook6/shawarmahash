import { FastifyReply, FastifyRequest } from "fastify";
import { PlayersService } from "./players.service";

export const PlayersController = {
  getTopPlayers: async (_: FastifyRequest, reply: FastifyReply) => {
    const topPlayers = new PlayersService().getTopPlayers();
    return reply.status(200).send(topPlayers);
  },

  getPlayers: async (_: FastifyRequest, reply: FastifyReply) => {
    const playerScores = new PlayersService().getAllPlayerScores();
    return reply.status(200).send(playerScores);
  },

  getMyScore: async (request: FastifyRequest, reply: FastifyReply) => {
    const identity = request.cookies.identityToken;
    if (!identity) {
      return reply.status(401).send({ error: "Unauthorized" });
    }
    const score = new PlayersService().getMyScore(identity);
    return reply.status(200).send(score);
  },

  getPlayerScore: async (
    request: FastifyRequest<{
      Params: { identity: string };
    }>,
    reply: FastifyReply,
  ) => {
    const score = new PlayersService().getPlayerScore(request.params.identity);
    return reply.status(200).send(score);
  },
};
