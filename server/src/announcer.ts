import { broadcast } from "./broadcast/instance";
import {
  ActivePlayersMessage,
  ScoresUpdateMessage,
} from "./broadcast/broadcast.types";
import { Identity } from "./identity/identity";
import { PlayersService } from "./players/players.service";
import { IdentityScore, TeamScore } from "./score/score";
import { TeamsService } from "./teams/teams.service";

export class Announcer {
  private interval: NodeJS.Timeout | undefined = undefined;

  start(): void {
    this.interval = setInterval(this.onInterval.bind(this), 1000);
  }

  stop(): void {
    clearInterval(this.interval);
  }

  onInterval(): void {
    if (broadcast.getSubscriberCount() === 0) {
      return;
    }

    const teamsService = new TeamsService();
    const playersService = new PlayersService();
    const activeTeamNames = teamsService.getTeamNames();
    const activeTeamScores: TeamScore[] = broadcast
      .getActiveTeams()
      .map((team: string) => {
        if (activeTeamNames.includes(team)) {
          const teamScore = teamsService.getTeamScore(team);
          return {
            team,
            score: teamScore.score,
          };
        } else {
          return {
            team,
            score: 0,
          };
        }
      });
    const activePlayerScoresWithTeam: IdentityScore[] = broadcast
      .getActivePlayers()
      .map((player: Identity) => {
        const playerScore = playersService.getPlayerScore(player.identity);
        return {
          player: player.player,
          identity: player.identity,
          team: player.team,
          score: playerScore.score,
        };
      });
    const topPlayers = playersService.getTopPlayers();
    const topTeams = teamsService.getTopTeams();

    const scoresMessage: ScoresUpdateMessage = {
      type: "scoresUpdate",
      payload: {
        activeTeamScores,
        activePlayerScores: activePlayerScoresWithTeam.map((p) => ({
          player: p.player,
          identity: p.identity,
          score: p.score,
        })),
        topPlayers,
        topTeams,
      },
    };
    broadcast.cast(scoresMessage);

    const activePlayersMessage: ActivePlayersMessage = {
      type: "activePlayers",
      payload: activePlayerScoresWithTeam,
    };
    broadcast.cast(activePlayersMessage);
  }
}
