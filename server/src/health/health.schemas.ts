export const HealthSchemas = {
  getHealth: {
    schema: {
      response: {
        200: {
          type: "object",
          properties: {
            gitHash: { type: "string" },
            startTime: { type: "string" },
            now: { type: "string" },
            uptime: { type: "number" },
            activeChains: { type: "number" },
            totalBlocks: { type: "number" },
            memoryUsage: {
              type: "object",
              properties: {
                rss: { type: "number" },
                heapTotal: { type: "number" },
                heapUsed: { type: "number" },
                external: { type: "number" },
              },
              required: ["rss", "heapTotal", "heapUsed", "external"],
              additionalProperties: false,
            },
            databaseStatus: { type: "boolean" },
            sseClients: { type: "number" },
          },
          required: [
            "gitHash",
            "startTime",
            "now",
            "uptime",
            "activeChains",
            "totalBlocks",
            "memoryUsage",
            "databaseStatus",
            "sseClients",
          ],
          additionalProperties: false,
        },
      },
    },
  },
};
