import React, { useState } from "react";
import {
  Box,
  Typography,
  Button,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Alert,
  CircularProgress,
} from "@mui/material";
import {
  FiCheckCircle,
  FiClock,
  FiAlertCircle,
  FiXCircle,
  FiExternalLink,
  FiTool,
  FiPlusCircle,
  FiShield,
} from "react-icons/fi";
import ImagePreviewDialog from "../../components/ImagePreviewDialog";

const STATUS_CONFIG = {
  pending: {
    label: "Awaiting Payment",
    icon: FiClock,
    color: "#F59E0B",
    bgcolor: "rgba(245, 158, 11, 0.14)",
  },
  paid: {
    label: "Accepted & Paid",
    icon: FiCheckCircle,
    color: "#10B981",
    bgcolor: "rgba(16, 185, 129, 0.14)",
  },
  declined: {
    label: "Declined",
    icon: FiXCircle,
    color: "#EF4444",
    bgcolor: "rgba(239, 68, 68, 0.14)",
  },
  expired: {
    label: "Expired",
    icon: FiAlertCircle,
    color: "#EF4444",
    bgcolor: "rgba(239, 68, 68, 0.14)",
  },
  canceled: {
    label: "Canceled",
    icon: FiAlertCircle,
    color: "#6B7280",
    bgcolor: "rgba(107, 114, 128, 0.14)",
  },
};

const TYPE_CONFIG = {
  SCOPE_EXPANSION: {
    label: "Scope Expansion",
    color: "#EA580C",
    bgcolor: "rgba(234, 88, 12, 0.14)",
    icon: FiTool,
  },
  UPSELL: {
    label: "Optional Add-On",
    color: "#2563EB",
    bgcolor: "rgba(37, 99, 235, 0.14)",
    icon: FiPlusCircle,
  },
};

const isSafeUrl = (url) =>
  typeof url === "string" && (url.startsWith("https://") || url.startsWith("http://"));

const parseTimestamp = (val) => {
  if (!val) return null;
  const num = Number(val);
  const d = new Date(Number.isNaN(num) ? val : num);
  return Number.isNaN(d.getTime()) ? null : d;
};

const formatMoney = (val) =>
  `$${(Number(val) || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const ChangeOrderProposalBubble = ({
  metadata,
  isMine,
  canCheckout,
  canPropose,
  onDeclineChangeOrder,
  onCancelChangeOrder,
}) => {
  const {
    price,
    checkoutUrl,
    status,
    expiresAt,
    changeOrderId,
    changeOrderType,
    title,
    description,
    evidencePhotos,
  } = metadata || {};

  const [previewUrl, setPreviewUrl] = useState(null);
  const [declineOpen, setDeclineOpen] = useState(false);
  const [declineReason, setDeclineReason] = useState("");
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState(null);

  const expiresDate = parseTimestamp(expiresAt);
  const isExpired = status === "pending" && expiresDate && expiresDate < new Date();
  const effectiveStatus = isExpired || status === "superseded" ? "expired" : status || "pending";
  const statusCfg = STATUS_CONFIG[effectiveStatus] || STATUS_CONFIG.pending;
  const StatusIcon = statusCfg.icon;

  const typeCfg = TYPE_CONFIG[changeOrderType] || TYPE_CONFIG.UPSELL;
  const TypeIcon = typeCfg.icon;

  const photos = Array.isArray(evidencePhotos) ? evidencePhotos.filter(Boolean) : [];
  const isActivePending = effectiveStatus === "pending";
  const showBuyerActions = Boolean(canCheckout && isActivePending && changeOrderId);
  const showRestorerActions = Boolean(canPropose && isActivePending && changeOrderId && onCancelChangeOrder);

  const handleDeclineSubmit = async () => {
    if (!onDeclineChangeOrder || !changeOrderId) return;
    setActionLoading(true);
    setActionError(null);
    try {
      await onDeclineChangeOrder(changeOrderId, declineReason);
      setDeclineOpen(false);
      setDeclineReason("");
    } catch (err) {
      setActionError(err?.message || "Failed to decline change order.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleCancelClick = async () => {
    if (!onCancelChangeOrder || !changeOrderId) return;
    setActionLoading(true);
    setActionError(null);
    try {
      await onCancelChangeOrder(changeOrderId);
    } catch (err) {
      setActionError(err?.message || "Failed to cancel change order.");
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <>
      <Box
        sx={{
          width: "100%",
          maxWidth: 340,
          borderRadius: 3,
          border: "1px solid",
          borderColor: isMine ? "rgba(0,0,0,0.15)" : "divider",
          bgcolor: isMine ? "rgba(255,209,0,0.12)" : "background.paper",
          overflow: "hidden",
        }}
      >
        <Box sx={{ px: 2, py: 1.75, display: "flex", flexDirection: "column", gap: 1 }}>
          {/* Top badges: type + status */}
          <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 0.75, flexWrap: "wrap" }}>
            <Chip
              size="small"
              icon={<TypeIcon size={12} color={typeCfg.color} />}
              label={typeCfg.label}
              sx={{
                height: 22,
                fontSize: "0.7rem",
                fontWeight: 700,
                bgcolor: typeCfg.bgcolor,
                color: typeCfg.color,
                "& .MuiChip-icon": { ml: 0.75 },
              }}
            />
            <Chip
              size="small"
              icon={<StatusIcon size={12} color={statusCfg.color} />}
              label={statusCfg.label}
              sx={{
                height: 22,
                fontSize: "0.7rem",
                fontWeight: 700,
                bgcolor: statusCfg.bgcolor,
                color: statusCfg.color,
                "& .MuiChip-icon": { ml: 0.75 },
              }}
            />
          </Box>

          {/* Title & Amount */}
          <Typography sx={{ fontWeight: 700, fontSize: "0.95rem", lineHeight: 1.25 }}>
            {title || "Supplemental Change Order"}
          </Typography>

          <Typography sx={{ fontWeight: 800, fontSize: "1.4rem", lineHeight: 1.1 }}>
            {formatMoney(price)}
          </Typography>

          {description && (
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ fontSize: "0.82rem", whiteSpace: "pre-wrap", wordBreak: "break-word" }}
            >
              {description}
            </Typography>
          )}

          {/* Evidence Photos */}
          {photos.length > 0 && (
            <Box sx={{ display: "flex", gap: 0.75, flexWrap: "wrap", mt: 0.25 }}>
              {photos.map((url, idx) => (
                <Box
                  key={`${url}-${idx}`}
                  component="img"
                  src={url}
                  alt={`Evidence ${idx + 1}`}
                  onClick={() => setPreviewUrl(url)}
                  sx={{
                    width: 60,
                    height: 60,
                    borderRadius: 1.5,
                    objectFit: "cover",
                    cursor: "pointer",
                    border: "1px solid",
                    borderColor: "divider",
                    transition: "opacity 0.15s",
                    "&:hover": { opacity: 0.85 },
                  }}
                />
              ))}
            </Box>
          )}

          {isActivePending && expiresDate && (
            <Typography variant="caption" color="text.secondary" sx={{ fontSize: "0.7rem" }}>
              Expires {expiresDate.toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
            </Typography>
          )}

          {actionError && !declineOpen && (
            <Alert severity="error" sx={{ py: 0.25, px: 1, fontSize: "0.75rem" }}>
              {actionError}
            </Alert>
          )}

          {/* Buyer View: anti-coercion notice + Approve & Pay / Decline */}
          {showBuyerActions && (
            <Box sx={{ display: "flex", flexDirection: "column", gap: 1, mt: 0.5 }}>
              <Box
                sx={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: 0.75,
                  p: 1,
                  borderRadius: 1.5,
                  bgcolor: "action.hover",
                }}
              >
                <FiShield size={14} style={{ flexShrink: 0, marginTop: 2 }} />
                <Typography variant="caption" color="text.secondary" sx={{ fontSize: "0.72rem", lineHeight: 1.35 }}>
                  Optional — you are never required to approve a change order. You can proceed with
                  the original scope or contact support if needed.
                </Typography>
              </Box>

              <Box sx={{ display: "flex", gap: 1 }}>
                {isSafeUrl(checkoutUrl) && (
                  <Button
                    href={checkoutUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    endIcon={<FiExternalLink size={14} />}
                    sx={{
                      flex: 1,
                      bgcolor: "#FFD100",
                      color: "#000",
                      fontWeight: 700,
                      fontSize: "0.8rem",
                      textTransform: "none",
                      borderRadius: 2,
                      py: 0.75,
                      "&:hover": { bgcolor: "#E6BC00" },
                    }}
                  >
                    Approve &amp; Pay
                  </Button>
                )}
                {onDeclineChangeOrder && (
                  <Button
                    variant="outlined"
                    color="error"
                    disabled={actionLoading}
                    onClick={() => {
                      setActionError(null);
                      setDeclineOpen(true);
                    }}
                    sx={{
                      fontWeight: 700,
                      fontSize: "0.8rem",
                      textTransform: "none",
                      borderRadius: 2,
                      py: 0.75,
                    }}
                  >
                    Decline
                  </Button>
                )}
              </Box>
            </Box>
          )}

          {/* Restorer View: Cancel Proposal */}
          {showRestorerActions && (
            <Button
              variant="outlined"
              color="inherit"
              size="small"
              fullWidth
              disabled={actionLoading}
              onClick={handleCancelClick}
              sx={{
                mt: 0.5,
                textTransform: "none",
                fontWeight: 700,
                fontSize: "0.78rem",
                borderRadius: 2,
                borderColor: "divider",
              }}
            >
              {actionLoading ? <CircularProgress size={14} /> : "Cancel Proposal"}
            </Button>
          )}
        </Box>
      </Box>

      {/* Decline Reason Dialog */}
      <Dialog
        open={declineOpen}
        onClose={() => {
          if (!actionLoading) setDeclineOpen(false);
        }}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle sx={{ fontWeight: 700 }}>Decline Change Order</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            You are declining <strong>{title || "this change order"}</strong> ({formatMoney(price)}).
            Your original order scope stays protected.
          </Typography>
          <TextField
            label="Reason (optional)"
            placeholder="e.g. Please continue with the original agreed repair"
            fullWidth
            multiline
            rows={2}
            value={declineReason}
            onChange={(e) => setDeclineReason(e.target.value)}
            disabled={actionLoading}
          />
          {actionError && (
            <Alert severity="error" sx={{ mt: 1.5 }}>
              {actionError}
            </Alert>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setDeclineOpen(false)} disabled={actionLoading}>
            Keep Open
          </Button>
          <Button
            variant="contained"
            color="error"
            onClick={handleDeclineSubmit}
            disabled={actionLoading}
            startIcon={actionLoading ? <CircularProgress size={14} color="inherit" /> : null}
            sx={{ textTransform: "none", fontWeight: 700 }}
          >
            {actionLoading ? "Declining..." : "Decline Proposal"}
          </Button>
        </DialogActions>
      </Dialog>

      <ImagePreviewDialog
        open={Boolean(previewUrl)}
        url={previewUrl}
        onClose={() => setPreviewUrl(null)}
      />
    </>
  );
};

export default ChangeOrderProposalBubble;
