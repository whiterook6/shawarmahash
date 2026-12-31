const PLAYER_STORAGE_KEY = "shawarmahash_player";

const NAME_PATTERN = /^[A-Z]{3}$/;
const IDENTITY_PATTERN = /^[0-9a-f]{16}$/;

export type StoredPlayer = {
  identity?: string;
  player?: string;
  team?: string;
};

const canUseStorage = (): boolean => typeof window !== "undefined";

const readRaw = (key: string): string | null => {
  try {
    if (!canUseStorage()) {
      return null;
    }
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

const writeRaw = (key: string, value: string): void => {
  try {
    if (!canUseStorage()) {
      return;
    }
    localStorage.setItem(key, value);
  } catch {
    // Ignore storage errors (e.g., quota exceeded, private browsing)
  }
};

const isName = (value: unknown): value is string =>
  typeof value === "string" && NAME_PATTERN.test(value);

const isIdentity = (value: unknown): value is string =>
  typeof value === "string" && IDENTITY_PATTERN.test(value);

const parseStoredPlayer = (raw: string | null): StoredPlayer => {
  if (!raw) {
    return {};
  }

  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") {
      return {};
    }

    const record = parsed as Record<string, unknown>;
    const stored: StoredPlayer = {};
    if (isIdentity(record.identity)) {
      stored.identity = record.identity;
    }
    if (isName(record.player)) {
      stored.player = record.player;
    }
    if (isName(record.team)) {
      stored.team = record.team;
    }
    return stored;
  } catch {
    return {};
  }
};

const sanitize = (player: StoredPlayer): StoredPlayer => {
  const next: StoredPlayer = {};
  if (isIdentity(player.identity)) {
    next.identity = player.identity;
  }
  if (isName(player.player)) {
    next.player = player.player;
  }
  if (isName(player.team)) {
    next.team = player.team;
  }
  return next;
};

export const identityStorage = {
  get: (): StoredPlayer => parseStoredPlayer(readRaw(PLAYER_STORAGE_KEY)),

  set: (player: StoredPlayer): void => {
    writeRaw(PLAYER_STORAGE_KEY, JSON.stringify(sanitize(player)));
  },

  patch: (partial: StoredPlayer): StoredPlayer => {
    const next = sanitize({
      ...identityStorage.get(),
      ...partial,
    });
    identityStorage.set(next);
    return next;
  },
};
