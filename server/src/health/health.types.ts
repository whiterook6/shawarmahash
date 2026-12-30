export type HealthResponse = {
  gitHash: string;
  startTime: Date;
  now: Date;
  uptime: number;
  activeChains: number;
  totalBlocks: number;
  memoryUsage: {
    rss: number;
    heapTotal: number;
    heapUsed: number;
    external: number;
  };
  databaseStatus: boolean;
  sseClients: number;
};
