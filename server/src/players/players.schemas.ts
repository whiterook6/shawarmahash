import { IdentitySchemaRefs } from "../identity/identity.schemas";

export const PlayersSchemaRefs = {
  playerName: {
    type: "string",
    minLength: 3,
    maxLength: 3,
    pattern: "^[A-Z]{3}$",
  },
} as const;

const playerScoreItem = {
  type: "object",
  properties: {
    player: PlayersSchemaRefs.playerName,
    identity: IdentitySchemaRefs.identity,
    score: { type: "number" },
  },
  required: ["player", "identity", "score"],
  additionalProperties: false,
} as const;

export const PlayersSchemas = {
  getPlayers: {
    schema: {
      response: {
        200: {
          type: "array",
          items: playerScoreItem,
          additionalItems: false,
        },
      },
    },
  },
  getMyScore: {
    schema: {
      response: {
        200: {
          type: "object",
          properties: {
            identity: IdentitySchemaRefs.identity,
            score: { type: "number" },
            you: { type: "boolean" },
          },
          required: ["identity", "score", "you"],
          additionalProperties: false,
        },
      },
    },
  },
  getPlayerScore: {
    schema: {
      params: {
        type: "object",
        properties: {
          identity: IdentitySchemaRefs.identity,
        },
        required: ["identity"],
        additionalProperties: false,
      },
      response: {
        200: {
          type: "object",
          properties: {
            identity: IdentitySchemaRefs.identity,
            score: { type: "number" },
          },
          required: ["identity", "score"],
          additionalProperties: false,
        },
      },
    },
  },
  getTopPlayers: {
    schema: {
      response: {
        200: {
          type: "array",
          items: playerScoreItem,
          additionalItems: false,
        },
      },
    },
  },
};
