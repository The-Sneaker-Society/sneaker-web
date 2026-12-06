import React, { useState } from "react";
import {
  Alert,
  AlertTitle,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Typography,
} from "@mui/material";
import { FiMail } from "react-icons/fi";

const SUPPORT_EMAIL = "support@thesneakersociety.com";

const copyFor = (contract, role) => {
  const hasLateRefund = (contract?.timeline || []).some(
    (t) => t?.event === "LATE_PAYMENT_REFUNDED"
  );
  const paid =
    contract?.paymentStatus === "paid" ||
    Number(contract?.baseRefundedCents) > 0 ||
    hasLateRefund;

  if (paid) {
    if (role === "member") {
      return {
        paid: true,
        body: "This order was canceled and will not be fulfilled. If you have any questions, our team is here to help.",
      };
    }
    return {
      paid: true,
      body: "This order was canceled. Any applicable refund has been issued to your original payment method. Refunds can take a few business days to appear depending on your bank.",
    };
  }

  if (role === "member") {
    return {
      paid: false,
      body: "This order was canceled and no payment was charged. If you have any questions, our team is here to help.",
    };
  }

  return {
    paid: false,
    body: "This order was canceled and no payment was charged. You can find another restorer whenever you're ready.",
  };
};

/**
 * Neutral canceled-order notice. Shown inline on the contract views and
 * popped once per browser session per order (sessionStorage). Copy is
 * deliberately neutral: it never mentions disputes, bans, fraud, or
 * misconduct.
 */
export default function CanceledOrderNotice({ contract, role }) {
  const key = contract
    ? `canceled_modal_seen_${contract.orderRef || contract.id}`
    : null;
  const [dismissedKey, setDismissedKey] = useState(null);
  const seen = (() => {
    try {
      return !!key && !!sessionStorage.getItem(key);
    } catch {
      return false;
    }
  })();
  const open =
    !!key && contract?.status === "CANCELED" && !seen && dismissedKey !== key;

  if (!contract || contract.status !== "CANCELED") return null;

  const { paid, body } = copyFor(contract, role);
  const isClient = role === "client";

  const dismiss = () => {
    try {
      if (key) sessionStorage.setItem(key, "1");
    } catch {
      // storage unavailable — modal simply shows again next visit
    }
    setDismissedKey(key);
  };

  const supportButton = (
    <Button
      size="small"
      variant="outlined"
      href={`mailto:${SUPPORT_EMAIL}`}
      startIcon={<FiMail size={14} />}
      sx={{ textTransform: "none", fontWeight: 700 }}
    >
      Contact support
    </Button>
  );

  const findRestorerButton = isClient && !paid && (
    <Button
      size="small"
      variant="contained"
      href="/discover"
      sx={{
        bgcolor: "#FFD100",
        color: "#000",
        fontWeight: 700,
        textTransform: "none",
        "&:hover": { bgcolor: "#E6BC00" },
      }}
    >
      Find another restorer
    </Button>
  );

  return (
    <>
      <Alert severity="info" sx={{ mb: 3, borderRadius: 2 }}>
        <AlertTitle sx={{ fontWeight: 700 }}>This order was canceled</AlertTitle>
        <Typography variant="body2">{body}</Typography>
        <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mt: 1.5 }}>
          {findRestorerButton}
          {supportButton}
        </Box>
      </Alert>

      <Dialog open={open} onClose={dismiss} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Order canceled</DialogTitle>
        <DialogContent>
          <Typography variant="body1">{body}</Typography>
          <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mt: 2 }}>
            {findRestorerButton}
            {supportButton}
          </Box>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button
            onClick={dismiss}
            variant="contained"
            fullWidth
            sx={{
              bgcolor: "#FFD100",
              color: "#000",
              fontWeight: 700,
              textTransform: "none",
              "&:hover": { bgcolor: "#E6BC00" },
            }}
          >
            Got it
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
