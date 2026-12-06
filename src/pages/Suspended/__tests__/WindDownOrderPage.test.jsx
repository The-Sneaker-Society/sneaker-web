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
      "noopener,noreferrer"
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

  it("handles loading, error+Retry, not-found, and Back to Account Status navigation", () => {
    useQuery.mockReturnValueOnce({
      data: undefined,
      loading: true,
      error: undefined,
      refetch: refetchMock,
    });
    const { rerender } = renderPage();
    expect(screen.getByRole("progressbar")).toBeInTheDocument();

    const failRefetch = vi.fn().mockRejectedValue(new Error("boom"));
    useQuery.mockReturnValue({
      data: undefined,
      loading: false,
      error: new Error("Server unreachable"),
      refetch: failRefetch,
    });
    rerender(
      <ThemeProvider theme={testTheme}>
        <MemoryRouter initialEntries={["/wind-down/SS-WD-1"]}>
          <Routes>
            <Route path="/wind-down/:orderRef" element={<WindDownOrderPage />} />
            <Route path="/suspended" element={<div>Account Status Page</div>} />
          </Routes>
        </MemoryRouter>
      </ThemeProvider>
    );
    expect(screen.getByText(/Server unreachable/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(failRefetch).toHaveBeenCalledTimes(1);

    mockContract(null);
    rerender(
      <ThemeProvider theme={testTheme}>
        <MemoryRouter initialEntries={["/wind-down/SS-WD-1"]}>
          <Routes>
            <Route path="/wind-down/:orderRef" element={<WindDownOrderPage />} />
            <Route path="/suspended" element={<div>Account Status Page</div>} />
          </Routes>
        </MemoryRouter>
      </ThemeProvider>
    );
    expect(
      screen.getByText("Unable to find this wind-down order record.")
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Back to Account Status" }));
    expect(screen.getByText("Account Status Page")).toBeInTheDocument();
  });

  it("validates https URLs, slices excess files to photo capacity, disables Mark Return Shipped without label, and renders read-only client details cleanly", async () => {
    const clientContract = baseContract({
      counterpartyDisplayName: "SoleCraft Studio",
      outboundLabelUrl: "javascript:alert(1)",
      outboundTracking: {},
      returnPackagingPhotos: [
        "https://cdn.test/valid1.jpg",
        "https://cdn.test/valid2.jpg",
        "javascript:alert(2)",
      ],
      canReturnShip: false,
      canRetryOutboundLabel: false,
      canUploadReturnPhotos: false,
      returnMarkedShipped: true,
      resolutionOutcome: "Approved return for refund",
      chatMessages: [
        {
          id: "m_later",
          senderId: "member-1",
          senderType: "MEMBER",
          content: "Second chronologically",
          type: "TEXT",
          createdAt: 1710000200000,
          metadata: null,
        },
        {
          id: "m_earlier",
          senderId: "client-1",
          senderType: "USER",
          content: "First chronologically",
          type: "TEXT",
          createdAt: 1710000050000,
          metadata: null,
        },
      ],
    });
    mockContract(clientContract);

    const { rerender, container } = renderPage();

    expect(screen.getByText("Return Shipment Details")).toBeInTheDocument();
    expect(screen.queryByText("Return Shipping & Packaging Actions")).not.toBeInTheDocument();
    expect(screen.getByText("Approved return for refund")).toBeInTheDocument();
    expect(screen.getByText("Return marked as shipped")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Print Return Label" })).not.toBeInTheDocument();

    const imgs = container.querySelectorAll("img");
    expect(Array.from(imgs).map((img) => img.getAttribute("src"))).toEqual([
      "https://cdn.test/valid1.jpg",
      "https://cdn.test/valid2.jpg",
    ]);

    // Client message header must NOT attach counterpartyDisplayName (SoleCraft Studio)
    const chatMsgs = screen.getAllByText(/chronologically/);
    expect(chatMsgs[0]).toHaveTextContent("First chronologically");
    expect(chatMsgs[1]).toHaveTextContent("Second chronologically");
    expect(screen.queryByText(/^Client$/)?.closest("div")).not.toHaveTextContent(
      "SoleCraft Studio"
    );

    // Member with 2 existing valid photos + 3 selected files only uploads 1, and disabled Mark Return Shipped without label
    mockContract(
      baseContract({
        outboundLabelUrl: null,
        outboundTracking: {},
        returnPackagingPhotos: [
          "https://cdn.test/1.jpg",
          "https://cdn.test/2.jpg",
        ],
        canReturnShip: true,
        canRetryOutboundLabel: true,
        canUploadReturnPhotos: true,
      })
    );
    rerender(
      <ThemeProvider theme={testTheme}>
        <MemoryRouter initialEntries={["/wind-down/SS-WD-1"]}>
          <Routes>
            <Route path="/wind-down/:orderRef" element={<WindDownOrderPage />} />
          </Routes>
        </MemoryRouter>
      </ThemeProvider>
    );

    expect(screen.getByRole("button", { name: "Mark Return Shipped" })).toBeDisabled();
    const files = [
      new File(["1"], "1.jpg", { type: "image/jpeg" }),
      new File(["2"], "2.jpg", { type: "image/jpeg" }),
      new File(["3"], "3.jpg", { type: "image/jpeg" }),
    ];
    fireEvent.change(container.querySelector('input[type="file"]'), {
      target: { files },
    });
    await waitFor(() => expect(uploadMock).toHaveBeenCalledTimes(1));

    // Mutation errors render inline actionError alert
    retryMock.mockRejectedValueOnce(new Error("Shippo timeout"));
    fireEvent.click(screen.getByRole("button", { name: "Retry Return Label" }));
    await waitFor(() => {
      expect(screen.getByText("Shippo timeout")).toBeInTheDocument();
    });
  });
});
