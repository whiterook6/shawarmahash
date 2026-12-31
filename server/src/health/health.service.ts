import { broadcast } from "../broadcast/instance";
import { getDatabaseService } from "../database";
import { EnvController } from "../env";
import { GameService } from "../game/game.service";
import { HealthResponse } from "./health.types";

export class HealthService {
  async getHealth(startTime: Date): Promise<HealthResponse> {
    const now = new Date();
    const memoryUsage = process.memoryUsage();

    const gameService = new GameService();
    const activeChains = gameService.getActiveChainsCount();
    const totalBlocks = gameService.getTotalBlocksCount();
    const databaseStatus = getDatabaseService().isReady();
    const sseClients = broadcast.getSubscriberCount();

    return {
      gitHash: EnvController.env.GIT_HASH,
      now: now,
      startTime,
      uptime: (now.getTime() - startTime.getTime()) / 1000,
      activeChains,
      totalBlocks,
      memoryUsage: {
        rss: memoryUsage.rss,
        heapTotal: memoryUsage.heapTotal,
        heapUsed: memoryUsage.heapUsed,
        external: memoryUsage.external,
      },
      databaseStatus,
      sseClients,
    };
  }
}
