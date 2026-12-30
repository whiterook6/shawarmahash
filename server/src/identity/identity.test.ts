import { describe, it } from "node:test";
import { IdentityService } from "./identity.service";
import expect from "expect";

describe("IdentityService", () => {
  describe("generateIdentityToken", () => {
    it("It can generate a random identity token", () => {
      const identityService = new IdentityService();
      const identityToken = identityService.generateIdentityToken();
      expect(identityToken).toBeDefined();
      expect(identityToken.length).toBe(16);
    });

    it("It can generate a derived identity token from an identity token and a secret", () => {
      const identityService = new IdentityService();
      const identityToken = identityService.generateIdentityToken();
      const secret = "test-secret";
      const derivedIdentityToken = identityService.generateDerivedIdentityToken(
        {
          identityToken,
          secret,
        },
      );
      expect(derivedIdentityToken).toBeDefined();
      expect(derivedIdentityToken.length).toBe(16);
    });
  });
});
