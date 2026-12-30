import { getGame } from "../context";

export class GameService {
  getActiveChainsCount(): number {
    return getGame().getActiveChainsCount();
  }

  getTotalBlocksCount(): number {
    return getGame().getTotalBlocksCount();
  }
}
