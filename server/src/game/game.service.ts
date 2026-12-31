import { getDatabaseService } from "../database";

export class GameService {
  getActiveChainsCount(): number {
    const row = getDatabaseService()
      .prepare(`SELECT COUNT(DISTINCT team) as count FROM blocks`)
      .get() as { count: number } | undefined;
    return Number(row?.count ?? 0);
  }

  getTotalBlocksCount(): number {
    const row = getDatabaseService()
      .prepare(`SELECT COUNT(*) as count FROM blocks`)
      .get() as { count: number } | undefined;
    return Number(row?.count ?? 0);
  }
}
