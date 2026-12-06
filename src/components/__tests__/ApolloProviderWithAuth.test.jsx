import React from "react";
import { render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAuth } from "@clerk/clerk-react";
import { createClient } from "graphql-ws";
import ApolloProviderWithAuth from "../../ApolloProviderWithAuth";

const wsClientMock = {
  terminate: vi.fn(),
  dispose: vi.fn(),
  on: vi.fn(),
  subscribe: vi.fn(),
};

vi.mock("graphql-ws", () => ({
  createClient: vi.fn(() => wsClientMock),
}));

vi.mock("@clerk/clerk-react", () => ({
  useAuth: vi.fn(),
}));

describe("ApolloProviderWithAuth WebSocket auth", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("passes lazy: true and Clerk Bearer token via connectionParams, and terminates on sign-out", async () => {
    const getToken = vi.fn().mockResolvedValue("clerk_jwt_123");
    useAuth.mockReturnValue({ getToken, isSignedIn: true });

    const { rerender, unmount } = render(
      <ApolloProviderWithAuth>
        <div>App</div>
      </ApolloProviderWithAuth>
    );

    expect(createClient).toHaveBeenCalledTimes(1);
    const options = createClient.mock.calls[0][0];
    expect(options.lazy).toBe(true);
    await expect(options.connectionParams()).resolves.toEqual({
      Authorization: "Bearer clerk_jwt_123",
    });

    getToken.mockResolvedValueOnce(null);
    await expect(options.connectionParams()).resolves.toEqual({});

    useAuth.mockReturnValue({ getToken, isSignedIn: false });
    rerender(
      <ApolloProviderWithAuth>
        <div>App</div>
      </ApolloProviderWithAuth>
    );
    expect(wsClientMock.terminate).toHaveBeenCalled();

    unmount();
    expect(wsClientMock.dispose).not.toHaveBeenCalled();
  });
});
