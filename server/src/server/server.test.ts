import expect from "expect";
import { FastifyInstance } from "fastify";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { after, before, describe } from "node:test";
import { Broadcast } from "../broadcast/broadcast";
import { Chat } from "../chat/chat";
import { DatabaseController } from "../database/database.controller";
import { setAppContext } from "../context";
import { EnvController } from "../env";
import { Game } from "../game/game";
import { createServer } from "./server";

describe("Server", () => {
  let game: Game;
  let broadcast: Broadcast;
  let database: DatabaseController;
  let chat: Chat;
  let server: FastifyInstance;
  let directory: string;

  before(async () => {
    // Tests don't call EnvController.verifyEnv(), so seed the minimum env needed
    // for routes that use it (cookies, derived identity, etc).
    directory = await mkdtemp(join(tmpdir(), "shawarmahash-"));
    EnvController.env = {
      GIT_HASH: "test-githash",
      NODE_ENV: "development",
      IDENTITY_SECRET: "test-secret",
      DATABASE_PATH: join(directory, "database.sqlite"),
    };

    broadcast = new Broadcast();
    database = new DatabaseController(EnvController.env.DATABASE_PATH);
    database.createMigrationsTable();
    await database.runMigrations(
      join(process.cwd(), "src", "database", "migrations"),
    );

    game = new Game();
    game.setChains(new Map());
    chat = new Chat();
    chat.setBroadcast(broadcast);
    chat.setDatabase(database);
    setAppContext({
      game,
      chat,
      broadcast,
      database,
      startTime: new Date(),
    });
    server = await createServer();
    await server.ready();
  });

  after(async () => {
    await Promise.all([
      server.close(),
      database.close(),
      rm(directory, { recursive: true }),
    ]);
  });

  test("It can get top players", async (context) => {
    const expected = [
      {
        player: "AAA",
        identity: "b989bcb4a39c769d",
        score: 100,
      },
      {
        player: "BBB",
        identity: "b989bcb4a39c769e",
        score: 50,
      },
      {
        player: "CCC",
        identity: "b989bcb4a39c769f",
        score: 25,
      },
    ];
    context.mock.method(game, "getTopPlayers", () => expected);

    const response = await server.inject({
      method: "GET",
      url: "/api/players/top",
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual(
      expect.arrayContaining([
        {
          player: "AAA",
          identity: "b989bcb4a39c769d",
          score: 100,
        },
        {
          player: "BBB",
          identity: "b989bcb4a39c769e",
          score: 50,
        },
        {
          player: "CCC",
          identity: "b989bcb4a39c769f",
          score: 25,
        },
      ]),
    );
  });

  test("It can get top players when there are none", async (context) => {
    context.mock.method(game, "getTopPlayers", () => []);

    const response = await server.inject({
      method: "GET",
      url: "/api/players/top",
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual([]);
  });

  test("It an get top teams", async (context) => {
    context.mock.method(game, "getTopTeams", () => [
      {
        team: "AAA",
        score: 100,
      },
      {
        team: "BBB",
        score: 50,
      },
    ]);

    const response = await server.inject({
      method: "GET",
      url: "/api/teams/top",
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual([
      {
        team: "AAA",
        score: 100,
      },
      {
        team: "BBB",
        score: 50,
      },
    ]);
  });

  test("It can get top teams when there are none", async (context) => {
    context.mock.method(game, "getTopTeams", () => []);

    const response = await server.inject({
      method: "GET",
      url: "/api/teams/top",
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual([]);
  });

  test("It can get team players as player objects", async (context) => {
    context.mock.method(game, "getTeamPlayers", () => [
      { player: "AAA", identity: "b989bcb4a39c769d" },
      { player: "BBB", identity: "b989bcb4a39c769e" },
    ]);

    const response = await server.inject({
      method: "GET",
      url: "/api/teams/TST/players",
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual([
      { player: "AAA", identity: "b989bcb4a39c769d" },
      { player: "BBB", identity: "b989bcb4a39c769e" },
    ]);
  });

  test("It can get players and their scores", async (context) => {
    context.mock.method(game, "getAllPlayerScores", () => [
      {
        player: "AAA",
        identity: "b989bcb4a39c769d",
        score: 100,
      },
      {
        player: "BBB",
        identity: "b989bcb4a39c769e",
        score: 50,
      },
    ]);

    const response = await server.inject({
      method: "GET",
      url: "/api/players",
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual([
      {
        player: "AAA",
        identity: "b989bcb4a39c769d",
        score: 100,
      },
      {
        player: "BBB",
        identity: "b989bcb4a39c769e",
        score: 50,
      },
    ]);
  });

  describe("Chain head", () => {
    const block = {
      index: 7,
      player: "AAA",
      team: "TST",
      identity: "b989bcb4a39c769d",
      timestamp: 1234,
      nonce: 1,
      hash: "fffff000000000000000000000000001",
      previousHash: "fffff000000000000000000000000000",
    };
    const chainState = {
      recent: [block],
      difficulty: "fffff000000000000000000000000000",
    };

    test("GET /api/teams/:team has index -1 when there is no chain", async () => {
      const response = await server.inject({
        method: "GET",
        url: "/api/teams/TST",
      });
      expect(response.statusCode).toBe(200);
      expect(response.json()).toMatchObject({ team: "TST", index: -1 });
    });

    test("GET /api/teams/:team has the index of the last block", async (context) => {
      context.mock.method(game, "getChainState", () => chainState);

      const response = await server.inject({
        method: "GET",
        url: "/api/teams/TST",
      });
      expect(response.statusCode).toBe(200);
      expect(response.json()).toMatchObject({
        team: "TST",
        index: 7,
        previousHash: block.hash,
      });
    });

    test("POST /api/teams/:team/chain responds with the team", async (context) => {
      context.mock.method(game, "submitBlock", async () => chainState);

      const response = await server.inject({
        method: "POST",
        url: "/api/teams/TST/chain",
        payload: {
          previousHash: block.previousHash,
          player: "AAA",
          identity: block.identity,
          nonce: 1,
          hash: block.hash,
        },
      });
      expect(response.statusCode).toBe(200);
      expect(response.json()).toMatchObject({
        team: "TST",
        recent: [{ index: 7 }],
      });
    });
  });

  test("Rate limits are per forwarded client IP", async () => {
    const remainingFor = async (ip: string) => {
      const response = await server.inject({
        method: "GET",
        url: "/api/teams",
        headers: { "x-forwarded-for": ip },
      });
      return Number(response.headers["x-ratelimit-remaining"]);
    };

    const first = await remainingFor("203.0.113.1");
    expect(await remainingFor("203.0.113.1")).toBe(first - 1);
    expect(await remainingFor("203.0.113.2")).toBe(first);
  });

  describe("POST /api/teams/:team/chain - data field validation", () => {
    test("Accepts valid object for data field", async (context) => {
      context.mock.method(game, "submitBlock", async () => ({
        recent: [],
        difficulty: "ffff0000000000000000000000000000",
      }));

      const response = await server.inject({
        method: "POST",
        url: "/api/teams/TST/chain",
        payload: {
          previousHash: "ffffffffffffffffffffffffffffffff",
          player: "AAA",
          identity: "b989bcb4a39c769d",
          nonce: 1,
          hash: "ffff0000000000000000000000000000",
          data: { hello: "world", count: 42 },
        },
      });

      expect(response.statusCode).toBe(200);
    });

    test("Rejects array for data field", async () => {
      const response = await server.inject({
        method: "POST",
        url: "/api/teams/TST/chain",
        payload: {
          previousHash: "ffffffffffffffffffffffffffffffff",
          player: "AAA",
          identity: "b989bcb4a39c769d",
          nonce: 1,
          hash: "ffff0000000000000000000000000000",
          data: ["array", "not", "object"],
        },
      });

      expect(response.statusCode).toBe(400);
      const body = response.json();
      expect(body).toHaveProperty("validationErrors");
    });

    test("Rejects string for data field", async () => {
      const response = await server.inject({
        method: "POST",
        url: "/api/teams/TST/chain",
        payload: {
          previousHash: "ffffffffffffffffffffffffffffffff",
          player: "AAA",
          identity: "b989bcb4a39c769d",
          nonce: 1,
          hash: "ffff0000000000000000000000000000",
          data: "not an object",
        },
      });

      expect(response.statusCode).toBe(400);
      const body = response.json();
      expect(body).toHaveProperty("validationErrors");
    });

    test("Rejects null for data field", async () => {
      const response = await server.inject({
        method: "POST",
        url: "/api/teams/TST/chain",
        payload: {
          previousHash: "ffffffffffffffffffffffffffffffff",
          player: "AAA",
          identity: "b989bcb4a39c769d",
          nonce: 1,
          hash: "ffff0000000000000000000000000000",
          data: null,
        },
      });

      expect(response.statusCode).toBe(400);
      const body = response.json();
      expect(body).toHaveProperty("validationErrors");
    });

    test("Rejects number for data field", async () => {
      const response = await server.inject({
        method: "POST",
        url: "/api/teams/TST/chain",
        payload: {
          previousHash: "ffffffffffffffffffffffffffffffff",
          player: "AAA",
          identity: "b989bcb4a39c769d",
          nonce: 1,
          hash: "ffff0000000000000000000000000000",
          data: 123,
        },
      });

      expect(response.statusCode).toBe(400);
      const body = response.json();
      expect(body).toHaveProperty("validationErrors");
    });

    test("Accepts empty object for data field", async (context) => {
      context.mock.method(game, "submitBlock", async () => ({
        recent: [],
        difficulty: "ffff0000000000000000000000000000",
      }));

      const response = await server.inject({
        method: "POST",
        url: "/api/teams/TST/chain",
        payload: {
          previousHash: "ffffffffffffffffffffffffffffffff",
          player: "AAA",
          identity: "b989bcb4a39c769d",
          nonce: 1,
          hash: "ffff0000000000000000000000000000",
          data: {},
        },
      });

      expect(response.statusCode).toBe(200);
    });

    test("Accepts request without data field", async (context) => {
      context.mock.method(game, "submitBlock", async () => ({
        recent: [],
        difficulty: "ffff0000000000000000000000000000",
      }));

      const response = await server.inject({
        method: "POST",
        url: "/api/teams/TST/chain",
        payload: {
          previousHash: "ffffffffffffffffffffffffffffffff",
          player: "AAA",
          identity: "b989bcb4a39c769d",
          nonce: 1,
          hash: "ffff0000000000000000000000000000",
        },
      });

      expect(response.statusCode).toBe(200);
    });
  });

  describe("POST /api/teams/:team/chain - player/team name validation", () => {
    const validPayload = {
      previousHash: "ffffffffffffffffffffffffffffffff",
      player: "AAA",
      identity: "b989bcb4a39c769d",
      nonce: 1,
      hash: "ffff0000000000000000000000000000",
    };

    test("Rejects body.player with 2 characters", async () => {
      const response = await server.inject({
        method: "POST",
        url: "/api/teams/TST/chain",
        payload: { ...validPayload, player: "AB" },
      });
      expect(response.statusCode).toBe(400);
      const body = response.json();
      expect(body).toHaveProperty("validationErrors");
    });

    test("Rejects body.player with 4 characters", async () => {
      const response = await server.inject({
        method: "POST",
        url: "/api/teams/TST/chain",
        payload: { ...validPayload, player: "abcd" },
      });
      expect(response.statusCode).toBe(400);
      const body = response.json();
      expect(body).toHaveProperty("validationErrors");
    });

    test("Rejects body.player with numbers", async () => {
      const response = await server.inject({
        method: "POST",
        url: "/api/teams/TST/chain",
        payload: { ...validPayload, player: "a1b" },
      });
      expect(response.statusCode).toBe(400);
      const body = response.json();
      expect(body).toHaveProperty("validationErrors");
    });

    test("Rejects body.player that is all digits", async () => {
      const response = await server.inject({
        method: "POST",
        url: "/api/teams/TST/chain",
        payload: { ...validPayload, player: "123" },
      });
      expect(response.statusCode).toBe(400);
      const body = response.json();
      expect(body).toHaveProperty("validationErrors");
    });

    test("Rejects body.player with lowercase letters", async () => {
      const response = await server.inject({
        method: "POST",
        url: "/api/teams/TST/chain",
        payload: { ...validPayload, player: "abc" },
      });
      expect(response.statusCode).toBe(400);
      const body = response.json();
      expect(body).toHaveProperty("validationErrors");
    });

    test("Rejects params.team with 2 characters", async () => {
      const response = await server.inject({
        method: "POST",
        url: "/api/teams/ab/chain",
        payload: validPayload,
      });
      expect(response.statusCode).toBe(400);
      const body = response.json();
      expect(body).toHaveProperty("validationErrors");
    });

    test("Rejects params.team with digits", async () => {
      const response = await server.inject({
        method: "POST",
        url: "/api/teams/123/chain",
        payload: validPayload,
      });
      expect(response.statusCode).toBe(400);
      const body = response.json();
      expect(body).toHaveProperty("validationErrors");
    });
  });
});
