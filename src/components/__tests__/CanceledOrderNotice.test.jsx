import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createTheme, ThemeProvider } from "@mui/material/styles";
import { beforeEach, describe, expect, it } from "vitest";
import CanceledOrderNotice from "../CanceledOrderNotice";

const testTheme = createTheme({
  components: {
    MuiDialog: { defaultProps: { transitionDuration: 0 } },
    MuiButtonBase: { defaultProps: { disableRipple: true } },
  },
});

const renderNotice = (contract, role = "client") =>
  render(
    <ThemeProvider theme={testTheme}>
      <CanceledOrderNotice contract={contract} role={role} />
    </ThemeProvider>
  );

const canceledContract = (overrides = {}) => ({
  id: "c1",
  orderRef: "SS-CANCEL-1",
  status: "CANCELED",
  paymentStatus: "unpaid",
  refundedAmount: 0,
  ...overrides,
});

describe("CanceledOrderNotice", () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it("shows unpaid client copy with find-restorer and support links", () => {
    renderNotice(canceledContract());

    expect(
      screen.getAllByText(/no payment was charged/i).length
    ).toBeGreaterThan(0);
    expect(
      screen.getByRole("link", { name: /find another restorer/i })
    ).toHaveAttribute("href", "/discover");
    expect(
      screen.getAllByRole("link", { name: /contact support/i })[0]
    ).toHaveAttribute("href", "mailto:support@thesneakersociety.com");
  });

  it("shows unpaid member copy without a find-restorer action", () => {
    renderNotice(canceledContract(), "member");

    expect(
      screen.getAllByText(/if you have any questions/i).length
    ).toBeGreaterThan(0);
    expect(
      screen.queryByRole("link", { name: /find another restorer/i })
    ).not.toBeInTheDocument();
    expect(
      screen.getAllByRole("link", { name: /contact support/i }).length
    ).toBeGreaterThan(0);
  });

  it("shows neutral unpaid copy without dispute, ban, fraud, or misconduct language", () => {
    renderNotice(canceledContract());

    expect(
      screen.queryByText(/dispute|fraud|misconduct|\bban(ned|s)?\b/i)
    ).not.toBeInTheDocument();
  });

  it("explains the refund issued for paid cancellations", () => {
    renderNotice(
      canceledContract({ paymentStatus: "paid", refundedAmount: 125 })
    );

    expect(
      screen.getAllByText(/refund has been issued to your original payment method/i)
        .length
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByRole("link", { name: /contact support/i }).length
    ).toBeGreaterThan(0);
  });

  it("opens the one-time modal and marks it seen in sessionStorage", async () => {
    const contract = canceledContract({ orderRef: "SS-ONCE-1" });

    const { unmount } = renderNotice(contract);

    expect(screen.getByText("Order canceled")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Got it" }));

    expect(sessionStorage.getItem("canceled_modal_seen_SS-ONCE-1")).toBe("1");
    await waitFor(() =>
      expect(screen.queryByText("Order canceled")).not.toBeInTheDocument()
    );

    unmount();
    renderNotice(contract);
    expect(screen.queryByText("Order canceled")).not.toBeInTheDocument();
  });

  it("renders nothing for contracts that are not canceled", () => {
    const { container } = renderNotice(
      canceledContract({ status: "READY_TO_SHIP" })
    );
    expect(container).toBeEmptyDOMElement();
  });
});
