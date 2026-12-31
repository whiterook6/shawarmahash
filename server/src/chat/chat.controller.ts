import { FastifyReply, FastifyRequest } from "fastify";
import { ChatService } from "./chat.service";

export const ChatController = {
  getPublicChatMessages: async (_: FastifyRequest, reply: FastifyReply) => {
    const messages = new ChatService().getPublicChatMessages();
    return reply.status(200).send(messages);
  },

  getTeamChatMessages: async (
    request: FastifyRequest<{
      Params: { team: string };
    }>,
    reply: FastifyReply,
  ) => {
    const messages = new ChatService().getTeamChatMessages(request.params.team);
    return reply.status(200).send(messages);
  },

  getPlayerChatMessages: async (
    request: FastifyRequest<{
      Params: { player: string };
    }>,
    reply: FastifyReply,
  ) => {
    const messages = new ChatService().getPlayerChatMessages(
      request.params.player,
    );
    return reply.status(200).send(messages);
  },
};
