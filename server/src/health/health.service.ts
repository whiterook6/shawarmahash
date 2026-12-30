import { getBroadcast, getDatabase, getStartTime } from "../context";
import { EnvController } from "../env";
import { GameService } from "../game/game.service";
import { HealthResponse } from "./health.types";

export class HealthService {
  async getHealth(): Promise<HealthResponse> {
    const now = new Date();
    const memoryUsage = process.memoryUsage();
    const startTime = getStartTime();

    const gameService = new GameService();
    const activeChains = gameService.getActiveChainsCount();
    const totalBlocks = gameService.getTotalBlocksCount();
    const databaseStatus = getDatabase().isReady();
    const sseClients = getBroadcast().getSubscriberCount();

    return {
      gitHash: EnvController.env.GIT_HASH,
      startTime,
      now: now,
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
