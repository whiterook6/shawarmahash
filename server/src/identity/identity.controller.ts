import { FastifyReply, FastifyRequest } from "fastify";
import { EnvController } from "../env";
import { IdentityService } from "./identity.service";

export const IdentityController = {
  postIdentity: async (_: FastifyRequest, reply: FastifyReply) => {
    const identityToken = new IdentityService().generateIdentityToken();
    reply.setCookie("identityToken", identityToken, {
      path: "/",
      httpOnly: true,
      secure: EnvController.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 365, // 1 year
    });
    return reply.status(200).send({ identityToken });
  },
};
