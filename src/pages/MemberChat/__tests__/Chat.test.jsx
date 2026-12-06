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
});
