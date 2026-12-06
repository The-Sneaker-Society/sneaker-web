import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useMutation } from "@apollo/client";
import { createTheme, ThemeProvider } from "@mui/material/styles";
import CancelContractModal from "../CancelContractModal";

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

const renderModal = (props) =>
  render(
    <ThemeProvider theme={testTheme}>
      <CancelContractModal {...props} />
    </ThemeProvider>
  );

const baseContract = {
  id: "c1",
  orderRef: "SS-ABC123",
  status: "READY_TO_SHIP",
  price: 200,
  shippingFee: 30,
  insuranceFee: 10,
  taxFee: 15,
  inboundShipmentId: "shp_inbound",
  inboundLabelUrl: "https://label.test/inbound.pdf",
  outboundLabelStatus: "NONE",
};

describe("CancelContractModal deferred label costs", () => {
  let cancelContract;

  beforeEach(() => {
    cancelContract = vi.fn().mockResolvedValue({ data: { cancelContract: true } });
    useMutation.mockReturnValue([cancelContract, { loading: false }]);
  });

  it("uses the actual purchased label cost in the refund estimate", () => {
    renderModal({
      open: true,
      onClose: vi.fn(),
      contract: { ...baseContract, labelCostActual: 17.35 },
    });

    expect(screen.getByText("-$17.35 (non-refundable)")).toBeInTheDocument();
    expect(screen.getByText("$229.96")).toBeInTheDocument();
    expect(screen.queryByText("-$40.00 (non-refundable)")).not.toBeInTheDocument();
  });

  it("falls back to the legacy label estimate only when no actual cost exists", () => {
    renderModal({ open: true, onClose: vi.fn(), contract: baseContract });

    expect(screen.getByText("-$40.00 (non-refundable)")).toBeInTheDocument();
    expect(screen.getByText("$207.31")).toBeInTheDocument();
  });

  it("submits the reason and closes after cancellation succeeds", async () => {
    const onClose = vi.fn();
    const onSuccess = vi.fn();

    renderModal({
      open: true,
      onClose,
      onSuccess,
      contract: { ...baseContract, labelCostActual: 17.35 },
    });

    fireEvent.change(
      screen.getByLabelText("Reason for cancellation (optional)"),
      { target: { value: "Changed mind" } }
    );
    fireEvent.click(screen.getByRole("button", { name: "Confirm Cancellation" }));

    await waitFor(() => {
      expect(cancelContract).toHaveBeenCalledWith({
        variables: { contractId: "c1", reason: "Changed mind" },
      });
    });
    expect(onSuccess).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  it("blocks member cancellation after payment and points them to support", () => {
    renderModal({
      open: true,
      onClose: vi.fn(),
      userRole: "member",
      contract: baseContract,
    });

    expect(screen.getByText("Cancellation Unavailable")).toBeInTheDocument();
    expect(
      screen.getByText(/inbound shipping label has been purchased/i)
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Confirm Cancellation" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Contact Support" })).toBeInTheDocument();
  });

  it("still applies label cost deduction when hasInboundLabel is true even if inboundLabelUrl is redacted and no shipment IDs exist", () => {
    renderModal({
      open: true,
      onClose: vi.fn(),
      contract: {
        ...baseContract,
        inboundShipmentId: null,
        inboundTransactionId: null,
        inboundLabelUrl: null,
        hasInboundLabel: true,
      },
    });

    expect(screen.getByText("-$40.00 (non-refundable)")).toBeInTheDocument();
    expect(screen.getByText("$207.31")).toBeInTheDocument();
  });
});
