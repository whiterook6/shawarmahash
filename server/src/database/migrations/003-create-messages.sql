CREATE TABLE messages (
  id text not null primary key,
  replyTo text references messages(id) check(replyTo is null or replyTo != id),
  fromIdentity text not null references players(identity),
  fromPlayer text not null check(length(fromPlayer) = 3),
  fromTeam text not null check(length(fromTeam) = 3),
  toTeam text null check(length(toTeam) = 3 or toTeam is null),
  toPlayer text null check(length(toPlayer) = 3 or toPlayer is null),
  message text not null check(length(message) > 0 and length(message) <= 1024),
  createdAt integer not null default (unixepoch())
)
