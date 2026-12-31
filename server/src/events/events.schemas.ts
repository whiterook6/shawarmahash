import { IdentitySchemaRefs } from "../identity/identity.schemas";
import { PlayersSchemaRefs } from "../players/players.schemas";
import { TeamsSchemaRefs } from "../teams/teams.schemas";

export const EventsSchemas = {
  getEvents: {
    schema: {
      querystring: {
        type: "object",
        properties: {
          team: TeamsSchemaRefs.teamName,
          player: PlayersSchemaRefs.playerName,
          identity: IdentitySchemaRefs.identity,
        },
        required: ["team", "player", "identity"],
        additionalProperties: false,
      },
    },
  },
};
