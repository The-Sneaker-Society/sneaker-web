import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createTheme, ThemeProvider } from "@mui/material/styles";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Chat from "../Chat";

const testTheme = createTheme({
  components: {
    MuiDialog: { defaultProps: { transitionDuration: 0 } },
    MuiButtonBase: { defaultProps: { disableRipple: true } },
  },
});

const messages = [
  {
    id: "m1",
    senderId: "member-1",
    content: "Your shoes arrived safely.",
    type: "TEXT",
  },
  {
    id: "m2",
    senderId: "client-1",
    content: "Great, thank you!",
    type: "TEXT",
  },
];

const baseProps = {
  messages,
  sendMessage: vi.fn().mockResolvedValue(undefined),
  proposePrice: vi.fn(),
  proposeChangeOrder: vi.fn(),
  declineChangeOrder: vi.fn(),
  cancelChangeOrder: vi.fn(),
  isSending: false,
  setIsSending: vi.fn(),
  isProposing: false,
  isProposingChangeOrder: false,
  currentUser: "member-1",
  otherUserName: "Jordan Client",
  contractId: "c1",
  contractOrderRef: "SS-CHAT-1",
  canPropose: true,
};

const renderChat = (props = {}) =>
  render(
    <ThemeProvider theme={testTheme}>
      <MemoryRouter>
        <Chat {...baseProps} {...props} />
      </MemoryRouter>
    </ThemeProvider>
  );

describe("Chat canceled-order handling", () => {
  beforeEach(() => {
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
  });

  it("shows the neutral read-only banner and keeps messages visible", () => {
    renderChat({ contract: { id: "c1", status: "CANCELED" } });

    expect(
      screen.getByText(/This order has been canceled\. Messaging is closed/i)
    ).toBeInTheDocument();
    expect(screen.getByText("Your shoes arrived safely.")).toBeInTheDocument();
    expect(screen.getByText("Great, thank you!")).toBeInTheDocument();
  });

  it("hides the composer and proposal triggers for a canceled order", () => {
    renderChat({
      contract: { id: "c1", status: "CANCELED" },
      proposeChangeOrder: vi.fn(),
    });

    expect(
      screen.queryByPlaceholderText("Type a message...")
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Send message" })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Add Service" })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByPlaceholderText("Enter amount...")
    ).not.toBeInTheDocument();
  });

  it("keeps the composer enabled for an active order", async () => {
    renderChat({
      contract: { id: "c1", status: "WORK_IN_PROGRESS" },
      proposeChangeOrder: undefined,
    });

    const composer = screen.getByPlaceholderText("Type a message...");
    expect(composer).toBeEnabled();

    fireEvent.change(composer, { target: { value: "On it!" } });
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));

    await waitFor(() => {
      expect(baseProps.sendMessage).toHaveBeenCalledWith("On it!");
    });
  });

  it("disables interactive proposal actions on pending PRICE_PROPOSAL and CHANGE_ORDER_PROPOSAL bubbles when canceled", () => {
    const proposalMessages = [
      {
        id: "m_price_1",
        senderId: "member-1",
        content: "Price proposal",
        type: "PRICE_PROPOSAL",
        metadata: {
          price: 200,
          checkoutUrl: "https://checkout.stripe.com/pay/cs_1",
          status: "pending",
        },
      },
      {
        id: "m_co_1",
        senderId: "member-1",
        content: "Change order",
        type: "CHANGE_ORDER_PROPOSAL",
        metadata: {
          changeOrderId: "co_1",
          changeOrderType: "UPSELL",
          title: "Deep clean",
          price: 45,
          checkoutUrl: "https://checkout.stripe.com/pay/cs_co1",
          status: "pending",
        },
      },
    ];

    const { rerender } = renderChat({
      messages: proposalMessages,
      contract: { id: "c1", status: "WORK_IN_PROGRESS" },
      proposeChangeOrder: undefined,
      canCheckout: true,
      canPropose: true,
    });

    expect(screen.getByRole("button", { name: /Review & Protect/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Approve & Pay/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Decline" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cancel Proposal" })).toBeInTheDocument();

    rerender(
      <ThemeProvider theme={testTheme}>
        <MemoryRouter>
          <Chat
            {...baseProps}
            proposeChangeOrder={undefined}
            messages={proposalMessages}
            contract={{ id: "c1", status: "CANCELED" }}
            canCheckout={true}
            canPropose={true}
          />
        </MemoryRouter>
      </ThemeProvider>
    );

    expect(screen.queryByRole("button", { name: /Review & Protect/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Pay Now" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Approve & Pay/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Decline" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Cancel Proposal" })).not.toBeInTheDocument();
  });
});
