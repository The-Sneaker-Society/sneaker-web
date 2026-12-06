import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useParams } from "react-router-dom";
import { createTheme, ThemeProvider } from "@mui/material/styles";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useQuery } from "@apollo/client";
import SuspendedAccountPage from "../SuspendedAccountPage";

vi.mock("@apollo/client", async () => {
  const actual = await vi.importActual("@apollo/client");
  return { ...actual, useQuery: vi.fn() };
});

vi.mock("@clerk/clerk-react", () => ({
  useClerk: () => ({ signOut: vi.fn() }),
}));

const testTheme = createTheme({
  components: {
    MuiButtonBase: { defaultProps: { disableRipple: true } },
  },
});

const WindDownStub = () => {
  const { orderRef } = useParams();
  return <div>Wind-Down Page {orderRef}</div>;
};

const DisputeStub = () => {
  const { orderRef } = useParams();
  return <div>Dispute Page {orderRef}</div>;
};

const baseAccount = (overrides = {}) => ({
  isBanned: true,
  role: "member",
  suspendedAt: 1710000000000,
  banReason: "Platform policy review",
  disputes: [
    {
      id: "d1",
      orderRef: "SS-D1",
      status: "UNDER_MANUAL_REVIEW",
      shoeBrand: "Nike",
      shoeModel: "Dunk",
      servicePrice: 100,
      declaredMarketValue: 900,
      updatedAt: 1710000000000,
    },
  ],
  inFlightContracts: [],
  ...overrides,
});

const renderPage = () =>
  render(
    <ThemeProvider theme={testTheme}>
      <MemoryRouter initialEntries={["/suspended"]}>
        <Routes>
          <Route path="/suspended" element={<SuspendedAccountPage />} />
          <Route path="/wind-down/:orderRef" element={<WindDownStub />} />
          <Route path="/dispute-view/:orderRef" element={<DisputeStub />} />
          <Route path="/dashboard" element={<div>Dashboard Page</div>} />
        </Routes>
      </MemoryRouter>
    </ThemeProvider>
  );

describe("SuspendedAccountPage two-phase wind-down hub", () => {
  beforeEach(() => {
    useQuery.mockReset();
  });

  it("renders Wind-Down Mode and active in-flight orders with a return status badge", () => {
    useQuery.mockReturnValue({
      data: {
        myAccountStatus: baseAccount({
          inFlightContracts: [
            {
              id: "c1",
              orderRef: "SS-WD-1",
              status: "READY_FOR_RETURN",
              payoutStatus: "PENDING",
              shoeBrand: "Air",
              shoeModel: "Jordan 1",
              servicePrice: 150,
              declaredMarketValue: 800,
              counterpartyDisplayName: "Jordan Client",
              inboundTracking: { carrier: "UPS", trackingNumber: "IN-123" },
              outboundTracking: { carrier: "USPS", trackingNumber: "OUT-456" },
              outboundLabelUrl: "https://label.test/return.pdf",
              outboundLabelStatus: "READY",
              canReturnShip: true,
              returnMarkedShipped: true,
              updatedAt: 1710000000000,
            },
          ],
        }),
      },
      loading: false,
      error: undefined,
      refetch: vi.fn(),
    });

    renderPage();

    expect(screen.getByText("Wind-Down Mode")).toBeInTheDocument();
    expect(screen.getByText("Active In-Flight Orders (1)")).toBeInTheDocument();
    expect(screen.getByText("Order SS-WD-1")).toBeInTheDocument();
    expect(screen.getByText("Return Shipped")).toBeInTheDocument();
    expect(screen.getByText(/Inbound: UPS · IN-123/)).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "Open Wind-Down Details" })
    );

    expect(screen.getByText("Wind-Down Page SS-WD-1")).toBeInTheDocument();
  });

  it("renders the Read-Only Archive notice without active orders in phase B", () => {
    useQuery.mockReturnValue({
      data: { myAccountStatus: baseAccount({ inFlightContracts: [] }) },
      loading: false,
      error: undefined,
      refetch: vi.fn(),
    });

    renderPage();

    expect(screen.getByText("Read-Only Archive")).toBeInTheDocument();
    expect(screen.queryByText(/Active In-Flight Orders/)).not.toBeInTheDocument();
    expect(screen.getByText("Your Disputed Orders (1)")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "View Details" }));

    expect(screen.getByText("Dispute Page SS-D1")).toBeInTheDocument();
  });

  it("redirects non-banned users to the dashboard", () => {
    useQuery.mockReturnValue({
      data: {
        myAccountStatus: baseAccount({
          isBanned: false,
          inFlightContracts: [],
        }),
      },
      loading: false,
      error: undefined,
      refetch: vi.fn(),
    });

    renderPage();

    expect(screen.getByText("Dashboard Page")).toBeInTheDocument();
    expect(screen.queryByText("Account Suspended")).not.toBeInTheDocument();
  });
});
