export const IdentitySchemaRefs = {
  identity: {
    type: "string",
    minLength: 16,
    maxLength: 16,
    pattern: "^[0-9a-f]{16}$",
  },
} as const;

export const IdentitySchemas = {
  postIdentity: {
    schema: {
      response: {
        200: {
          type: "object",
          properties: {
            identityToken: IdentitySchemaRefs.identity,
          },
          required: ["identityToken"],
          additionalProperties: false,
        },
      },
    },
  },
};
