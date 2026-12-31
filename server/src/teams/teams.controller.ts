import { FastifyReply, FastifyRequest } from "fastify";
import { TeamsService } from "./teams.service";

export const TeamsController = {
  getTopTeams: async (_: FastifyRequest, reply: FastifyReply) => {
    const topTeams = new TeamsService().getTopTeams();
    return reply.status(200).send(topTeams);
  },

  getTeams: async (_: FastifyRequest, reply: FastifyReply) => {
    const teamScores = new TeamsService().getAllTeamScores();
    return reply.status(200).send(teamScores);
  },

  getTeamScore: async (
    request: FastifyRequest<{
      Params: { team: string };
    }>,
    reply: FastifyReply,
  ) => {
    const score = new TeamsService().getTeamScore(request.params.team);
    return reply.status(200).send({
      team: request.params.team,
      score,
    });
  },

  getTeamPlayers: async (
    request: FastifyRequest<{
      Params: { team: string };
    }>,
    reply: FastifyReply,
  ) => {
    const players = new TeamsService().getTeamPlayers(request.params.team);
    return reply.status(200).send(players);
  },

  getTeam: async (
    request: FastifyRequest<{
      Params: { team: string };
    }>,
    reply: FastifyReply,
  ) => {
    const miningInfo = new TeamsService().getTeamMiningInfo(
      request.params.team,
    );
    return reply.status(200).send(miningInfo);
  },

  submitBlock: async (
    request: FastifyRequest<{
      Params: { team: string };
      Body: {
        previousHash: string;
        player: string;
        nonce: number;
        identity: string;
        hash: string;
        data?: Record<string, unknown>;
      };
    }>,
    reply: FastifyReply,
  ) => {
    const { team } = request.params;
    const { previousHash, player, nonce, identity, hash, data } = request.body;
    const chainState = await new TeamsService().submitBlock({
      team,
      previousHash,
      player,
      nonce,
      identity,
      hash,
      data,
    });
    return reply.status(200).send({
      team,
      ...chainState,
    });
  },
};
