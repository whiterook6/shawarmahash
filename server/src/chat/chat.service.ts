import { getChat } from "../context";
import type { ChatMessage } from "./chat.types";

export class ChatService {
  getPublicChatMessages(): ChatMessage[] {
    return getChat().getPublicChatMessages();
  }

  getTeamChatMessages(team: string): ChatMessage[] {
    return getChat().getTeamChatMessages(team);
  }

  getPlayerChatMessages(player: string): ChatMessage[] {
    return getChat().getPlayerChatMessages(player);
  }
}
