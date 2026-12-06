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
  baseRefundedCents: 0,
  timeline: [],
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

  it("explains the refund issued for paid cancellations using baseRefundedCents", () => {
    renderNotice(
      canceledContract({ paymentStatus: "unpaid", baseRefundedCents: 12500 })
    );

    expect(
      screen.getAllByText(/refund has been issued to your original payment method/i)
        .length
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByRole("link", { name: /contact support/i }).length
    ).toBeGreaterThan(0);
  });

  it("shows neutral restorer copy on paid cancellation without buyer payment-method refund wording", () => {
    renderNotice(canceledContract({ paymentStatus: "paid" }), "member");

    expect(
      screen.getAllByText(/This order was canceled and will not be fulfilled/i)
        .length
    ).toBeGreaterThan(0);
    expect(
      screen.queryByText(/original payment method/i)
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /find another restorer/i })
    ).not.toBeInTheDocument();
  });

  it("treats LATE_PAYMENT_REFUNDED timeline entries as a refunded cancellation", () => {
    renderNotice(
      canceledContract({
        paymentStatus: "unpaid",
        baseRefundedCents: 0,
        timeline: [{ event: "LATE_PAYMENT_REFUNDED" }],
      })
    );

    expect(
      screen.getAllByText(/refund has been issued to your original payment method/i)
        .length
    ).toBeGreaterThan(0);
    expect(screen.queryByText(/no payment was charged/i)).not.toBeInTheDocument();
  });

  it("resets dismissal state when navigating to a different canceled contract without unmounting", async () => {
    const first = canceledContract({ id: "c1", orderRef: "SS-NAV-1" });
    const second = canceledContract({ id: "c2", orderRef: "SS-NAV-2" });

    const { rerender } = renderNotice(first);
    expect(screen.getByText("Order canceled")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Got it" }));

    await waitFor(() =>
      expect(screen.queryByText("Order canceled")).not.toBeInTheDocument()
    );

    rerender(
      <ThemeProvider theme={testTheme}>
        <CanceledOrderNotice contract={second} role="client" />
      </ThemeProvider>
    );

    expect(screen.getByText("Order canceled")).toBeInTheDocument();
  });

  it("keeps copy strictly free of dispute, ban, suspend, fraud, or misconduct wording across all branches", () => {
    const cases = [
      { contract: canceledContract(), role: "client" },
      { contract: canceledContract({ paymentStatus: "paid" }), role: "client" },
      {
        contract: canceledContract({
          timeline: [{ event: "LATE_PAYMENT_REFUNDED" }],
        }),
        role: "client",
      },
      { contract: canceledContract(), role: "member" },
      { contract: canceledContract({ paymentStatus: "paid" }), role: "member" },
    ];

    for (const { contract, role } of cases) {
      const { unmount } = renderNotice(contract, role);
      expect(
        screen.queryByText(
          /dispute|fraud|misconduct|\bban(ned|s)?\b|\bsuspend(ed|ing|s)?\b/i
        )
      ).not.toBeInTheDocument();
      unmount();
    }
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
