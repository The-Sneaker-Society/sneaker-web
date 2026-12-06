import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useQuery } from "@apollo/client";
import { useUser } from "@clerk/clerk-react";
import { ProtectedRoute } from "../ProtectedRoute";

vi.mock("@apollo/client", async () => {
  const actual = await vi.importActual("@apollo/client");
  return { ...actual, useQuery: vi.fn() };
});

vi.mock("@clerk/clerk-react", () => ({
  useUser: vi.fn(),
}));

const signedInMember = {
  isLoaded: true,
  isSignedIn: true,
  user: { publicMetadata: { role: "member" }, unsafeMetadata: {} },
};

const renderRoute = (props = {}) =>
  render(
    <MemoryRouter initialEntries={["/private"]}>
      <Routes>
        <Route
          path="/private"
          element={
            <ProtectedRoute {...props}>
              <div>Protected Content</div>
            </ProtectedRoute>
          }
        />
        <Route path="/suspended" element={<div>Suspended Page</div>} />
        <Route path="/login" element={<div>Login Page</div>} />
      </Routes>
    </MemoryRouter>
  );

describe("ProtectedRoute ban containment", () => {
  beforeEach(() => {
    useUser.mockReturnValue(signedInMember);
    useQuery.mockReturnValue({
      data: { myAccountStatus: { isBanned: false } },
      loading: false,
      error: undefined,
      refetch: vi.fn(),
    });
  });

  it("renders children for an active user", () => {
    renderRoute();

    expect(screen.getByText("Protected Content")).toBeInTheDocument();
  });

  it("redirects banned users to /suspended", () => {
    useQuery.mockReturnValue({
      data: { myAccountStatus: { isBanned: true } },
      loading: false,
      error: undefined,
      refetch: vi.fn(),
    });

    renderRoute();

    expect(screen.getByText("Suspended Page")).toBeInTheDocument();
    expect(screen.queryByText("Protected Content")).not.toBeInTheDocument();
  });

  it("renders children when allowBanned is true even if the user is banned", () => {
    useQuery.mockReturnValue({
      data: { myAccountStatus: { isBanned: true } },
      loading: false,
      error: undefined,
      refetch: vi.fn(),
    });

    renderRoute({ allowBanned: true });

    expect(screen.getByText("Protected Content")).toBeInTheDocument();
    expect(screen.queryByText("Suspended Page")).not.toBeInTheDocument();
  });

  it("fails closed with a retry action when account status errors and no data exists", () => {
    const refetch = vi.fn();
    useQuery.mockReturnValue({
      data: undefined,
      loading: false,
      error: new Error("network down"),
      refetch,
    });

    renderRoute();

    expect(screen.queryByText("Protected Content")).not.toBeInTheDocument();
    expect(
      screen.getByText(/couldn't verify your account status/i)
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /retry/i }));

    expect(refetch).toHaveBeenCalledTimes(1);
  });
});
