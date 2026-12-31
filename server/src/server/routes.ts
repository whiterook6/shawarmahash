import { FastifyInstance } from "fastify";
import { ChatController, ChatSchemas } from "../chat";
import { EventsController, EventsSchemas } from "../events";
import { HealthController, HealthSchemas } from "../health";
import { IdentityController, IdentitySchemas } from "../identity";
import { PlayersController, PlayersSchemas } from "../players";
import { TeamsController, TeamsSchemas } from "../teams";

export const loadRoutes = (fastify: FastifyInstance) => {
  const startTime = new Date();
  fastify.get(
    "/api/health",
    HealthSchemas.getHealth,
    async (request, reply) => {
      return HealthController.getHealth(request, reply, startTime);
    },
  );
  fastify.post(
    "/api/identity",
    IdentitySchemas.postIdentity,
    IdentityController.postIdentity,
  );

  fastify.get(
    "/api/players/top",
    PlayersSchemas.getTopPlayers,
    PlayersController.getTopPlayers,
  );
  fastify.get(
    "/api/players",
    PlayersSchemas.getPlayers,
    PlayersController.getPlayers,
  );
  fastify.get(
    "/api/players/me/score",
    PlayersSchemas.getMyScore,
    PlayersController.getMyScore,
  );
  fastify.get(
    "/api/players/:identity/score",
    PlayersSchemas.getPlayerScore,
    PlayersController.getPlayerScore,
  );

  fastify.get(
    "/api/teams/top",
    TeamsSchemas.getTopTeams,
    TeamsController.getTopTeams,
  );
  fastify.get("/api/teams", TeamsSchemas.getTeams, TeamsController.getTeams);
  fastify.get(
    "/api/teams/:team/score",
    TeamsSchemas.getTeamScore,
    TeamsController.getTeamScore,
  );
  fastify.get(
    "/api/teams/:team/players",
    TeamsSchemas.getTeamPlayers,
    TeamsController.getTeamPlayers,
  );
  fastify.get(
    "/api/teams/:team",
    TeamsSchemas.getTeam,
    TeamsController.getTeam,
  );
  fastify.post(
    "/api/teams/:team/chain",
    TeamsSchemas.submitBlock,
    TeamsController.submitBlock,
  );

  fastify.get(
    "/api/chat/public",
    ChatSchemas.getPublicChatMessages,
    ChatController.getPublicChatMessages,
  );
  fastify.get(
    "/api/chat/teams/:team",
    ChatSchemas.getTeamChatMessages,
    ChatController.getTeamChatMessages,
  );
  fastify.get(
    "/api/chat/players/:player",
    ChatSchemas.getPlayerChatMessages,
    ChatController.getPlayerChatMessages,
  );

  // A 429 permanently closes an EventSource, so don't rate limit the stream
  fastify.get(
    "/api/events",
    { ...EventsSchemas.getEvents, config: { rateLimit: false } },
    EventsController.getEvents,
  );
};
