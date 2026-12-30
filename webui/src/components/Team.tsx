import styled from "@emotion/styled";
import { Users } from "lucide-react";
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

export const Team = ({ name }: { name: string }) => (
  <Chip>
    <Users size={16} />
    <Name>{name}</Name>
  </Chip>
);

export const TeamScore = ({
  name,
  score,
  highlight,
}: {
  name: string;
  score: number;
  highlight?: boolean;
}) => (
  <ScoreRow $highlight={highlight}>
    <Team name={name} />
    <ScoreValue>{score}</ScoreValue>
  </ScoreRow>
);
