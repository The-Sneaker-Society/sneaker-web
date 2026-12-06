import React from "react";
import { render, screen } from "@testing-library/react";
import { createTheme, ThemeProvider } from "@mui/material/styles";
import { beforeEach, describe, expect, it } from "vitest";
import UnderReviewModal from "../UnderReviewModal";

const testTheme = createTheme({
  components: {
    MuiDialog: { defaultProps: { transitionDuration: 0 } },
    MuiButtonBase: { defaultProps: { disableRipple: true } },
  },
});

const renderModal = (contract, role = "member") =>
  render(
    <ThemeProvider theme={testTheme}>
      <UnderReviewModal contract={contract} role={role} />
    </ThemeProvider>
  );

const contractWithReason = (reason) => ({
  orderRef: "SS-ABC123",
  timeline: [{ event: "DISPUTE_OPENED", reason }],
});

const neutralCopy = /currently under review by Sneaker Society Support/i;

describe("UnderReviewModal redacted timeline", () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it.each([
    ["null", null],
    ["undefined", undefined],
    ["empty", ""],
    ["whitespace", "   "],
  ])("shows neutral copy when reason is %s", (_label, reason) => {
    renderModal(contractWithReason(reason));

    expect(screen.getByText(neutralCopy)).toBeInTheDocument();
    expect(screen.queryByText(/Flagged reason/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/“”/)).not.toBeInTheDocument();
  });

  it("shows neutral copy when the timeline has no dispute event", () => {
    renderModal({ orderRef: "SS-NO-DISPUTE", timeline: [] });

    expect(screen.getByText(neutralCopy)).toBeInTheDocument();
    expect(screen.queryByText(/Flagged reason/i)).not.toBeInTheDocument();
  });

  it("shows neutral copy for the generic redacted DISPUTE_OPENED note", () => {
    renderModal(contractWithReason("Dispute opened for review"));

    expect(screen.getByText(neutralCopy)).toBeInTheDocument();
    expect(screen.queryByText(/Flagged reason/i)).not.toBeInTheDocument();
  });

  it("uses the latest DISPUTE_OPENED entry on re-disputed contracts", () => {
    renderModal({
      orderRef: "SS-REDISPUTE",
      timeline: [
        { event: "DISPUTE_OPENED", reason: "Old public reason" },
        { event: "DISPUTE_DISMISSED", reason: "Dismissed" },
        { event: "DISPUTE_OPENED", reason: "Dispute opened for review" },
      ],
    });

    expect(screen.getByText(neutralCopy)).toBeInTheDocument();
    expect(screen.queryByText(/Old public reason/i)).not.toBeInTheDocument();
  });

  it("still renders the flagged reason when a public reason is present", () => {
    renderModal(contractWithReason("Item not as described"));

    expect(screen.getByText(/Flagged reason:/i)).toBeInTheDocument();
    expect(screen.getByText(/Item not as described/)).toBeInTheDocument();
    expect(screen.queryByText(neutralCopy)).not.toBeInTheDocument();
  });
});
