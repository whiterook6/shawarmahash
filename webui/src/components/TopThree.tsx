import styled from "@emotion/styled";
import { Crown, Medal } from "lucide-react";
import { Player } from "./Player";

export type TopThreeEntry = {
  player: string;
  identity: string;
  score: number;
};

const PLACE_COLORS = {
  1: {
    fill: "#e4c15a",
    wash: "#f6e7b8",
    glow: "rgba(228, 193, 90, 0.7)",
    label: "Gold",
  },
  2: {
    fill: "#c5c0ba",
    wash: "#ece7e2",
    glow: "rgba(197, 192, 186, 0.8)",
    label: "Silver",
  },
  3: {
    fill: "#c4845a",
    wash: "#f0d3c0",
    glow: "rgba(196, 132, 90, 0.7)",
    label: "Bronze",
  },
} as const;

const Podium = styled.div<{ $solo?: boolean }>`
  display: grid;
  grid-template-columns: ${({ $solo }) =>
    $solo ? "minmax(0, 1fr)" : "repeat(3, minmax(0, 1fr))"};
  align-items: end;
  gap: 0.4rem;
  margin-bottom: 0.75rem;
  ${({ $solo }) =>
    $solo
      ? `
    max-width: 7.5rem;
    margin-left: auto;
    margin-right: auto;
  `
      : ""}
`;

const Place = styled.div<{
  $rank: 1 | 2 | 3;
  $highlight?: boolean;
  $empty?: boolean;
  $live?: boolean;
}>`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-start;
  gap: 0.35rem;
  min-height: ${({ $rank }) =>
    $rank === 1 ? "9.25rem" : $rank === 2 ? "8rem" : "6.85rem"};
  padding: 0.45rem 0.25rem 0.5rem;
  border-radius: 0.85rem;
  background: ${({ $rank, $empty }) =>
    $empty ? "transparent" : PLACE_COLORS[$rank].wash};
  visibility: ${({ $empty }) => ($empty ? "hidden" : "visible")};
  position: relative;
`;

const RankIcon = styled.div<{ $rank: 1 | 2 | 3 }>`
  display: flex;
  align-items: center;
  justify-content: center;
  color: ${({ $rank }) => PLACE_COLORS[$rank].fill};
  filter: drop-shadow(0 1px 0 rgba(88, 59, 37, 0.18));
`;

const RankNumber = styled.div`
  font-weight: 800;
  font-size: 1.2rem;
  line-height: 1;
  color: #583b25;
`;

const PlaceBody = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.2rem;
  margin-top: auto;
  font-size: 1.15rem;
`;

const Score = styled.div`
  font-variant-numeric: tabular-nums;
  font-weight: 700;
  font-size: 1.15rem;
`;

const Slot = ({
  rank,
  entry,
  highlight,
  live,
}: {
  rank: 1 | 2 | 3;
  entry?: TopThreeEntry;
  highlight?: boolean;
  live?: boolean;
}) => {
  const Icon = rank === 1 ? Crown : Medal;
  const iconSize = rank === 1 ? 34 : 30;

  return (
    <Place
      $rank={rank}
      $highlight={highlight}
      $empty={!entry}
      $live={live}
      aria-hidden={!entry}
      aria-label={
        entry
          ? `${rank}${rank === 1 ? "st" : rank === 2 ? "nd" : "rd"} place, ${entry.player}, score ${entry.score}${live ? ", online now" : ""}`
          : undefined
      }
      role={entry ? "group" : undefined}
      title={
        entry
          ? `${PLACE_COLORS[rank].label}${live ? ", online now" : ""}`
          : undefined
      }
    >
      {entry ? (
        <>
          <RankIcon $rank={rank}>
            <Icon size={iconSize} strokeWidth={2.25} />
          </RankIcon>
          <RankNumber aria-hidden="true">{rank}</RankNumber>
          <PlaceBody>
            <Player name={entry.player} iconSize={18} />
            <Score>{entry.score}</Score>
          </PlaceBody>
        </>
      ) : null}
    </Place>
  );
};

export const TopThree = ({
  entries,
  highlightIdentity,
  liveIdentities,
}: {
  entries: TopThreeEntry[];
  highlightIdentity?: string;
  liveIdentities?: Iterable<string>;
}) => {
  const podium = entries.slice(0, 3);
  const live = new Set(liveIdentities ?? []);
  if (podium.length === 0) {
    return null;
  }

  if (podium.length === 1) {
    const first = podium[0];
    return (
      <Podium $solo>
        <Slot
          rank={1}
          entry={first}
          highlight={first.identity === highlightIdentity}
          live={live.has(first.identity)}
        />
      </Podium>
    );
  }

  return (
    <Podium>
      <Slot
        rank={2}
        entry={podium[1]}
        highlight={podium[1]?.identity === highlightIdentity}
        live={Boolean(podium[1] && live.has(podium[1].identity))}
      />
      <Slot
        rank={1}
        entry={podium[0]}
        highlight={podium[0]?.identity === highlightIdentity}
        live={Boolean(podium[0] && live.has(podium[0].identity))}
      />
      <Slot
        rank={3}
        entry={podium[2]}
        highlight={podium[2]?.identity === highlightIdentity}
        live={Boolean(podium[2] && live.has(podium[2].identity))}
      />
    </Podium>
  );
};
