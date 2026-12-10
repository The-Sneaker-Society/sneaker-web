import React, { useState } from "react";
import {
  Box,
  Typography,
  Paper,
  Chip,
  Button,
  Divider,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  CircularProgress,
  Tooltip,
} from "@mui/material";
import {
  FiTool,
  FiPlusCircle,
  FiExternalLink,
  FiClock,
  FiCheckCircle,
  FiXCircle,
  FiAlertCircle,
  FiRotateCcw,
  FiShield,
} from "react-icons/fi";
import { useMutation } from "@apollo/client";
import { format } from "date-fns";
import {
  DECLINE_CHANGE_ORDER,
  CANCEL_CHANGE_ORDER,
} from "../context/graphql/escrowMutations";
import {
  GET_CONTRACT_BY_ID,
  GET_CONTRACT_BY_ORDER_REF,
} from "../context/graphql/getContractDetails";
import ImagePreviewDialog from "./ImagePreviewDialog";

const money = (val) =>
  `$${(Number(val) || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const parseDate = (val) => {
  if (!val) return null;
  const num = Number(val);
  const d = new Date(Number.isNaN(num) ? val : num);
  return Number.isNaN(d.getTime()) ? null : d;
};

export const isLivePendingChangeOrder = (co) => {
  if (co?.status !== "PENDING") return false;
  if (!co.expiresAt) return true;
  const parsed = parseDate(co.expiresAt);
  return !parsed || parsed.getTime() > Date.now();
};

const formatDateTime = (val) => {
  const d = parseDate(val);
  if (!d) return "—";
  try {
    return format(d, "MMM d, yyyy · h:mm a");
  } catch {
    return "—";
  }
};

const isSafeUrl = (url) =>
  typeof url === "string" && (url.startsWith("https://") || url.startsWith("http://"));

const STATUS_STYLE = {
  PENDING: {
    color: "#D97706",
    bgcolor: "rgba(245, 158, 11, 0.14)",
    icon: FiClock,
  },
  PAID: {
    color: "#10B981",
    bgcolor: "rgba(16, 185, 129, 0.14)",
    icon: FiCheckCircle,
  },
  DECLINED: {
    color: "#EF4444",
    bgcolor: "rgba(239, 68, 68, 0.14)",
    icon: FiXCircle,
  },
  EXPIRED: {
    color: "#9CA3AF",
    bgcolor: "rgba(156, 163, 175, 0.16)",
    icon: FiAlertCircle,
  },
  CANCELED: {
    color: "#6B7280",
    bgcolor: "rgba(107, 114, 128, 0.14)",
    icon: FiAlertCircle,
  },
  REFUNDED: {
    color: "#8B5CF6",
    bgcolor: "rgba(139, 92, 246, 0.14)",
    icon: FiRotateCcw,
  },
};

const TYPE_STYLE = {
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

const ChangeOrdersSummaryCard = ({
  contract,
  role = "client", // "client" | "member" | "admin"
  onPreview,
  onUpdated,
  canPropose = false,
  onOpenPropose,
  pnl,
}) => {
  const [internalPreviewUrl, setInternalPreviewUrl] = useState(null);
  const [declineTarget, setDeclineTarget] = useState(null);
  const [declineReason, setDeclineReason] = useState("");
  const [actionError, setActionError] = useState(null);
  const [cancelingId, setCancelingId] = useState(null);

  const refetchQueries = [];
  if (contract?.orderRef) {
    refetchQueries.push({
      query: GET_CONTRACT_BY_ORDER_REF,
      variables: { orderRef: contract.orderRef },
    });
  }
  if (contract?.id) {
    refetchQueries.push({
      query: GET_CONTRACT_BY_ID,
      variables: { id: contract.id },
    });
  }

  const [declineMutation, { loading: declining }] = useMutation(DECLINE_CHANGE_ORDER, {
    refetchQueries,
    awaitRefetchQueries: true,
  });

  const [cancelMutation, { loading: canceling }] = useMutation(CANCEL_CHANGE_ORDER, {
    refetchQueries,
    awaitRefetchQueries: true,
  });

  if (!contract) return null;

  const changeOrders = Array.isArray(contract.changeOrders) ? contract.changeOrders : [];
  const hasPendingCO = changeOrders.some(isLivePendingChangeOrder);

  if (changeOrders.length === 0 && !canPropose) return null;

  const openPreview = (url) => {
    if (onPreview) onPreview(url);
    else setInternalPreviewUrl(url);
  };

  const handleDeclineConfirm = async () => {
    if (!declineTarget) return;
    setActionError(null);
    try {
      await declineMutation({
        variables: {
          contractId: contract.id,
          changeOrderId: declineTarget.id,
          reason: declineReason.trim() ? declineReason.trim() : null,
        },
      });
      setDeclineTarget(null);
      setDeclineReason("");
      await onUpdated?.();
    } catch (err) {
      setActionError(err?.message || "Failed to decline change order.");
    }
  };

  const handleCancelCO = async (coId) => {
    setActionError(null);
    setCancelingId(coId);
    try {
      await cancelMutation({
        variables: {
          contractId: contract.id,
          changeOrderId: coId,
        },
      });
      await onUpdated?.();
    } catch (err) {
      setActionError(err?.message || "Failed to cancel change order.");
    } finally {
      setCancelingId(null);
    }
  };

  // Financial breakdown calculations (no double-counting co.taxFee!)
  const settledCOs = changeOrders.filter(
    (co) => co.status === "PAID" || co.status === "REFUNDED"
  );
  const paidCOs = changeOrders.filter((co) => co.status === "PAID");

  const baseService = Number(contract.price ?? contract.proposedPrice ?? 0);
  const shippingFee = Number(contract.shippingFee || 0);
  const insuranceFee = Number(contract.insuranceFee || 0);
  const coTaxSum = settledCOs.reduce((sum, co) => sum + (Number(co.taxFee) || 0), 0);
  const baseTax = Math.max(0, (Number(contract.taxFee) || 0) - coTaxSum);

  const baseChargeTotal =
    contract.baseCapturedCents != null
      ? Number(contract.baseCapturedCents) / 100
      : baseService + shippingFee + insuranceFee + baseTax;

  const coChargeTotal = settledCOs.reduce((sum, co) => {
    if (co.capturedCents != null) return sum + Number(co.capturedCents) / 100;
    return sum + (Number(co.amount) || 0) + (Number(co.taxFee) || 0);
  }, 0);

  const combinedCollected = baseChargeTotal + coChargeTotal;

  const totalRefundedCents =
    (Number(contract.baseRefundedCents) || 0) +
    settledCOs.reduce((sum, co) => sum + (Number(co.refundedCents) || 0), 0);

  // Restorer payout breakdown (member & admin views)
  const supplementalServiceTotal =
    contract.supplementalServiceTotal != null
      ? Number(contract.supplementalServiceTotal)
      : paidCOs.reduce((sum, co) => sum + (Number(co.amount) || 0), 0);

  const totalPayout =
    contract.payoutAmount != null
      ? Number(contract.payoutAmount)
      : pnl?.payoutAmount != null
      ? Number(pnl.payoutAmount)
      : Math.round((baseService + supplementalServiceTotal) * 0.85 * 100) / 100;

  const totalPlatformFee =
    contract.platformFee != null
      ? Number(contract.platformFee)
      : Math.max(0, Math.round((baseService + supplementalServiceTotal - totalPayout) * 100) / 100);

  const showPaymentBreakdown = settledCOs.length > 0 || (role === "admin" && changeOrders.length > 0);
  const showPayoutBreakdown =
    (role === "member" || role === "admin") &&
    (paidCOs.length > 0 || supplementalServiceTotal > 0);

  return (
    <>
      <Paper variant="outlined" sx={{ p: 3, mb: 3, borderRadius: 2 }}>
        {/* Header */}
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 1.5,
            flexWrap: "wrap",
            mb: changeOrders.length > 0 || actionError ? 2 : 1,
          }}
        >
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <Typography variant="h6" fontWeight={700}>
              Change Orders &amp; Add-Ons
            </Typography>
            {changeOrders.length > 0 && (
              <Chip
                size="small"
                label={changeOrders.length}
                sx={{ fontWeight: 700, height: 22 }}
              />
            )}
          </Box>

          {canPropose && onOpenPropose && (
            <Tooltip
              title={
                hasPendingCO
                  ? "A change order is already pending payment. Wait for customer response or cancel it first."
                  : "Propose a scope expansion or optional add-on"
              }
            >
              <span>
                <Button
                  size="small"
                  variant="contained"
                  startIcon={<FiPlusCircle size={15} />}
                  disabled={hasPendingCO}
                  onClick={onOpenPropose}
                  sx={{
                    bgcolor: "#FFD100",
                    color: "#000",
                    fontWeight: 800,
                    textTransform: "none",
                    borderRadius: 2,
                    "&:hover": { bgcolor: "#E6BC00" },
                    "&:disabled": {
                      bgcolor: "action.disabledBackground",
                      color: "action.disabled",
                    },
                  }}
                >
                  Add Service
                </Button>
              </span>
            </Tooltip>
          )}
        </Box>

        {actionError && !declineTarget && (
          <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }}>
            {actionError}
          </Alert>
        )}

        {changeOrders.length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            No change orders or optional add-ons proposed yet. Found hidden damage during inspection
            or want to offer an optional extra (like replacement laces or waterproofing)? Propose one here.
          </Typography>
        ) : (
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
            {changeOrders.map((co) => {
              const typeCfg = TYPE_STYLE[co.type] || TYPE_STYLE.UPSELL;
              const TypeIcon = typeCfg.icon;
              const expiresDate = parseDate(co.expiresAt);
              const isExpiredPending =
                co.status === "PENDING" && expiresDate && expiresDate < new Date();
              const statusKey = co.status || "PENDING";
              const statusCfg = STATUS_STYLE[statusKey] || STATUS_STYLE.PENDING;
              const StatusIcon = statusCfg.icon;
              const photos = Array.isArray(co.evidencePhotos)
                ? co.evidencePhotos.filter(Boolean)
                : [];
              const isCancelingThis = canceling && cancelingId === co.id;

              return (
                <Paper
                  key={co.id}
                  variant="outlined"
                  sx={{
                    p: 2,
                    borderRadius: 2,
                    bgcolor: "action.hover",
                    borderColor:
                      co.status === "PENDING"
                        ? "rgba(245, 158, 11, 0.5)"
                        : co.status === "PAID"
                        ? "rgba(16, 185, 129, 0.4)"
                        : "divider",
                  }}
                >
                  {/* Top row: badges + amount */}
                  <Box
                    sx={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                      gap: 1.5,
                      flexWrap: "wrap",
                      mb: 1,
                    }}
                  >
                    <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, flexWrap: "wrap" }}>
                      <Chip
                        size="small"
                        icon={<TypeIcon size={12} color={typeCfg.color} />}
                        label={typeCfg.label}
                        sx={{
                          height: 22,
                          fontSize: "0.72rem",
                          fontWeight: 700,
                          bgcolor: typeCfg.bgcolor,
                          color: typeCfg.color,
                          "& .MuiChip-icon": { ml: 0.75 },
                        }}
                      />
                      <Chip
                        size="small"
                        icon={<StatusIcon size={12} color={statusCfg.color} />}
                        label={isExpiredPending ? `${statusKey} (EXPIRED)` : statusKey}
                        sx={{
                          height: 22,
                          fontSize: "0.72rem",
                          fontWeight: 800,
                          bgcolor: statusCfg.bgcolor,
                          color: statusCfg.color,
                          "& .MuiChip-icon": { ml: 0.75 },
                        }}
                      />
                    </Box>

                    <Box sx={{ textAlign: "right" }}>
                      <Typography variant="h6" fontWeight={800} lineHeight={1.1}>
                        {money(co.amount)}
                      </Typography>
                      {Number(co.taxFee) > 0 && (
                        <Typography variant="caption" color="text.secondary">
                          + {money(co.taxFee)} tax
                        </Typography>
                      )}
                    </Box>
                  </Box>

                  {/* Title & description */}
                  <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 0.5 }}>
                    {co.title || "Supplemental Change Order"}
                  </Typography>

                  {co.description && (
                    <Typography
                      variant="body2"
                      color="text.secondary"
                      sx={{ mb: 1.25, whiteSpace: "pre-wrap", wordBreak: "break-word" }}
                    >
                      {co.description}
                    </Typography>
                  )}

                  {/* Evidence photo thumbnails */}
                  {photos.length > 0 && (
                    <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mb: 1.25 }}>
                      {photos.map((url, idx) => (
                        <Box
                          key={`${co.id}-photo-${idx}`}
                          component="img"
                          src={url}
                          alt={`${co.title || "Change order"} photo ${idx + 1}`}
                          onClick={() => openPreview(url)}
                          sx={{
                            width: 72,
                            height: 72,
                            borderRadius: 1.5,
                            objectFit: "cover",
                            cursor: "pointer",
                            border: "1px solid",
                            borderColor: "divider",
                            "&:hover": { opacity: 0.85 },
                          }}
                        />
                      ))}
                    </Box>
                  )}

                  {/* Timestamps */}
                  <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap", mb: 0.5 }}>
                    <Typography variant="caption" color="text.secondary">
                      Proposed: <strong>{formatDateTime(co.proposedAt)}</strong>
                    </Typography>
                    {co.respondedAt && (
                      <Typography variant="caption" color="text.secondary">
                        Responded: <strong>{formatDateTime(co.respondedAt)}</strong>
                      </Typography>
                    )}
                    {co.status === "PENDING" && co.expiresAt && (
                      <Typography variant="caption" color="text.secondary">
                        Expires: <strong>{formatDateTime(co.expiresAt)}</strong>
                      </Typography>
                    )}
                  </Box>

                  {/* Decline reason */}
                  {co.declineReason && (
                    <Typography
                      variant="caption"
                      color="error.main"
                      sx={{ display: "block", mt: 0.5, fontStyle: "italic" }}
                    >
                      Decline reason: &ldquo;{co.declineReason}&rdquo;
                    </Typography>
                  )}

                  {/* Admin Stripe details */}
                  {role === "admin" && (co.stripePaymentIntentId || co.capturedCents != null || co.refundedCents > 0) && (
                    <Box
                      sx={{
                        mt: 1,
                        pt: 1,
                        borderTop: "1px dashed",
                        borderColor: "divider",
                        display: "flex",
                        gap: 2,
                        flexWrap: "wrap",
                      }}
                    >
                      {co.capturedCents != null && (
                        <Typography variant="caption" color="text.secondary">
                          Captured: <strong>{money(co.capturedCents / 100)}</strong>
                        </Typography>
                      )}
                      {Number(co.refundedCents) > 0 && (
                        <Typography variant="caption" color="warning.main">
                          Refunded: <strong>{money(co.refundedCents / 100)}</strong>
                        </Typography>
                      )}
                      {co.stripePaymentIntentId && (
                        <Typography variant="caption" color="text.secondary" sx={{ fontFamily: "monospace" }}>
                          PI: {co.stripePaymentIntentId}
                        </Typography>
                      )}
                      {Array.isArray(co.stripeRefundIds) && co.stripeRefundIds.length > 0 && (
                        <Typography variant="caption" color="text.secondary" sx={{ fontFamily: "monospace" }}>
                          Refunds: {co.stripeRefundIds.join(", ")}
                        </Typography>
                      )}
                    </Box>
                  )}

                  {/* Client actions on PENDING change orders */}
                  {role === "client" && co.status === "PENDING" && !isExpiredPending && (
                    <Box sx={{ mt: 1.5, pt: 1.5, borderTop: "1px solid", borderColor: "divider" }}>
                      <Box sx={{ display: "flex", alignItems: "flex-start", gap: 0.75, mb: 1.25 }}>
                        <FiShield size={14} style={{ flexShrink: 0, marginTop: 2 }} />
                        <Typography variant="caption" color="text.secondary">
                          Optional — you are never required to approve a change order. You can proceed with
                          the original scope or contact support if needed.
                        </Typography>
                      </Box>
                      <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
                        {isSafeUrl(co.checkoutUrl) && (
                          <Button
                            variant="contained"
                            size="small"
                            href={co.checkoutUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            endIcon={<FiExternalLink size={14} />}
                            sx={{
                              bgcolor: "#FFD100",
                              color: "#000",
                              fontWeight: 800,
                              textTransform: "none",
                              borderRadius: 2,
                              "&:hover": { bgcolor: "#E6BC00" },
                            }}
                          >
                            Approve &amp; Pay ({money(co.amount)})
                          </Button>
                        )}
                        <Button
                          variant="outlined"
                          color="error"
                          size="small"
                          disabled={declining}
                          onClick={() => {
                            setActionError(null);
                            setDeclineReason("");
                            setDeclineTarget(co);
                          }}
                          sx={{ textTransform: "none", fontWeight: 700, borderRadius: 2 }}
                        >
                          Decline
                        </Button>
                      </Box>
                    </Box>
                  )}

                  {/* Client hint when a SCOPE_EXPANSION was DECLINED */}
                  {role === "client" &&
                    co.type === "SCOPE_EXPANSION" &&
                    co.status === "DECLINED" && (
                      <Alert severity="info" sx={{ mt: 1.25, borderRadius: 1.5, py: 0.5 }}>
                        Declined scope expansion? You can continue with the original scope or use{" "}
                        <strong>Report an Issue</strong> below.
                      </Alert>
                    )}

                  {/* Restorer action: Cancel PENDING CO */}
                  {role === "member" && co.status === "PENDING" && (
                    <Box sx={{ mt: 1.5, pt: 1.25, borderTop: "1px solid", borderColor: "divider" }}>
                      <Button
                        variant="outlined"
                        color="inherit"
                        size="small"
                        disabled={canceling}
                        onClick={() => handleCancelCO(co.id)}
                        startIcon={isCancelingThis ? <CircularProgress size={14} /> : null}
                        sx={{ textTransform: "none", fontWeight: 700, borderRadius: 2 }}
                      >
                        {isCancelingThis ? "Canceling..." : "Cancel Proposal"}
                      </Button>
                    </Box>
                  )}
                </Paper>
              );
            })}
          </Box>
        )}

        {/* Unified Order Summary / Payment Breakdown */}
        {showPaymentBreakdown && (
          <Box sx={{ mt: 2.5, pt: 2, borderTop: "1px solid", borderColor: "divider" }}>
            <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 1.25 }}>
              Order Summary &amp; Payment Breakdown
            </Typography>
            <Box sx={{ p: 2, borderRadius: 2, bgcolor: "rgba(128, 128, 128, 0.05)" }}>
              {/* Charge #1: Base Order */}
              <Box sx={{ mb: 1.25 }}>
                <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                  <Typography variant="body2" fontWeight={700}>
                    Charge #1 — Original Order
                  </Typography>
                  <Typography variant="body2" fontWeight={700}>
                    {money(baseChargeTotal)}
                  </Typography>
                </Box>
                <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                  Base Service {money(baseService)}
                  {shippingFee > 0 ? ` · Shipping ${money(shippingFee)}` : ""}
                  {insuranceFee > 0 ? ` · Insurance ${money(insuranceFee)}` : ""}
                  {baseTax > 0 ? ` · Tax ${money(baseTax)}` : ""}
                </Typography>
                {Number(contract.baseRefundedCents) > 0 && (
                  <Typography variant="caption" color="warning.main" sx={{ display: "block" }}>
                    Refunded on Charge #1: {money(contract.baseRefundedCents / 100)}
                  </Typography>
                )}
              </Box>

              {/* Charges #2..N: Paid / Refunded Change Orders */}
              {settledCOs.map((co, idx) => {
                const coTotal =
                  co.capturedCents != null
                    ? Number(co.capturedCents) / 100
                    : (Number(co.amount) || 0) + (Number(co.taxFee) || 0);
                return (
                  <Box key={`charge-${co.id}`} sx={{ mb: 1.25 }}>
                    <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 1 }}>
                      <Typography variant="body2" fontWeight={700}>
                        Charge #{idx + 2} — {co.title || "Change Order"} ({co.status})
                      </Typography>
                      <Typography variant="body2" fontWeight={700} sx={{ whiteSpace: "nowrap" }}>
                        {money(coTotal)}
                      </Typography>
                    </Box>
                    <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                      Service {money(co.amount)}
                      {Number(co.taxFee) > 0 ? ` · Tax ${money(co.taxFee)}` : ""}
                    </Typography>
                    {Number(co.refundedCents) > 0 && (
                      <Typography variant="caption" color="warning.main" sx={{ display: "block" }}>
                        Refunded on Charge #{idx + 2}: {money(co.refundedCents / 100)}
                      </Typography>
                    )}
                  </Box>
                );
              })}

              <Divider sx={{ my: 1.25 }} />

              <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <Typography variant="subtitle2" fontWeight={800}>
                  Combined Total Collected
                </Typography>
                <Typography variant="subtitle1" fontWeight={800}>
                  {money(combinedCollected)}
                </Typography>
              </Box>

              {totalRefundedCents > 0 && (
                <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mt: 0.5 }}>
                  <Typography variant="caption" color="warning.main" fontWeight={700}>
                    Total Refunded Across Charges
                  </Typography>
                  <Typography variant="caption" color="warning.main" fontWeight={800}>
                    -{money(totalRefundedCents / 100)}
                  </Typography>
                </Box>
              )}
            </Box>
          </Box>
        )}

        {/* Restorer Payout Breakdown (member & admin views) */}
        {showPayoutBreakdown && (
          <Box sx={{ mt: 2, pt: 2, borderTop: "1px solid", borderColor: "divider" }}>
            <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 1 }}>
              {role === "admin" ? "Restorer Payout" : "Payout Summary"}
            </Typography>
            <Box sx={{ p: 2, borderRadius: 2, bgcolor: "rgba(16, 185, 129, 0.06)", border: "1px solid rgba(16, 185, 129, 0.25)" }}>
              <Box sx={{ display: "flex", justifyContent: "space-between", mb: 0.5 }}>
                <Typography variant="body2" color="text.secondary">
                  Base service
                </Typography>
                <Typography variant="body2" fontWeight={700}>
                  {money(baseService)}
                </Typography>
              </Box>
              <Box sx={{ display: "flex", justifyContent: "space-between", mb: 0.5 }}>
                <Typography variant="body2" color="text.secondary">
                  Added services{paidCOs.length > 0 ? ` (${paidCOs.length})` : ""}
                </Typography>
                <Typography variant="body2" fontWeight={700}>
                  +{money(supplementalServiceTotal)}
                </Typography>
              </Box>
              <Box sx={{ display: "flex", justifyContent: "space-between", mb: 0.75 }}>
                <Typography variant="body2" color="text.secondary">
                  Platform fee
                </Typography>
                <Typography variant="body2" color="text.secondary" fontWeight={500}>
                  −{money(totalPlatformFee)}
                </Typography>
              </Box>
              <Divider sx={{ my: 0.75 }} />
              <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <Typography variant="subtitle2" fontWeight={800}>
                  {contract.status === "COMPLETED" || contract.payoutStatus === "paid"
                    ? role === "admin"
                      ? "Restorer Payout"
                      : "Your Payout"
                    : role === "admin"
                    ? "Estimated Restorer Payout"
                    : "Estimated Payout"}
                </Typography>
                <Typography variant="subtitle1" fontWeight={800} color="success.main">
                  {money(totalPayout)}
                </Typography>
              </Box>
            </Box>
          </Box>
        )}
      </Paper>

      {/* Decline Dialog */}
      <Dialog
        open={Boolean(declineTarget)}
        onClose={() => {
          if (!declining) setDeclineTarget(null);
        }}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle sx={{ fontWeight: 700 }}>Decline Change Order</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            You are declining <strong>{declineTarget?.title || "this change order"}</strong> (
            {money(declineTarget?.amount)}). You are never required to approve a change order.
          </Typography>
          <TextField
            label="Reason (optional)"
            placeholder="e.g. Please proceed with the original agreed repair"
            fullWidth
            multiline
            rows={2}
            value={declineReason}
            onChange={(e) => setDeclineReason(e.target.value)}
            disabled={declining}
          />
          {actionError && (
            <Alert severity="error" sx={{ mt: 1.5 }}>
              {actionError}
            </Alert>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setDeclineTarget(null)} disabled={declining}>
            Keep Open
          </Button>
          <Button
            variant="contained"
            color="error"
            onClick={handleDeclineConfirm}
            disabled={declining}
            startIcon={declining ? <CircularProgress size={14} color="inherit" /> : null}
            sx={{ textTransform: "none", fontWeight: 700 }}
          >
            {declining ? "Declining..." : "Decline Proposal"}
          </Button>
        </DialogActions>
      </Dialog>

      {!onPreview && (
        <ImagePreviewDialog
          open={Boolean(internalPreviewUrl)}
          url={internalPreviewUrl}
          onClose={() => setInternalPreviewUrl(null)}
        />
      )}
    </>
  );
};

export default ChangeOrdersSummaryCard;
