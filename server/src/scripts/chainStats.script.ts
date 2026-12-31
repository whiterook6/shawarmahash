import dotenv from "dotenv";
import yargs from "yargs";
import { hideBin } from "yargs/helpers";
import { join } from "path";
import { Chain } from "../chain/chain";
import { Difficulty } from "../difficulty/difficulty";
import { DatabaseService } from "../database/database.service";
import { EnvController } from "../env";

function loadTeamChain(database: DatabaseService, team: string): Chain {
  return database
    .prepare(
      `SELECT *
      FROM blocks
      WHERE team = :team
      ORDER BY "index" ASC`,
    )
    .all({ team })
    .map((row) => ({
      hash: row.hash,
      previousHash: row.previousHash,
      index: row.index,
      player: row.player,
      team: row.team,
      identity: row.identity,
      timestamp: row.timestamp,
      nonce: row.nonce,
      data: typeof row.data === "string" ? JSON.parse(row.data) : undefined,
    })) as Chain;
}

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
  const database = new DatabaseService(databasePath);
  database.createMigrationsTable();
  await database.runMigrations(migrationsPath);

  let chain: Chain;
  try {
    chain = loadTeamChain(database, team);
    const verificationError = Chain.verifyChain(chain);
    if (verificationError) {
      throw new Error(
        `Chain verification failed for ${team}: ${verificationError}`,
      );
    }
  } catch (error) {
    console.error(
      `Error loading chain file: ${error instanceof Error ? error.message : String(error)}`,
    );
    database.close();
    process.exit(1);
  }
  database.close();

  const verificationError = Chain.verifyChain(chain);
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

  const averageMiningIntervalSeconds = Chain.getAverageMiningInterval(chain);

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
