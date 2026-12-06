import React, { useEffect, useRef, useMemo } from "react";
import {
  ApolloProvider,
  ApolloClient,
  InMemoryCache,
  createHttpLink,
} from "@apollo/client";
import { setContext } from "@apollo/client/link/context";
import { useAuth } from "@clerk/clerk-react";
import { createClient } from "graphql-ws";
import { GraphQLWsLink } from "@apollo/client/link/subscriptions";
import { split } from "@apollo/client";
import { getMainDefinition } from "@apollo/client/utilities";

const httpLink = createHttpLink({
  uri: `${import.meta.env.VITE_API_URL}/graphql`,
});

const ApolloProviderWithAuth = ({ children }) => {
  const { getToken, isSignedIn } = useAuth();

  // Keep a ref to getToken so authLink and wsClient connectionParams always
  // call the latest version without recreating the client on token refresh.
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;

  // Create the client exactly once. Recreating it on every render (e.g. when
  // Clerk refreshes its token in the background) replaces the ApolloProvider
  // value, wipes the InMemoryCache, and re-mounts the entire subtree —
  // which looks like a full page reload to the user.
  const { client, wsClient } = useMemo(() => {
    const authLink = setContext(async (_, { headers }) => {
      const token = await getTokenRef.current();
      return {
        headers: {
          ...headers,
          Authorization: token ? `Bearer ${token}` : "",
        },
      };
    });

    const wsClientInstance = createClient({
      url: `${import.meta.env.VITE_WS_URL}/subscriptions`,
      lazy: true,
      connectionParams: async () => {
        const token = await getTokenRef.current();
        return token ? { Authorization: `Bearer ${token}` } : {};
      },
    });
    const wsLink = new GraphQLWsLink(wsClientInstance);

    const splitLink = split(
      ({ query }) => {
        const definition = getMainDefinition(query);
        return (
          definition.kind === "OperationDefinition" &&
          definition.operation === "subscription"
        );
      },
      wsLink,
      authLink.concat(httpLink)
    );

    return {
      client: new ApolloClient({
        link: splitLink,
        cache: new InMemoryCache(),
      }),
      wsClient: wsClientInstance,
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Drop any authenticated socket on sign-out or unmount so the next session
  // reconnects with fresh connectionParams. Use terminate() rather than
  // dispose() so React StrictMode's simulated unmount doesn't permanently
  // poison the memoized client.
  useEffect(() => {
    if (isSignedIn === false) {
      wsClient.terminate();
    }
  }, [isSignedIn, wsClient]);

  useEffect(() => {
    return () => {
      wsClient.terminate();
    };
  }, [wsClient]);

  return <ApolloProvider client={client}>{children}</ApolloProvider>;
};

export default ApolloProviderWithAuth;
