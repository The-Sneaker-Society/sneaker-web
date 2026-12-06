import React from "react";
import { render, screen } from "@testing-library/react";
import { createTheme, ThemeProvider } from "@mui/material/styles";
import { useQuery } from "@apollo/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import UserContractPage from "../UserContractPage";

vi.mock("@apollo/client", async () => {
  const actual = await vi.importActual("@apollo/client");
  return { ...actual, useQuery: vi.fn() };
});

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom");
  return {
    ...actual,
    useParams: () => ({ orderRef: "SS-LABEL-1" }),
    useNavigate: () => vi.fn(),
  };
});

vi.mock("../../../components/Timeline", () => ({ default: () => null }));
vi.mock("../../../components/ImagePreviewDialog", () => ({ default: () => null }));
vi.mock("../../../components/CancelContractModal", () => ({ default: () => null }));
vi.mock("../../../components/EvidenceStrip", () => ({ default: () => null }));
vi.mock("../../../components/PackagingPhotoCard", () => ({ default: () => null }));
vi.mock("../../../components/FlagIssue", () => ({
  default: () => null,
  FreezeBanner: () => null,
  isFrozen: (c) =>
    c?.status === "UNDER_MANUAL_REVIEW" || c?.status === "AWAITING_RETURN_FOR_REFUND",
}));
vi.mock("../../../components/UnderReviewModal", () => ({ default: () => null }));
vi.mock("../../../components/CompletedModal", () => ({ default: () => null }));
vi.mock("../../../components/DeliveredReviewActions", () => ({ default: () => null }));
vi.mock("../../../components/ChangeOrdersSummaryCard", () => ({ default: () => null }));
vi.mock("../../../components/CanceledOrderNotice", () => ({ default: () => null }));

const testTheme = createTheme({
  components: {
    MuiButtonBase: { defaultProps: { disableRipple: true } },
  },
});

const baseContract = (overrides = {}) => ({
  id: "c1",
  orderRef: "SS-LABEL-1",
  status: "READY_TO_SHIP",
  paymentStatus: "paid",
  inboundLabelUrl: null,
  hasInboundLabel: false,
  outboundLabelUrl: null,
  outboundLabelStatus: "NONE",
  price: 200,
  proposedPrice: 200,
  shippingFee: 20,
  insuranceFee: 5,
  taxFee: 0,
  shoeDetails: { brand: "Nike", model: "Dunk", size: "10" },
  member: { firstName: "Alex", lastName: "Restorer" },
  timeline: [],
  changeOrders: [],
  inboundTracking: {},
  outboundTracking: {},
  ...overrides,
});

const renderPage = () =>
  render(
    <ThemeProvider theme={testTheme}>
      <UserContractPage />
    </ThemeProvider>
  );

describe("UserContractPage redacted inboundLabelUrl & polling guards", () => {
  let startPolling;
  let stopPolling;

  beforeEach(() => {
    startPolling = vi.fn();
    stopPolling = vi.fn();
  });

  it("stops inbound label polling when hasInboundLabel is true even with redacted inboundLabelUrl", () => {
    useQuery.mockReturnValue({
      data: {
        contractById: baseContract({
          status: "READY_TO_SHIP",
          paymentStatus: "paid",
          inboundLabelUrl: null,
          hasInboundLabel: true,
        }),
      },
      loading: false,
      error: null,
      startPolling,
      stopPolling,
      refetch: vi.fn(),
    });

    renderPage();

    expect(startPolling).not.toHaveBeenCalled();
    expect(stopPolling).toHaveBeenCalled();
    expect(
      screen.getByRole("button", { name: "Label Unavailable" })
    ).toBeDisabled();
    expect(screen.queryByText("Processing Label...")).not.toBeInTheDocument();
  });

  it("shows enabled 'See Tracking' for post-shipment contracts when inboundLabelUrl is redacted but hasInboundLabel is true", () => {
    useQuery.mockReturnValue({
      data: {
        contractById: baseContract({
          status: "INBOUND_SHIPPED",
          paymentStatus: "paid",
          inboundLabelUrl: null,
          hasInboundLabel: true,
          inboundTracking: { trackingNumber: "TRK-IN-1", status: "in_transit" },
        }),
      },
      loading: false,
      error: null,
      startPolling,
      stopPolling,
      refetch: vi.fn(),
    });

    renderPage();

    const trackingBtn = screen.getByRole("button", { name: "See Tracking" });
    expect(trackingBtn).toBeEnabled();
    expect(
      screen.queryByRole("button", { name: "Label Unavailable" })
    ).not.toBeInTheDocument();
  });
});
