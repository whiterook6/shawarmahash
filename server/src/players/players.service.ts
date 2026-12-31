import { getDatabaseService } from "../database";
import { EnvController } from "../env";
import { IdentityService } from "../identity";
import { PlayerScore } from "../score/score";

type PlayerScoreRow = {
  player: string;
  identity: string;
  score: number;
};

const IDENTITY_SCORES_SQL = `
  WITH identity_scores AS (
    SELECT identity, COUNT(*) AS score
    FROM blocks
    GROUP BY identity
  ),
  latest_names AS (
    SELECT identity, player
    FROM (
      SELECT
        identity,
        player,
        ROW_NUMBER() OVER (
          PARTITION BY identity
          ORDER BY timestamp DESC, team DESC, "index" DESC
        ) AS recency
      FROM blocks
    )
    WHERE recency = 1
  )
  SELECT
    latest_names.player AS player,
    identity_scores.identity AS identity,
    identity_scores.score AS score
  FROM identity_scores
  JOIN latest_names ON latest_names.identity = identity_scores.identity
`;

export class PlayersService {
  getTopPlayers(): PlayerScore[] {
    const rows = getDatabaseService()
      .prepare(
        `${IDENTITY_SCORES_SQL}
         ORDER BY score DESC, player ASC, identity ASC
         LIMIT 10`,
      )
      .all() as PlayerScoreRow[];

    return rows.map((row) => ({
      player: row.player,
      identity: row.identity,
      score: Number(row.score),
    }));
  }

  getAllPlayerScores(): PlayerScore[] {
    const rows = getDatabaseService()
      .prepare(
        `${IDENTITY_SCORES_SQL}
         ORDER BY player ASC, identity ASC`,
      )
      .all() as PlayerScoreRow[];

    return rows.map((row) => ({
      player: row.player,
      identity: row.identity,
      score: Number(row.score),
    }));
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
    const score = this.countIdentityBlocks(derivedIdentity);
    return { identity: identityToken, score, you: true };
  }

  getPlayerScore(identity: string): { identity: string; score: number } {
    return { identity, score: this.countIdentityBlocks(identity) };
  }

  private countIdentityBlocks(identity: string): number {
    const row = getDatabaseService()
      .prepare(
        `SELECT COUNT(*) as score
         FROM blocks
         WHERE identity = :identity`,
      )
      .get({ identity }) as { score: number } | undefined;

    return Number(row?.score ?? 0);
  }
}
