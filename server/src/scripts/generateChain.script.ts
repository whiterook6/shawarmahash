import yargs from "yargs";
import { hideBin } from "yargs/helpers";
import { writeFile, mkdir } from "fs/promises";
import { join } from "path";
import dotenv from "dotenv";
import { BlockController } from "../block/block.controller";
import { Chain, ChainController } from "../chain/chain.controller";
import { Miner } from "../miner/miner";
import { IdentityService } from "../identity/identity.service";

const run = async () => {
  dotenv.config();
  if (!process.env.IDENTITY_SECRET) {
    throw new Error("IDENTITY_SECRET is not set");
  }

  // Parse command line arguments
  const argv = await yargs(hideBin(process.argv))
    .scriptName("generateChain")
    .usage("$0 [options]")
    .option("team", {
      alias: "t",
      type: "string",
      demandOption: true,
      describe: "Team name",
    })
    .option("numBlocks", {
      alias: "n",
      type: "number",
      demandOption: true,
      describe: "Number of blocks to generate",
    })
    .option("player", {
      alias: "p",
      type: "string",
      demandOption: true,
      describe: "Player name",
    })
    .option("identity", {
      alias: "i",
      type: "string",
      demandOption: false,
      describe: "Raw identity token (will be derived before storing on blocks)",
    })
    .check((argv) => {
      if (argv.numBlocks < 1 || !Number.isInteger(argv.numBlocks)) {
        throw new Error("numBlocks must be a positive integer");
      }
      return true;
    })
    .help()
    .parse();

  const player = argv.player;
  const team = argv.team;
  const numBlocks = argv.numBlocks;
  const identityService = new IdentityService();
  const identityToken =
    argv.identity ?? identityService.generateIdentityToken();
  const derivedIdentity = identityService.generateDerivedIdentityToken({
    identityToken,
    secret: process.env.IDENTITY_SECRET,
  });

  console.log(
    `Generating chain for player "${player}" in team "${team}" with ${numBlocks} blocks...`,
  );

  // Create genesis block
  const genesisBlock = BlockController.createGenesisBlock({
    player,
    team,
    identity: derivedIdentity,
  });
  const chain: Chain = [genesisBlock];

  console.log(`Created genesis block (hash: ${genesisBlock.hash})`);

  // Mine remaining blocks
  for (let i = 1; i < numBlocks; i++) {
    const newBlock = Miner.mineBlock(chain, {
      player,
      team,
      identity: derivedIdentity,
    });
    chain.push(newBlock);
    console.log(`Mined block ${i + 1}/${numBlocks} (hash: ${newBlock.hash})`);
  }

  // verify the chain
  const verificationError = ChainController.verifyChain(chain);
  if (verificationError) {
    throw new Error(`Chain verification failed: ${verificationError}`);
  }

  // Write chain to file
  const dataDir = join(process.cwd(), "data");
  const filePath = join(dataDir, team);

  // Ensure data directory exists
  try {
    await mkdir(dataDir, { recursive: true });
  } catch (error) {
    throw new Error(
      `Failed to create data directory: ${dataDir}: ${error instanceof Error ? error.message : String(error)}`,
    );
  }

  // Write each block as a JSON string on a new line
  const chainContent =
    chain.map((block) => JSON.stringify(block)).join("\n") + "\n";

  try {
    await writeFile(filePath, chainContent, "utf-8");
    console.log(`Successfully wrote chain to ${filePath}`);
  } catch (error) {
    throw new Error(
      `Failed to write chain file: ${filePath}: ${error instanceof Error ? error.message : String(error)}`,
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
