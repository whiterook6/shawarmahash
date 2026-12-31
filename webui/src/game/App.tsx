import { Check, X } from "lucide-react";
import { useCallback, useContext, useEffect, useState } from "react";
import { Api } from "../api/api";
import type { PlayerWithScoreAPIResponse } from "../api/api.types";
import { BroadcastContext } from "../broadcast/broadcast.context";
import type {
  ActivePlayersMessage,
  ConnectionMessage,
  PlayerJoinedMessage,
  ScoresUpdateMessage,
  TeamCreatedMessage,
} from "../broadcast/broadcast.types";
import { Chat } from "../chat/Chat";
import { IconButton } from "../components/Button";
import { Input } from "../components/Input";
import {
  BottomCenterPanel,
  BottomLeftPanel,
  BottomRightPanel,
  Layout,
  LeftPanel,
  MiddlePanel,
  RightPanel,
} from "../components/Layout";
import { Panel } from "../components/Panel";
import { PlayerScore } from "../components/Player";
import { Row } from "../components/Row";
import { LiveScoreList, ScoreList } from "../components/ScoreRow";
import { Stack } from "../components/Stack";
import { TopThree } from "../components/TopThree";
import { IdentityContext } from "../identity/identity.context";
import { Miner } from "./Miner";

const byScoreDesc = <T extends { score: number }>(items: T[]) =>
  [...items].sort((a, b) => b.score - a.score);

export const App = () => {
  const [leaderboard, setLeaderboard] = useState<
    ScoresUpdateMessage["payload"] | null
  >(null);
  const [startupTopPlayers, setStartupTopPlayers] = useState<
    PlayerWithScoreAPIResponse[]
  >([]);
  const [activePlayers, setActivePlayers] = useState<
    ActivePlayersMessage["payload"] | null
  >(null);
  const [publicIdentity, setPublicIdentity] = useState<string>();
  const [myScore, setMyScore] = useState<number>();

  const broadcastContext = useContext(BroadcastContext);
  const {
    connect: connectBroadcast,
    disconnect: disconnectBroadcast,
    subscribe: subscribeBroadcast,
  } = broadcastContext;
  const identityContext = useContext(IdentityContext);
  const { identity, team, player, setTeam, setPlayer } = identityContext;

  const teamLiveNow = byScoreDesc(
    activePlayers?.filter((onlinePlayer) => onlinePlayer.team === team) ?? [],
  );

  useEffect(() => {
    let cancelled = false;
    void Api.getTopPlayers()
      .then((players) => {
        if (!cancelled) {
          setStartupTopPlayers(players);
        }
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!identity || !team || !player) {
      return;
    }
    connectBroadcast({ team, player, identity });
    const unsubscribe = subscribeBroadcast((message) => {
      switch (message.type) {
        case "playerJoined": {
          const playerJoined = message as PlayerJoinedMessage;
          // Temporary: surface new player announcements in the console
          // so we can wire UI toasts/indicators later.
          console.log("New player joined via SSE:", playerJoined);
          break;
        }
        case "teamCreated": {
          const teamCreated = message as TeamCreatedMessage;
          // Temporary: surface new team announcements in the console
          // so we can wire UI toasts/indicators later.
          console.log("New team created via SSE:", teamCreated);
          break;
        }
        case "connection": {
          const connection = message as ConnectionMessage;
          setPublicIdentity(connection.payload.identity);
          break;
        }
        case "scoresUpdate":
          setLeaderboard(message.payload);
          break;
        case "activePlayers":
          setActivePlayers(message.payload);
          break;
      }
    });
    return () => {
      unsubscribe();
      disconnectBroadcast();
    };
  }, [identity, team, player, connectBroadcast, disconnectBroadcast]);

  useEffect(() => {
    if (!identity) {
      setMyScore(undefined);
      return;
    }

    let cancelled = false;
    void Api.getMyScore()
      .then((result) => {
        if (!cancelled) {
          setMyScore(result.score);
        }
      })
      .catch(() => {
        // A restored local identity may not have a matching cookie yet.
      });

    return () => {
      cancelled = true;
    };
  }, [identity]);

  useEffect(() => {
    if (!publicIdentity) {
      return;
    }

    let cancelled = false;
    void Api.getPlayerScore(publicIdentity)
      .then((result) => {
        if (!cancelled) {
          setMyScore(result.score);
        }
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, [publicIdentity]);

  const topPlayers = (leaderboard?.topPlayers ?? startupTopPlayers).slice(0, 5);
  const allTimePodium = topPlayers.slice(0, 3);
  const allTimeRest = topPlayers.slice(3);
  const activePlayerScores = byScoreDesc(leaderboard?.activePlayerScores ?? []);
  const liveIdentities = (
    activePlayers ??
    leaderboard?.activePlayerScores ??
    []
  ).map((entry) => entry.identity);
  const currentTeamScore =
    leaderboard?.activeTeamScores.find((entry) => entry.team === team)?.score ??
    leaderboard?.topTeams.find((entry) => entry.team === team)?.score;
  const currentPlayerScore =
    (publicIdentity &&
      (leaderboard?.activePlayerScores.find(
        (entry) => entry.identity === publicIdentity,
      )?.score ??
        leaderboard?.topPlayers.find(
          (entry) => entry.identity === publicIdentity,
        )?.score)) ??
    myScore;

  const NAME_REGEX = /^[A-Z]{3}$/;
  const sanitizeName = (value: string) =>
    value
      .replace(/[^A-Za-z]/g, "")
      .toUpperCase()
      .slice(0, 3);

  const [form, setForm] = useState<{
    newTeamName: string;
    newPlayerName: string;
  }>({
    newTeamName: "",
    newPlayerName: "",
  });
  const isPlayerNameValid = NAME_REGEX.test(form.newPlayerName);
  const isTeamNameValid = NAME_REGEX.test(form.newTeamName);

  const onChangeTeamName = (e: { target: { value: string } }) => {
    setForm((f) => ({
      newTeamName: sanitizeName(e.target.value),
      newPlayerName: f.newPlayerName,
    }));
  };
  const onCancelTeamName = useCallback(() => {
    setForm((f) => ({
      newTeamName: "",
      newPlayerName: f.newPlayerName,
    }));
  }, []);
  const onSaveTeamName = useCallback(() => {
    if (isTeamNameValid) {
      setTeam(form.newTeamName);
      setForm((f) => ({ ...f, newTeamName: "" }));
    }
  }, [form.newTeamName, isTeamNameValid, setTeam]);

  const onChangePlayerName = (e: { target: { value: string } }) => {
    setForm((f) => ({
      newTeamName: f.newTeamName,
      newPlayerName: sanitizeName(e.target.value),
    }));
  };
  const onCancelPlayerName = useCallback(() => {
    setForm((f) => ({
      newTeamName: f.newTeamName,
      newPlayerName: "",
    }));
  }, []);
  const onSavePlayerName = useCallback(() => {
    if (isPlayerNameValid) {
      setPlayer(form.newPlayerName);
      setForm((f) => ({ ...f, newPlayerName: "" }));
    }
  }, [form.newPlayerName, isPlayerNameValid, setPlayer]);

  return (
    <Layout>
      <LeftPanel>
        <Stack>
          <Panel>
            <h2>All Time Leaderboard</h2>
            <TopThree
              entries={allTimePodium}
              highlightIdentity={publicIdentity}
              liveIdentities={liveIdentities}
            />
            {allTimeRest.length > 0 ? (
              <ScoreList>
                {allTimeRest.map((entry) => (
                  <PlayerScore
                    key={entry.identity}
                    name={entry.player}
                    score={entry.score}
                    highlight={entry.identity === publicIdentity}
                  />
                ))}
              </ScoreList>
            ) : null}
          </Panel>
          <Panel>
            <h3>Online Now</h3>
            <LiveScoreList>
              {activePlayerScores.map((entry) => (
                <PlayerScore
                  key={`${entry.identity}-${entry.player}`}
                  name={entry.player}
                  score={entry.score}
                  highlight={entry.identity === publicIdentity}
                />
              ))}
            </LiveScoreList>
          </Panel>
        </Stack>
      </LeftPanel>
      <MiddlePanel>
        <h2>Middle Panel</h2>
      </MiddlePanel>
      <RightPanel>
        <Stack>
          <Panel>
            <h2>
              Team{team ? `: ${team}` : ""}
              {currentTeamScore !== undefined ? ` · ${currentTeamScore}` : ""}
            </h2>
            <h3>Online Now</h3>
            <LiveScoreList>
              {teamLiveNow.map((entry) => (
                <PlayerScore
                  key={`${entry.identity}-${entry.player}`}
                  name={entry.player}
                  score={entry.score}
                  highlight={entry.identity === publicIdentity}
                />
              ))}
            </LiveScoreList>
          </Panel>
          <Chat />
        </Stack>
      </RightPanel>
      <BottomLeftPanel>
        <Panel>
          <h2>
            You{player ? `: ${player}` : ""}
            {currentPlayerScore !== undefined ? ` · ${currentPlayerScore}` : ""}
          </h2>
          <Row>
            <Input
              type="text"
              placeholder={player ?? "AAA"}
              value={form.newPlayerName}
              onChange={onChangePlayerName}
              maxLength={3}
              pattern="[A-Z]{3}"
            />
            <IconButton
              onClick={onSavePlayerName}
              disabled={!isPlayerNameValid}
            >
              <Check size={16} />
            </IconButton>
            <IconButton onClick={onCancelPlayerName}>
              <X size={16} />
            </IconButton>
          </Row>
        </Panel>
      </BottomLeftPanel>
      <BottomCenterPanel>
        <Miner />
      </BottomCenterPanel>
      <BottomRightPanel>
        <Panel>
          <h2>Your Team{team ? `: ${team}` : ""}</h2>
          <Row>
            <Input
              type="text"
              placeholder={team ?? "AAA"}
              value={form.newTeamName}
              onChange={onChangeTeamName}
              maxLength={3}
              pattern="[A-Z]{3}"
            />
            <IconButton onClick={onSaveTeamName} disabled={!isTeamNameValid}>
              <Check size={16} />
            </IconButton>
            <IconButton onClick={onCancelTeamName}>
              <X size={16} />
            </IconButton>
          </Row>
        </Panel>
      </BottomRightPanel>
    </Layout>
  );
};
