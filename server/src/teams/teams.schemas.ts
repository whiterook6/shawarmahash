import { IdentitySchemaRefs } from "../identity/identity.schemas";
import { PlayersSchemaRefs } from "../players/players.schemas";

export const TeamsSchemaRefs = {
  teamName: {
    type: "string",
    minLength: 3,
    maxLength: 3,
    pattern: "^[A-Z]{3}$",
  },
  hashCode: {
    type: "string",
    minLength: 32,
    maxLength: 32,
    pattern: "^[0-9a-f]{32}$",
  },
  nonce: {
    type: "integer",
    minimum: 1,
  },
  timestamp: {
    type: "integer",
    minimum: 1,
  },
} as const;

const teamScoreItem = {
  type: "object",
  properties: {
    team: TeamsSchemaRefs.teamName,
    score: { type: "number" },
  },
  required: ["team", "score"],
  additionalProperties: false,
} as const;

export const TeamsSchemas = {
  getTeams: {
    schema: {
      response: {
        200: {
          type: "array",
          items: teamScoreItem,
          additionalItems: false,
        },
      },
    },
  },
  getTeamScore: {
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
          type: "object",
          properties: {
            team: TeamsSchemaRefs.teamName,
            score: { type: "number" },
          },
          required: ["team", "score"],
          additionalProperties: false,
        },
      },
    },
  },
  getTopTeams: {
    schema: {
      response: {
        200: {
          type: "array",
          items: teamScoreItem,
          additionalItems: false,
        },
      },
    },
  },
  getTeamPlayers: {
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
          items: {
            type: "object",
            properties: {
              player: PlayersSchemaRefs.playerName,
              identity: IdentitySchemaRefs.identity,
            },
            required: ["player", "identity"],
            additionalProperties: false,
          },
          additionalItems: false,
        },
      },
    },
  },
  getTeam: {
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
          type: "object",
          properties: {
            team: TeamsSchemaRefs.teamName,
            /** Index of the chain's last block, or -1 if there is no chain yet */
            index: { type: "integer" },
            previousHash: TeamsSchemaRefs.hashCode,
            previousTimestamp: { type: "number" },
            difficulty: { type: "string" },
          },
          required: [
            "team",
            "index",
            "previousHash",
            "previousTimestamp",
            "difficulty",
          ],
          additionalProperties: false,
        },
      },
    },
  },
  submitBlock: {
    schema: {
      params: {
        type: "object",
        properties: {
          team: TeamsSchemaRefs.teamName,
        },
        required: ["team"],
        additionalProperties: false,
      },
      body: {
        type: "object",
        properties: {
          previousHash: TeamsSchemaRefs.hashCode,
          player: PlayersSchemaRefs.playerName,
          identity: IdentitySchemaRefs.identity,
          nonce: TeamsSchemaRefs.nonce,
          hash: TeamsSchemaRefs.hashCode,
          data: {
            type: "object",
            additionalProperties: true,
          },
        },
        required: ["previousHash", "player", "identity", "nonce", "hash"],
        additionalProperties: false,
      },
      response: {
        200: {
          type: "object",
          properties: {
            team: TeamsSchemaRefs.teamName,
            recent: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  index: { type: "number" },
                  player: PlayersSchemaRefs.playerName,
                  team: TeamsSchemaRefs.teamName,
                  timestamp: TeamsSchemaRefs.timestamp,
                  nonce: TeamsSchemaRefs.nonce,
                  hash: TeamsSchemaRefs.hashCode,
                  previousHash: TeamsSchemaRefs.hashCode,
                  data: {
                    type: "object",
                    additionalProperties: true,
                  },
                },
                required: [
                  "index",
                  "player",
                  "team",
                  "timestamp",
                  "nonce",
                  "hash",
                  "previousHash",
                ],
                additionalProperties: false,
              },
              additionalItems: false,
            },
            difficulty: { type: "string" },
          },
          required: ["team", "recent", "difficulty"],
          additionalProperties: false,
        },
      },
    },
  },
};
