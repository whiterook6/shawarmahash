import { Broadcast } from "../broadcast/broadcast";
import { Chat } from "../chat/chat";
import { DatabaseController } from "../database/database.controller";
import { Game } from "../game/game";

export type AppContext = {
  game: Game;
  chat: Chat;
  broadcast: Broadcast;
  database: DatabaseController;
  startTime: Date;
};

let context: AppContext | undefined;

export function setAppContext(next: AppContext): void {
  context = next;
}

function requireContext(): AppContext {
  if (!context) {
    throw new Error("App context has not been initialized");
  }
  return context;
}

export function getGame(): Game {
  return requireContext().game;
}

export function getChat(): Chat {
  return requireContext().chat;
}

export function getBroadcast(): Broadcast {
  return requireContext().broadcast;
}

export function getDatabase(): DatabaseController {
  return requireContext().database;
}

export function getStartTime(): Date {
  return requireContext().startTime;
}
