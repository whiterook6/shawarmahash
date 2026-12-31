import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { IdentityContext } from "./identity.context";
import { identityStorage } from "./identityStorage";
import { Api } from "../api/api";
import { useApi } from "../api/useApi.hook";
import type { IdentityAPIResponse } from "../api/api.types";

const NAME_REGEX = /^[A-Z]{3}$/;

const createIdentity = async (): Promise<IdentityAPIResponse> => {
  const { identityToken } = await Api.postIdentity();
  identityStorage.patch({ identity: identityToken });
  return { identityToken };
};

const createIdentityOrReset = (startedRef: {
  current: boolean;
}): Promise<IdentityAPIResponse> =>
  createIdentity().catch((error) => {
    startedRef.current = false;
    throw error;
  });

const resolveStoredIdentity = (): Promise<IdentityAPIResponse> | undefined => {
  const stored = identityStorage.get();
  if (stored.identity && stored.player && stored.team) {
    return Promise.resolve({ identityToken: stored.identity });
  }
  return undefined;
};

export const IdentityProvider = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const [identityPromise, setIdentityPromise] = useState<
    Promise<IdentityAPIResponse> | undefined
  >(resolveStoredIdentity);
  const [state, setState] = useState<{ team?: string; player?: string }>(() => {
    const stored = identityStorage.get();
    return {
      team: stored.team,
      player: stored.player,
    };
  });
  const identityRequestStartedRef = useRef(Boolean(identityPromise));

  const setTeam = useCallback((team: string) => {
    if (!NAME_REGEX.test(team)) return;
    identityStorage.patch({ team });
    setState((old) => ({
      ...old,
      team,
    }));
  }, []);
  const setPlayer = useCallback((player: string) => {
    if (!NAME_REGEX.test(player)) return;
    identityStorage.patch({ player });
    setState((old) => ({
      ...old,
      player,
    }));
  }, []);

  useEffect(() => {
    if (!state.player || !state.team || identityRequestStartedRef.current) {
      return;
    }

    identityRequestStartedRef.current = true;
    const storedIdentity = identityStorage.get().identity;
    if (storedIdentity) {
      setIdentityPromise(Promise.resolve({ identityToken: storedIdentity }));
      return;
    }

    setIdentityPromise(createIdentityOrReset(identityRequestStartedRef));
  }, [state.player, state.team]);

  const {
    result: identity,
    isWaiting: isGeneratingIdentity,
    error: errorGeneratingIdentity,
  } = useApi(identityPromise);

  const generateNewIdentity = useCallback(async () => {
    if (isGeneratingIdentity || !state.player || !state.team) {
      return;
    }

    identityRequestStartedRef.current = true;
    setIdentityPromise(createIdentityOrReset(identityRequestStartedRef));
  }, [isGeneratingIdentity, state.player, state.team]);

  const value = useMemo(
    () => ({
      identity: identity?.identityToken,
      isGeneratingIdentity,
      errorGeneratingIdentity,
      generateNewIdentity,
      setTeam,
      setPlayer,
      team: state.team,
      player: state.player,
    }),
    [
      identity,
      isGeneratingIdentity,
      errorGeneratingIdentity,
      generateNewIdentity,
      setTeam,
      setPlayer,
      state.team,
      state.player,
    ],
  );

  return (
    <IdentityContext.Provider value={value}>
      {children}
    </IdentityContext.Provider>
  );
};
