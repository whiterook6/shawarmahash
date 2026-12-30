import { getGame } from "../context";
import { EnvController } from "../env";
import { IdentityService } from "../identity";
import { PlayerScore } from "../score/score";

export class PlayersService {
  getTopPlayers(): PlayerScore[] {
    return getGame().getTopPlayers();
  }

  getAllPlayerScores(): PlayerScore[] {
    return getGame().getAllPlayerScores();
  }

  getMyScore(identityToken: string): {
    identity: string;
    score: number;
    you: true;
  } {
    const derivedIdentity = new IdentityService().generateDerivedIdentityToken({
      identityToken,
      secret: EnvController.env.IDENTITY_SECRET,
    });
    const score = getGame().getPlayerScore(derivedIdentity);
    return { identity: identityToken, score, you: true };
  }

  getPlayerScore(identity: string): { identity: string; score: number } {
    const score = getGame().getPlayerScore(identity);
    return { identity, score };
  }
}
