import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { Api } from "../api/api";
import type { ChainStateAPIResponse } from "../api/api.types";
import { BroadcastContext } from "../broadcast/broadcast.context";
import type { BroadcastMessage } from "../broadcast/broadcast.types";
import { IdentityContext } from "../identity/identity.context";
import { MiningContext } from "../mining/mining.context";
import type { TeamMiningTarget } from "../mining/mining.types";
import styled from "@emotion/styled";
import {
  estimateProbability,
  estimateRealProgress,
} from "../mining/mining.helpers";
import { Pause, Play } from "lucide-react";

const Div = styled.div`
  background-color: #faede0;
  height: 64px;
  border-radius: 32px;
  padding-left: 16px;
  padding-right: 24px;
  box-sizing: border-box;

  display: inline-flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  gap: 16px;

  box-shadow: 0px 15px 18px 11px rgba(250, 237, 224, 0.2);
`;

const Button = styled.button`
  width: 32px;
  height: 32px;
  background-color: #51a49c;
  box-shadow:
    0px 4px 8px -2px rgba(80, 163, 155, 0.48),
    0px 4px 8px 3px rgba(80, 163, 155, 0.21),
    inset 0px 4px 10px 3px rgba(250, 240, 228, 0.21);
  border-radius: 16px;
  position: relative;

  display: flex;
  align-items: center;
  justify-content: center;
  color: white;

  border: none;
  cursor: pointer;
  transition:
    background 0.2s ease,
    box-shadow 0.2s ease;

  &:disabled {
    cursor: not-allowed;
    opacity: 0.5;
  }

  &.mining {
    background: #f29f6d;
    box-shadow:
      0px 4px 8px -2px rgba(242, 159, 109, 0.48),
      0px 4px 8px 3px rgba(242, 159, 109, 0.21),
      inset 0px 4px 10px 3px rgba(250, 240, 228, 0.21);

    &::after {
      @keyframes spin {
        to {
          transform: rotate(360deg);
        }
      }
      content: "";
      position: absolute;
      inset: -4px; /* ring thickness */
      border-radius: 50%;
      padding: 4px;
      background: conic-gradient(
        transparent 0deg,
        rgba(255, 255, 255, 0.9) 60deg,
        transparent 120deg
      );
      mask: radial-gradient(
        farthest-side,
        transparent calc(100% - 4px),
        white 0
      );
      animation: spin 1s linear infinite;
    }
  }
`;

const Progress = styled.div`
  width: 300px;
  height: 16px;
  border-radius: 8px;
  background-color: white;
  display: flex;
  flex-direction: flex-row;
  align-items: center;
  justify-content: flex-start;
  padding: 0 4px;
`;

const ProgressBar = styled.div`
  height: 8px;
  border-radius: 4px;
  background-color: #f29f6d;
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: flex-start;
  transition: width 0.1s ease;
`;

export const Miner = () => {
  const { player, team, identity } = useContext(IdentityContext);
  const mining = useContext(MiningContext);
  const { startMining, stopMining, subscribe: subscribeMining } = mining;
  const { subscribe: subscribeBroadcast } = useContext(BroadcastContext);

  const [target, setTarget] = useState<TeamMiningTarget | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Refs, so async replies and broadcasts always see the latest values
  const autoMineRef = useRef(true);
  const headRef = useRef<TeamMiningTarget | null>(null);
  const meRef = useRef({ player, team });
  meRef.current = { player, team };

  /**
   * The only place the chain head changes. Submit responses, broadcasts, and
   * fetches can arrive in any order, so older heads are ignored.
   * @param restart start mining the latest head even if `next` isn't newer
   */
  const adoptTarget = useCallback(
    (next: TeamMiningTarget, restart = false) => {
      const { player, team } = meRef.current;
      if (!player || next.team !== team) {
        return; // Reply for a team we've since left
      }

      const head = headRef.current;
      const isNewer =
        !head || head.team !== next.team || next.index > head.index;
      const current = isNewer ? next : head;
      if (isNewer) {
        headRef.current = next;
        setTarget(next);
      }

      if ((isNewer || restart) && autoMineRef.current) {
        startMining({ ...current, player });
      }
    },
    [startMining],
  );

  const adoptChain = useCallback(
    (state: ChainStateAPIResponse) => {
      const lastBlock = state.recent[state.recent.length - 1];
      if (!lastBlock) {
        return;
      }

      adoptTarget({
        team: state.team,
        index: lastBlock.index,
        previousHash: lastBlock.hash,
        previousTimestamp: lastBlock.timestamp,
        difficulty: state.difficulty,
      });
    },
    [adoptTarget],
  );

  const resync = useCallback(
    async (restart = false) => {
      const { team } = meRef.current;
      if (!team) {
        return;
      }

      try {
        adoptTarget(await Api.getTeam(team), restart);
      } catch {
        // Keep mining the last known head; a rejected submit will resync again
        if (restart && headRef.current) {
          adoptTarget(headRef.current, true);
        }
      }
    },
    [adoptTarget],
  );

  const submitBlock = async (blockData: {
    hash: string;
    team: string;
    previousHash: string;
    player: string;
    nonce: number;
  }) => {
    if (!identity) {
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await Api.submitBlock(blockData.team, {
        previousHash: blockData.previousHash,
        player: blockData.player,
        identity: identity,
        nonce: blockData.nonce,
        hash: blockData.hash,
        data: mining.nextBlockData ?? undefined,
      });
      mining.clearNextBlockData();
      adoptChain(response);
    } catch {
      await resync(true);
    } finally {
      setIsSubmitting(false);
    }
  };

  const canMine = Boolean(identity && player && team);

  const start = () => {
    if (!canMine) {
      return;
    }
    autoMineRef.current = true;
    void resync(true);
  };

  const stop = () => {
    autoMineRef.current = false;
    stopMining();
  };

  // Automatically submit blocks when mined
  const submitBlockRef = useRef(submitBlock);
  submitBlockRef.current = submitBlock;

  useEffect(() => {
    return subscribeMining((blockData) => {
      void submitBlockRef.current(blockData);
    });
  }, [subscribeMining]);

  // App owns the broadcast connection; here we only listen for new heads
  useEffect(() => {
    return subscribeBroadcast((message: BroadcastMessage) => {
      switch (message.type) {
        case "blockSubmitted":
          adoptChain(message.payload);
          break;
        case "connection":
          // Sent on every (re)connect: catch up on blocks we missed
          void resync();
          break;
      }
    });
  }, [subscribeBroadcast, adoptChain, resync]);

  // When identity, player, or team changes, grab the current target and start mining
  useEffect(() => {
    if (!identity || !player || !team) {
      autoMineRef.current = false;
      stopMining();
      return;
    }
    autoMineRef.current = true;
    void resync(true);
  }, [identity, player, team, resync, stopMining]);

  let progressWidth = 0;
  if (isSubmitting) {
    progressWidth = 100;
  } else if (
    mining.isMining &&
    mining.progress?.totalHashes &&
    target?.difficulty
  ) {
    progressWidth =
      estimateRealProgress(
        mining.progress.totalHashes,
        estimateProbability(target.difficulty),
      ) * 95;
  }

  return (
    <Div>
      <Button
        onClick={mining.isMining ? stop : start}
        className={mining.isMining ? "mining" : ""}
        disabled={!canMine}
      >
        {mining.isMining ? <Pause /> : <Play />}
      </Button>
      <Progress>
        <ProgressBar
          style={{ width: `${progressWidth.toFixed(1)}%` }}
          className={mining.isMining ? "mining" : ""}
        />
      </Progress>
    </Div>
  );
};
