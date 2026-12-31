CREATE UNIQUE INDEX blocks_team_index ON blocks (team, "index");
CREATE INDEX blocks_identity ON blocks (identity);

CREATE INDEX messages_to_team_created_at ON messages (toTeam, createdAt);
CREATE INDEX messages_to_player_created_at ON messages (toPlayer, createdAt);
CREATE INDEX messages_public_created_at ON messages (createdAt)
  WHERE toTeam IS NULL AND toPlayer IS NULL;
