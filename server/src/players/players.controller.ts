import { FastifyReply, FastifyRequest } from "fastify";
import { EnvController } from "../env";
import { IdentityService } from "../identity";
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
    const identityToken = request.cookies.identityToken;
    if (!identityToken) {
      return reply.status(401).send({ error: "Unauthorized" });
    }
    const derivedIdentity = new IdentityService().generateDerivedIdentityToken({
      identityToken,
      secret: EnvController.env.IDENTITY_SECRET,
    });
    const score = new PlayersService().getPlayerScore(derivedIdentity);
    return reply.status(200).send({
      identity: identityToken,
      score,
      you: true,
    });
  },

  getPlayerScore: async (
    request: FastifyRequest<{
      Params: { identity: string };
    }>,
    reply: FastifyReply,
  ) => {
    const score = new PlayersService().getPlayerScore(request.params.identity);
    return reply.status(200).send({
      identity: request.params.identity,
      score,
    });
  },
};
