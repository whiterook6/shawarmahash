import styled from "@emotion/styled";

export const ScoreList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
`;

export const LiveScoreList = styled(ScoreList)`
  max-height: 12rem;
  overflow-y: auto;
`;

export const ScoreRow = styled.div<{ $highlight?: boolean }>`
  display: flex;
  align-items: center;
  gap: 0.5rem;
  width: 100%;
  box-sizing: border-box;
  padding: 0.35rem 0.5rem;
  border-radius: 0.75rem;
  background: ${({ $highlight }) =>
    $highlight ? "rgba(81, 164, 156, 0.28)" : "transparent"};
`;

export const ScoreValue = styled.span`
  margin-left: auto;
  font-variant-numeric: tabular-nums;
  font-weight: 700;
`;
