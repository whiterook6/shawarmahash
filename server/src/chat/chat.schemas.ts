import { IdentitySchemaRefs } from "../identity/identity.schemas";
import { PlayersSchemaRefs } from "../players/players.schemas";
import { TeamsSchemaRefs } from "../teams/teams.schemas";

const chatMessageItem = {
  type: "object",
  properties: {
    hashCode: TeamsSchemaRefs.hashCode,
    player: PlayersSchemaRefs.playerName,
    team: TeamsSchemaRefs.teamName,
    identity: IdentitySchemaRefs.identity,
    message: { type: "string" },
  },
  required: ["hashCode", "player", "team", "identity", "message"],
  additionalProperties: false,
} as const;

export const ChatSchemas = {
  getPublicChatMessages: {
    schema: {
      response: {
        200: {
          type: "array",
          items: chatMessageItem,
          additionalItems: false,
        },
      },
    },
  },
  getTeamChatMessages: {
    schema: {
      params: {
        type: "object",
        properties: {
          team: TeamsSchemaRefs.teamName,
        },
        required: ["team"],
        additionalProperties: false,
      },
      response: {
        200: {
          type: "array",
          items: chatMessageItem,
          additionalItems: false,
        },
      },
    },
  },
  getPlayerChatMessages: {
    schema: {
      params: {
        type: "object",
        properties: {
          player: PlayersSchemaRefs.playerName,
        },
        required: ["player"],
        additionalProperties: false,
      },
      response: {
        200: {
          type: "array",
          items: chatMessageItem,
          additionalItems: false,
        },
      },
    },
  },
};
