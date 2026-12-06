import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { createTheme, ThemeProvider } from "@mui/material/styles";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useQuery, useMutation } from "@apollo/client";
import WindDownOrderPage from "../WindDownOrderPage";
import { useImageUploader } from "../../../hooks/useImageUploader";
import {
  RETRY_OUTBOUND_LABEL,
  UPLOAD_RETURN_PACKAGING_PHOTOS,
  MARK_RETURN_SHIPPED,
} from "../../../context/graphql/escrowMutations";

vi.mock("@apollo/client", async () => {
  const actual = await vi.importActual("@apollo/client");
  return { ...actual, useQuery: vi.fn(), useMutation: vi.fn() };
});

vi.mock("../../../hooks/useImageUploader", () => ({
  useImageUploader: vi.fn(),
}));

const testTheme = createTheme({
  components: {
    MuiButtonBase: { defaultProps: { disableRipple: true } },
  },
});

const baseContract = (overrides = {}) => ({
  id: "c1",
  orderRef: "SS-WD-1",
  status: "READY_FOR_RETURN",
  payoutStatus: "PENDING",
  shoeBrand: "Nike",
  shoeModel: "Dunk",
  servicePrice: 150,
  declaredMarketValue: 800,
  counterpartyDisplayName: "Jordan Client",
  inboundTracking: { carrier: "UPS", trackingNumber: "IN-123" },
  outboundTracking: { carrier: "USPS", trackingNumber: "OUT-456" },
  outboundLabelUrl: "https://label.test/return.pdf",
  outboundLabelStatus: "READY",
  returnPackagingPhotos: [],
  chatId: "chat-1",
  canReturnShip: true,
  canRetryOutboundLabel: true,
  canUploadReturnPhotos: true,
  returnMarkedShipped: false,
  resolutionOutcome: null,
  timeline: [
    {
      event: "CONTRACT_CREATED",
      date: 1710000000000,
      publicNote: "Order created",
    },
  ],
  chatMessages: [
    {
      id: "m1",
      senderId: "member-1",
      senderType: "MEMBER",
      content: "Hello from the restorer.",
      type: "TEXT",
      createdAt: 1710000000000,
      metadata: null,
    },
    {
      id: "m2",
      senderId: "client-1",
      senderType: "USER",
      content: "Hello from the client.",
      type: "CHANGE_ORDER_PROPOSAL",
      createdAt: 1710000100000,
      metadata: {
        title: "Extra laces",
        price: 25,
        status: "pending",
        changeOrderType: "UPSELL",
      },
    },
  ],
  createdAt: 1710000000000,
  updatedAt: 1710000000000,
  ...overrides,
});

const renderPage = () =>
  render(
    <ThemeProvider theme={testTheme}>
      <MemoryRouter initialEntries={["/wind-down/SS-WD-1"]}>
        <Routes>
          <Route path="/wind-down/:orderRef" element={<WindDownOrderPage />} />
          <Route path="/suspended" element={<div>Account Status Page</div>} />
        </Routes>
      </MemoryRouter>
    </ThemeProvider>
  );

describe("WindDownOrderPage", () => {
  let uploadMock;
  let refetchMock;
  let retryMock;
  let uploadPhotosMock;
  let markShippedMock;
  let openSpy;

  beforeEach(() => {
    uploadMock = vi.fn().mockResolvedValue({ url: "https://cdn.test/p1.jpg" });
    useImageUploader.mockReturnValue({ upload: uploadMock, loading: false });

    refetchMock = vi.fn().mockResolvedValue({});
    retryMock = vi.fn().mockResolvedValue({});
    uploadPhotosMock = vi.fn().mockResolvedValue({});
    markShippedMock = vi.fn().mockResolvedValue({});

    useMutation.mockReset();
    useMutation.mockImplementation((mutation) => {
      if (mutation === RETRY_OUTBOUND_LABEL) return [retryMock, { loading: false }];
      if (mutation === UPLOAD_RETURN_PACKAGING_PHOTOS) {
        return [uploadPhotosMock, { loading: false }];
      }
      if (mutation === MARK_RETURN_SHIPPED) return [markShippedMock, { loading: false }];
      return [vi.fn(), { loading: false }];
    });

    useQuery.mockReset();
    openSpy = vi.spyOn(window, "open").mockImplementation(() => null);
  });

  afterEach(() => {
    openSpy.mockRestore();
  });

  const mockContract = (contract) => {
    useQuery.mockReturnValue({
      data: { myWindDownContract: contract },
      loading: false,
      error: undefined,
      refetch: refetchMock,
    });
  };

  it("shows tracking and wires the member return-shipping actions", async () => {
    mockContract(baseContract());

    const { container } = renderPage();

    expect(screen.getByText(/IN-123/)).toBeInTheDocument();
    expect(screen.getByText(/OUT-456/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Print Return Label" }));

    expect(openSpy).toHaveBeenCalledWith(
      "https://label.test/return.pdf",
      "_blank",
      "noopener"
    );

    fireEvent.click(screen.getByRole("button", { name: "Retry Return Label" }));

    await waitFor(() => {
      expect(retryMock).toHaveBeenCalledWith({ variables: { contractId: "c1" } });
    });
    await waitFor(() => expect(refetchMock).toHaveBeenCalled());

    const file = new File(["photo"], "box.jpg", { type: "image/jpeg" });
    const fileInput = container.querySelector('input[type="file"]');
    fireEvent.change(fileInput, { target: { files: [file] } });

    await waitFor(() => expect(uploadMock).toHaveBeenCalledWith(file));
    await waitFor(() => {
      expect(uploadPhotosMock).toHaveBeenCalledWith({
        variables: { contractId: "c1", keys: ["https://cdn.test/p1.jpg"] },
      });
    });

    fireEvent.click(screen.getByRole("button", { name: "Mark Return Shipped" }));

    await waitFor(() => {
      expect(markShippedMock).toHaveBeenCalledWith({ variables: { contractId: "c1" } });
    });
    await waitFor(() => expect(refetchMock).toHaveBeenCalled());
  });

  it("renders a read-only chat history with no composer or proposal actions", () => {
    mockContract(baseContract());

    renderPage();

    expect(
      screen.getByText(/Chat history is read-only while your account is suspended/i)
    ).toBeInTheDocument();
    expect(screen.getByText("Hello from the restorer.")).toBeInTheDocument();
    expect(screen.getByText("Hello from the client.")).toBeInTheDocument();
    expect(screen.getByText("Member")).toBeInTheDocument();
    expect(screen.getByText("Client")).toBeInTheDocument();
    expect(screen.getByText("Extra laces")).toBeInTheDocument();
    expect(screen.getByText("Price: $25.00")).toBeInTheDocument();
    expect(screen.getByText("Status: pending")).toBeInTheDocument();

    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /send message/i })
    ).not.toBeInTheDocument();
    ["Pay", "Approve", "Decline", "Cancel Proposal"].forEach((name) => {
      expect(
        screen.queryByRole("button", { name: new RegExp(`^${name}$`, "i") })
      ).not.toBeInTheDocument();
    });
  });

  it("hides the member return-shipping card for a client wind-down view", () => {
    mockContract(
      baseContract({
        outboundLabelUrl: null,
        outboundTracking: {},
        canReturnShip: false,
        canRetryOutboundLabel: false,
        canUploadReturnPhotos: false,
        returnMarkedShipped: false,
        returnPackagingPhotos: [],
      })
    );

    renderPage();

    expect(screen.queryByText(/Return Shipping/)).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Print Return Label" })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Retry Return Label" })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Mark Return Shipped" })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Add return packaging photos/i })
    ).not.toBeInTheDocument();

    expect(screen.getByText(/IN-123/)).toBeInTheDocument();
    expect(screen.getByText("Read-Only Chat History")).toBeInTheDocument();
    expect(screen.getByText("Hello from the restorer.")).toBeInTheDocument();
    expect(screen.getByText("Order Timeline")).toBeInTheDocument();
    expect(screen.getByText("Contract Created")).toBeInTheDocument();
  });
});
