import styled from "@emotion/styled";
import { User } from "lucide-react";
import { ScoreRow, ScoreValue } from "./ScoreRow";

const Chip = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  min-width: 0;
`;

const Name = styled.span`
  letter-spacing: 0.04em;
  font-weight: 700;
`;

export const Player = ({
  name,
  iconSize = 16,
}: {
  name: string;
  iconSize?: number;
}) => (
  <Chip>
    <User size={iconSize} />
    <Name>{name}</Name>
  </Chip>
);

export const PlayerScore = ({
  name,
  score,
  highlight,
}: {
  name: string;
  score: number;
  highlight?: boolean;
}) => (
  <ScoreRow $highlight={highlight}>
    <Player name={name} />
    <ScoreValue>{score}</ScoreValue>
  </ScoreRow>
);
