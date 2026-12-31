import dotenv from "dotenv";
import { join } from "path";
import yargs from "yargs";
import { hideBin } from "yargs/helpers";
import { Chain, ChainController } from "../chain/chain.controller";
import { closeDatabase, initializeDatabase } from "../database";
import { Difficulty } from "../difficulty/difficulty";
import { EnvController } from "../env";
import { TeamsService } from "../teams/teams.service";

const run = async () => {
  dotenv.config();
  EnvController.verifyEnv();

  const argv = await yargs(hideBin(process.argv))
    .scriptName("chainStats")
    .usage("$0 [options]")
    .option("team", {
      alias: "t",
      type: "string",
      demandOption: true,
      describe: "Team name",
    })
    .help()
    .parse();

  const team = argv.team;
  const databasePath = EnvController.env.DATABASE_PATH;
  const migrationsPath = join(process.cwd(), "src", "database", "migrations");
  const database = initializeDatabase(databasePath);
  database.createMigrationsTable();
  await database.runMigrations(migrationsPath);

  const teamsService = new TeamsService();
  let chain: Chain;
  try {
    chain = teamsService.loadChain(team);
    ChainController.verifyChain(chain);
  } catch (error) {
    console.error(
      `Error loading chain file: ${error instanceof Error ? error.message : String(error)}`,
    );
    closeDatabase();
    process.exit(1);
  }
  closeDatabase();

  const verificationError = ChainController.verifyChain(chain);
  if (verificationError) {
    console.error(`Error: Chain verification failed: ${verificationError}`);
    process.exit(1);
  }

  const chainLength = chain.length;
  const currentDifficultyTarget =
    Difficulty.getDifficultyTargetFromChain(chain);
  const currentDifficulty = Difficulty.getDifficultyFromHash(
    currentDifficultyTarget,
  );
  const averageDifficulty = Difficulty.getAverageDifficulty(chain);

  let totalMiningTimeSeconds = 0;
  if (chain.length > 1) {
    totalMiningTimeSeconds =
      chain[chain.length - 1].timestamp - chain[0].timestamp;
  }

  const averageMiningIntervalSeconds =
    ChainController.getAverageMiningInterval(chain);

  console.log(`Chain Statistics for "${team}":`);
  console.log(`  Chain Length: ${chainLength} blocks`);
  console.log(`  Current Difficulty: ${currentDifficulty.toFixed(2)}`);
  console.log(`  Current Difficulty Target: ${currentDifficultyTarget}`);
  console.log(`  Average Difficulty: ${averageDifficulty.toFixed(2)}`);
  console.log(
    `  Total Mining Time: ${totalMiningTimeSeconds.toFixed(2)} seconds (${(totalMiningTimeSeconds / 60).toFixed(2)} minutes)`,
  );
  console.log(
    `  Average Mining Interval: ${averageMiningIntervalSeconds.toFixed(2)} seconds per block`,
  );

  if (chain.length > 0) {
    const genesisBlock = chain[0];
    const lastBlock = chain[chain.length - 1];
    console.log(`  Genesis Block Hash: ${genesisBlock.hash}`);
    console.log(`  Last Block Hash: ${lastBlock.hash}`);
    console.log(
      `  Genesis Timestamp: ${new Date(genesisBlock.timestamp * 1000).toISOString()}`,
    );
    console.log(
      `  Last Block Timestamp: ${new Date(lastBlock.timestamp * 1000).toISOString()}`,
    );
  }
};

run()
  .then(() => {
    process.exit(0);
  })
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
