import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createTheme, ThemeProvider } from "@mui/material/styles";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useMutation } from "@apollo/client";
import PackagingPhotoCard from "../PackagingPhotoCard";
import { ACCESS_INBOUND_LABEL } from "../../context/graphql/escrowMutations";

vi.mock("@apollo/client", async () => {
  const actual = await vi.importActual("@apollo/client");
  return { ...actual, useMutation: vi.fn() };
});

const testTheme = createTheme({
  components: {
    MuiDialog: { defaultProps: { transitionDuration: 0 } },
    MuiButtonBase: { defaultProps: { disableRipple: true } },
  },
});

const renderCard = (props) =>
  render(
    <ThemeProvider theme={testTheme}>
      <PackagingPhotoCard open onClose={vi.fn()} {...props} />
    </ThemeProvider>
  );

const outboundContract = {
  id: "c1",
  orderRef: "SS-LABEL-1",
  status: "READY_TO_SHIP",
};

const returnContract = {
  id: "c2",
  orderRef: "SS-LABEL-2",
  status: "READY_FOR_RETURN",
  outboundLabelUrl: "https://label.test/outbound.pdf",
};

describe("PackagingPhotoCard inbound label access", () => {
  let accessInboundLabel;
  let openSpy;

  beforeEach(() => {
    accessInboundLabel = vi.fn();
    useMutation.mockImplementation((mutation) =>
      mutation === ACCESS_INBOUND_LABEL
        ? [accessInboundLabel, { loading: false }]
        : [vi.fn(), { loading: false }]
    );
    openSpy = vi.spyOn(window, "open").mockImplementation(() => null);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("requests the inbound label and opens the returned URL in outbound mode", async () => {
    accessInboundLabel.mockResolvedValue({
      data: { accessInboundLabel: "https://label.test/inbound.pdf" },
    });

    renderCard({ contract: outboundContract, mode: "outbound" });

    fireEvent.click(
      screen.getByRole("button", { name: "Open printable label" })
    );

    await waitFor(() => {
      expect(accessInboundLabel).toHaveBeenCalledWith({
        variables: { contractId: "c1" },
      });
    });
    expect(openSpy).toHaveBeenCalledWith(
      "https://label.test/inbound.pdf",
      "_blank",
      "noopener"
    );
  });

  it("shows an inline error when the inbound label cannot be opened", async () => {
    accessInboundLabel.mockRejectedValue(new Error("access denied"));

    renderCard({ contract: outboundContract, mode: "outbound" });

    fireEvent.click(
      screen.getByRole("button", { name: "Open printable label" })
    );

    expect(
      await screen.findByText(/couldn't open the shipping label/i)
    ).toBeInTheDocument();
    expect(openSpy).not.toHaveBeenCalled();
  });

  it("opens the outbound label directly in return mode without the mutation", () => {
    renderCard({ contract: returnContract, mode: "return" });

    fireEvent.click(
      screen.getByRole("button", { name: "Open printable label" })
    );

    expect(openSpy).toHaveBeenCalledWith(
      "https://label.test/outbound.pdf",
      "_blank",
      "noopener"
    );
    expect(accessInboundLabel).not.toHaveBeenCalled();
  });
});
