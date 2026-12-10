import React, { useState } from "react";
import {
  Box,
  Typography,
  Paper,
  Button,
  Chip,
  CircularProgress,
  Alert,
  Divider,
  Avatar,
  Card,
  CardContent,
  IconButton,
  Grid2,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
} from "@mui/material";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation } from "@apollo/client";
import {
  GET_ADMIN_DISPUTE_DETAIL,
  GET_MEMBER_LEDGER_ENTRIES,
  MEMBER_OUTSTANDING_DEBT,
  WRITE_OFF_MEMBER_DEBT,
  GET_MEMBER_DEBT_STATUS,
  SET_MEMBER_DEBT_CAP_OVERRIDE,
  COMPLETE_RETURN_FOR_REFUND,
} from "./graphql";
import ContractPnLCard from "./ContractPnLCard";
import DisputeResolutionModal from "./DisputeResolutionModal";
import EvidenceStrip from "../../components/EvidenceStrip";
import ImagePreviewDialog from "../../components/ImagePreviewDialog";
import ChangeOrdersSummaryCard from "../../components/ChangeOrdersSummaryCard";
import Timeline from "../../components/Timeline";
import {
  FiArrowLeft,
  FiUser,
  FiTool,
  FiPackage,
  FiMessageSquare,
  FiXCircle,
  FiSliders,
  FiTruck,
  FiExternalLink,
} from "react-icons/fi";
import { format, formatDistanceToNow } from "date-fns";

const money = (val) => `$${Number(val || 0).toFixed(2)}`;

const formatDateTime = (value) => {
  if (!value) return "—";
  try {
    const d = new Date(Number(value) || value);
    if (Number.isNaN(d.getTime())) return "—";
    return format(d, "MMM d, yyyy · h:mm a");
  } catch {
    return "—";
  }
};

const toMillis = (value) => {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  const d = new Date(Number.isNaN(n) ? value : n);
  const t = d.getTime();
  return Number.isNaN(t) ? null : t;
};

// Pick the most recent DISPUTE_OPENED entry by date (ties -> later index wins).
const findLatestDisputeOpened = (timeline) => {
  let latest = null;
  let latestTime = -Infinity;
  (timeline || []).forEach((entry) => {
    if (entry?.event !== "DISPUTE_OPENED" && entry?.event !== "CHARGEBACK_OPENED") return;
    const t = toMillis(entry.date) ?? -Infinity;
    if (latest === null || t >= latestTime) {
      latest = entry;
      latestTime = t;
    }
  });
  return latest;
};

const LEDGER_STATUS_COLOR = {
  OUTSTANDING: "error",
  SETTLED: "success",
  WRITTEN_OFF: "default",
};

const AdminDisputeDetailPage = () => {
  const { orderRef } = useParams();
  const navigate = useNavigate();

  const [previewUrl, setPreviewUrl] = useState(null);
  const [decisionOpen, setDecisionOpen] = useState(false);

  const [writeOffEntry, setWriteOffEntry] = useState(null);
  const [writeOffReason, setWriteOffReason] = useState("");

  const [completeReturnOpen, setCompleteReturnOpen] = useState(false);

  const [capDialogOpen, setCapDialogOpen] = useState(false);
  const [capDollarsInput, setCapDollarsInput] = useState("");
  const [capValidationError, setCapValidationError] = useState(null);

  const { data, loading, error, refetch } = useQuery(GET_ADMIN_DISPUTE_DETAIL, {
    variables: { orderRef },
    fetchPolicy: "network-only",
  });

  const memberId = data?.adminDisputeDetail?.contract?.member?.id;

  const {
    data: ledgerData,
    loading: ledgerLoading,
    error: ledgerError,
    refetch: refetchLedger,
  } = useQuery(GET_MEMBER_LEDGER_ENTRIES, {
    variables: { memberId },
    skip: !memberId,
    fetchPolicy: "network-only",
  });

  const { data: debtData, refetch: refetchDebt } = useQuery(MEMBER_OUTSTANDING_DEBT, {
    variables: { memberId },
    skip: !memberId,
    fetchPolicy: "network-only",
  });

  const { data: debtStatusData, refetch: refetchDebtStatus } = useQuery(GET_MEMBER_DEBT_STATUS, {
    variables: { memberId },
    skip: !memberId,
    fetchPolicy: "network-only",
  });

  const [writeOffMemberDebt, { loading: writeOffLoading, error: writeOffError, reset: resetWriteOff }] =
    useMutation(WRITE_OFF_MEMBER_DEBT);

  const [
    completeReturnForRefund,
    { loading: completeReturnLoading, error: completeReturnError, reset: resetCompleteReturn },
  ] = useMutation(COMPLETE_RETURN_FOR_REFUND);

  const [
    setMemberDebtCapOverride,
    { loading: capOverrideLoading, error: capOverrideError, reset: resetCapOverride },
  ] = useMutation(SET_MEMBER_DEBT_CAP_OVERRIDE);

  const refetchAllMemberDebt = async () => {
    const tasks = [refetch()];
    if (memberId) {
      tasks.push(refetchLedger(), refetchDebt(), refetchDebtStatus());
    }
    await Promise.all(tasks);
  };

  const closeWriteOff = () => {
    if (writeOffLoading) return;
    setWriteOffEntry(null);
    setWriteOffReason("");
    resetWriteOff();
  };

  const handleWriteOff = async () => {
    if (!writeOffEntry) return;
    try {
      await writeOffMemberDebt({
        variables: {
          entryId: writeOffEntry.id,
          reason: writeOffReason.trim() || null,
        },
      });
      setWriteOffEntry(null);
      setWriteOffReason("");
      await refetchAllMemberDebt();
    } catch {
      // Error surfaced via writeOffError in the dialog.
    }
  };

  const closeCompleteReturn = () => {
    if (completeReturnLoading) return;
    setCompleteReturnOpen(false);
    resetCompleteReturn();
  };

  const handleCompleteReturn = async () => {
    const contractId = data?.adminDisputeDetail?.contract?.id;
    if (!contractId) return;
    try {
      await completeReturnForRefund({ variables: { contractId } });
      setCompleteReturnOpen(false);
      await refetchAllMemberDebt();
    } catch {
      // Error surfaced via completeReturnError in the dialog.
    }
  };

  const openCapDialog = () => {
    resetCapOverride();
    setCapValidationError(null);
    const currentStatus = debtStatusData?.memberDebtStatus;
    const currentCents = currentStatus?.capOverrideCents ?? currentStatus?.capCents ?? 5000;
    setCapDollarsInput((currentCents / 100).toFixed(2));
    setCapDialogOpen(true);
  };

  const closeCapDialog = () => {
    if (capOverrideLoading) return;
    setCapDialogOpen(false);
    setCapValidationError(null);
    resetCapOverride();
  };

  const handleSaveCapOverride = async () => {
    if (!memberId) return;
    const num = Number(capDollarsInput);
    if (capDollarsInput.trim() === "" || !Number.isFinite(num) || num < 0) {
      setCapValidationError("Enter a valid non-negative dollar amount.");
      return;
    }
    setCapValidationError(null);
    try {
      await setMemberDebtCapOverride({
        variables: {
          memberId,
          capCents: Math.round(num * 100),
        },
      });
      setCapDialogOpen(false);
      await refetchAllMemberDebt();
    } catch {
      // Error surfaced via capOverrideError in the dialog.
    }
  };

  const handleResetCapOverride = async () => {
    if (!memberId) return;
    setCapValidationError(null);
    try {
      await setMemberDebtCapOverride({
        variables: {
          memberId,
          capCents: null,
        },
      });
      setCapDialogOpen(false);
      await refetchAllMemberDebt();
    } catch {
      // Error surfaced via capOverrideError in the dialog.
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "60vh" }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error || !data?.adminDisputeDetail) {
    return (
      <Box m="20px">
        <Button startIcon={<FiArrowLeft />} onClick={() => navigate("/admin/disputes")} sx={{ mb: 2 }}>
          Back to Queue
        </Button>
        <Alert severity="error">
          Failed to load dispute details: {error?.message || "Contract not found"}
        </Alert>
      </Box>
    );
  }

  const { contract, chatMessages, pnl } = data.adminDisputeDetail;
  const isTerminal = contract.status === "COMPLETED" || contract.status === "CANCELED";
  const isUnderReview = contract.status === "UNDER_MANUAL_REVIEW";
  const isAwaitingReturn = contract.status === "AWAITING_RETURN_FOR_REFUND";
  const pendingResolution = contract.pendingResolution || null;

  const disputeOpenedEvent = findLatestDisputeOpened(contract.timeline);
  const ledgerEntries = ledgerData?.memberLedgerEntries || [];
  const totalOutstandingDebt = debtData?.memberOutstandingDebt;
  const debtStatus = debtStatusData?.memberDebtStatus || null;
  const effectiveCapCents = debtStatus?.capOverrideCents ?? debtStatus?.capCents ?? 5000;
  const hasCustomCap = debtStatus?.capOverrideCents != null;
  const disputeOpenedAt = disputeOpenedEvent?.date;
  let flaggedAge = "";
  if (disputeOpenedAt) {
    try {
      flaggedAge = formatDistanceToNow(new Date(Number(disputeOpenedAt) || disputeOpenedAt), {
        addSuffix: false,
      });
    } catch {
      flaggedAge = "";
    }
  }

  return (
    <Box sx={{ p: "20px", width: "100%", maxWidth: "100%", boxSizing: "border-box" }}>
      <Button
        startIcon={<FiArrowLeft />}
        onClick={() => navigate("/admin/disputes")}
        sx={{ fontWeight: 600, color: "text.primary", mb: 2 }}
      >
        Back to Dispute Queue
      </Button>

      {/* Top header bar: identity + dates + values */}
      <Paper variant="outlined" sx={{ p: 3, mb: 3, borderRadius: 2 }}>
        <Box>
          <Typography
            variant="caption"
            fontWeight={800}
            color="text.secondary"
            sx={{ letterSpacing: "0.12em" }}
          >
            ADJUDICATION HUB
          </Typography>
          <Typography variant="h5" fontWeight={700} sx={{ mt: 0.5 }}>
            Order {contract.orderRef || contract.id}
          </Typography>
        </Box>

        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          Created {formatDateTime(contract.createdAt)}
          {"   ·   "}
          Flagged {formatDateTime(disputeOpenedAt)}
          {flaggedAge ? ` (${flaggedAge} ago)` : ""}
        </Typography>

        <Grid2 container spacing={2} sx={{ mt: 2 }}>
          <Grid2 size={{ xs: 6, sm: 3 }}>
            <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: "action.hover" }}>
              <Typography variant="caption" color="text.secondary" fontWeight={700}>
                SERVICE
              </Typography>
              <Typography variant="h4" fontWeight={800} sx={{ mt: 0.5 }}>
                {money(
                  (contract.price ?? contract.proposedPrice ?? 0) +
                    (Number(contract.supplementalServiceTotal) || 0)
                )}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {Number(contract.supplementalServiceTotal) > 0
                  ? `base + ${money(contract.supplementalServiceTotal)} add-ons`
                  : "agreed price"}
              </Typography>
            </Box>
          </Grid2>
          <Grid2 size={{ xs: 6, sm: 3 }}>
            <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: "action.hover" }}>
              <Typography variant="caption" color="text.secondary" fontWeight={700}>
                DECLARED
              </Typography>
              <Typography variant="h4" fontWeight={800} sx={{ mt: 0.5 }}>
                {money(contract.declaredMarketValue)}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                at-risk value
              </Typography>
            </Box>
          </Grid2>
          <Grid2 size={{ xs: 6, sm: 3 }}>
            <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: "action.hover" }}>
              <Typography variant="caption" color="text.secondary" fontWeight={700}>
                PAYOUT
              </Typography>
              <Typography variant="h4" fontWeight={800} sx={{ mt: 0.5, textTransform: "capitalize" }}>
                {contract.payoutStatus || "pending"}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {money(pnl?.payoutAmount)} to release
              </Typography>
            </Box>
          </Grid2>
          <Grid2 size={{ xs: 6, sm: 3 }}>
            <Box
              sx={{
                p: 1.5,
                borderRadius: 2,
                height: "100%",
                boxSizing: "border-box",
                minWidth: 0,
                bgcolor: isUnderReview
                  ? "rgba(239, 68, 68, 0.08)"
                  : isAwaitingReturn
                  ? pendingResolution?.returnDeliveredAt
                    ? "rgba(16, 185, 129, 0.08)"
                    : "rgba(245, 158, 11, 0.08)"
                  : "action.hover",
                border: `1px solid ${
                  isUnderReview
                    ? "#EF4444"
                    : isAwaitingReturn
                    ? pendingResolution?.returnDeliveredAt
                      ? "#10B981"
                      : "#D97706"
                    : "transparent"
                }`,
              }}
            >
              <Typography variant="caption" color="text.secondary" fontWeight={700}>
                STATUS
              </Typography>
              <Typography
                variant="h4"
                fontWeight={800}
                sx={{
                  mt: 0.5,
                  fontSize: "1.05rem",
                  lineHeight: 1.25,
                  overflowWrap: "anywhere",
                  wordBreak: "break-word",
                  color: isUnderReview
                    ? "#EF4444"
                    : isAwaitingReturn
                    ? pendingResolution?.returnDeliveredAt
                      ? "#10B981"
                      : "#D97706"
                    : "#10B981",
                }}
              >
                {contract.status}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                contract state
              </Typography>
            </Box>
          </Grid2>
        </Grid2>
      </Paper>

      <Grid2 container spacing={3} sx={{ mt: 1 }}>
        {/* Left Column: Evidence Viewer & Communications */}
        <Grid2 size={{ xs: 12, lg: 7 }}>
          {/* Parties Overview Card */}
          <Paper variant="outlined" sx={{ p: 3, mb: 3, borderRadius: 2 }}>
            <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>
              Dispute Parties
            </Typography>
            <Grid2 container spacing={2}>
              <Grid2 size={{ xs: 12, sm: 6 }}>
                <Box sx={{ p: 2, borderRadius: 2, bgcolor: "action.hover", height: "100%", boxSizing: "border-box", minWidth: 0 }}>
                  <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mb: 1 }}>
                    <Avatar sx={{ bgcolor: "#3B82F6", width: 36, height: 36, flexShrink: 0 }}>
                      <FiUser size={18} />
                    </Avatar>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="subtitle2" fontWeight={800} sx={{ overflowWrap: "anywhere" }}>
                        {`${contract.client?.firstName || ""} ${contract.client?.lastName || ""}`.trim() || "Customer"}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        Client / Buyer
                      </Typography>
                    </Box>
                  </Box>
                  <Typography variant="body2" sx={{ fontSize: "0.85rem", overflowWrap: "anywhere", wordBreak: "break-word" }}>
                    Email: <strong>{contract.client?.email || "—"}</strong>
                  </Typography>
                  <Typography variant="body2" sx={{ fontSize: "0.85rem", overflowWrap: "anywhere" }}>
                    Phone: {contract.client?.phoneNumber || "—"}
                  </Typography>
                </Box>
              </Grid2>

              <Grid2 size={{ xs: 12, sm: 6 }}>
                <Box sx={{ p: 2, borderRadius: 2, bgcolor: "action.hover", height: "100%", boxSizing: "border-box", minWidth: 0 }}>
                  <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mb: 1 }}>
                    <Avatar sx={{ bgcolor: "#FFD100", color: "#000", width: 36, height: 36, flexShrink: 0 }}>
                      <FiTool size={18} />
                    </Avatar>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="subtitle2" fontWeight={800} sx={{ overflowWrap: "anywhere" }}>
                        {`${contract.member?.firstName || ""} ${contract.member?.lastName || ""}`.trim() || contract.member?.businessName || "Restorer"}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        Member / Restorer
                      </Typography>
                    </Box>
                  </Box>
                  <Typography variant="body2" sx={{ fontSize: "0.85rem", overflowWrap: "anywhere", wordBreak: "break-word" }}>
                    Email: <strong>{contract.member?.email || "—"}</strong>
                  </Typography>
                  <Typography variant="body2" sx={{ fontSize: "0.85rem", overflowWrap: "anywhere" }}>
                    Phone: {contract.member?.phoneNumber || "—"}
                  </Typography>
                </Box>
              </Grid2>
            </Grid2>
          </Paper>

          {/* Shoe & Repair Specs */}
          <Paper variant="outlined" sx={{ p: 3, mb: 3, borderRadius: 2 }}>
            <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>
              Shoe & Service Specifications
            </Typography>
            <Grid2 container spacing={2}>
              <Grid2 size={{ xs: 6, sm: 4 }}>
                <Typography variant="caption" color="text.secondary">Model</Typography>
                <Typography variant="body2" fontWeight={700}>{contract.shoeDetails?.model || "Standard"}</Typography>
              </Grid2>
              <Grid2 size={{ xs: 6, sm: 4 }}>
                <Typography variant="caption" color="text.secondary">Declared Value</Typography>
                <Typography variant="body2" fontWeight={700}>{money(contract.declaredMarketValue)}</Typography>
              </Grid2>
              <Grid2 size={{ xs: 6, sm: 4 }}>
                <Typography variant="caption" color="text.secondary">Service Agreed</Typography>
                <Typography variant="body2" fontWeight={700}>{money(contract.price ?? contract.proposedPrice ?? 0)}</Typography>
              </Grid2>
              <Grid2 size={{ xs: 6, sm: 4 }}>
                <Typography variant="caption" color="text.secondary">Size / Year</Typography>
                <Typography variant="body2">{contract.shoeDetails?.size || "—"} / {contract.shoeDetails?.year || "—"}</Typography>
              </Grid2>
              <Grid2 size={{ xs: 6, sm: 4 }}>
                <Typography variant="caption" color="text.secondary">Condition / Odor</Typography>
                <Typography variant="body2">{contract.shoeDetails?.soleCondition || "—"} (Odor: {contract.shoeDetails?.odorLevel || "—"})</Typography>
              </Grid2>
              <Grid2 size={{ xs: 6, sm: 4 }}>
                <Typography variant="caption" color="text.secondary">Return Target</Typography>
                <Typography variant="body2">{contract.shoeDetails?.returnTimeframe || "Standard"}</Typography>
              </Grid2>
            </Grid2>

            {contract.repairDetails?.clientNotes && (
              <Box sx={{ mt: 2, p: 1.5, bgcolor: "action.hover", borderRadius: 1.5 }}>
                <Typography variant="caption" fontWeight={700} color="text.secondary">
                  Customer Problem Description:
                </Typography>
                <Typography variant="body2">{contract.repairDetails.clientNotes}</Typography>
              </Box>
            )}
          </Paper>

          {/* Supplemental Change Orders & Unified Payment Breakdown */}
          <ChangeOrdersSummaryCard
            contract={contract}
            role="admin"
            onPreview={setPreviewUrl}
            pnl={pnl}
          />

          {/* Shared Photo Evidence Strip */}
          <EvidenceStrip contract={contract} onPreview={setPreviewUrl} />

          {/* Read-Only Chat Transcript */}
          <Paper variant="outlined" sx={{ p: 3, mb: 3, borderRadius: 2 }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 2 }}>
              <FiMessageSquare size={20} />
              <Typography variant="h6" fontWeight={700}>
                Chat Transcript ({chatMessages.length} messages)
              </Typography>
            </Box>

            {chatMessages.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                No chat messages recorded for this contract.
              </Typography>
            ) : (
              <Box
                sx={{
                  maxHeight: 400,
                  overflowY: "auto",
                  display: "flex",
                  flexDirection: "column",
                  gap: 1.5,
                  p: 1.5,
                  bgcolor: "action.hover",
                  borderRadius: 2,
                }}
              >
                {chatMessages.map((msg) => {
                  const isUserSender = msg.senderType === "USER";
                  return (
                    <Box
                      key={msg.id}
                      sx={{
                        alignSelf: isUserSender ? "flex-start" : "flex-end",
                        maxWidth: "80%",
                        bgcolor: isUserSender ? "background.paper" : "primary.main",
                        color: isUserSender ? "text.primary" : "primary.contrastText",
                        p: 1.5,
                        borderRadius: 2,
                        boxShadow: 1,
                      }}
                    >
                      <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 0.5 }}>
                        <Typography variant="caption" fontWeight={800}>
                          {isUserSender ? "Customer" : "Restorer"}
                        </Typography>
                        <Typography variant="caption" sx={{ opacity: 0.7 }}>
                          {msg.createdAt ? format(new Date(msg.createdAt), "MMM d, h:mm a") : ""}
                        </Typography>
                      </Box>
                      <Typography variant="body2" sx={{ wordBreak: "break-word" }}>
                        {msg.content}
                      </Typography>
                      {msg.type === "CHANGE_ORDER_PROPOSAL" ? (
                        <Box sx={{ mt: 1 }}>
                          <Chip
                            size="small"
                            label={`Change Order (${msg.metadata?.changeOrderType === "SCOPE_EXPANSION" ? "Scope Expansion" : "Add-On"}): ${msg.metadata?.title || "Untitled"} · ${money(msg.metadata?.price)} (${msg.metadata?.status || "sent"})`}
                            sx={{ fontWeight: 700, maxWidth: "100%" }}
                          />
                          {Array.isArray(msg.metadata?.evidencePhotos) &&
                            msg.metadata.evidencePhotos.length > 0 && (
                              <Box sx={{ display: "flex", gap: 0.75, flexWrap: "wrap", mt: 0.75 }}>
                                {msg.metadata.evidencePhotos.map((url, idx) => (
                                  <Box
                                    key={`${msg.id}-ev-${idx}`}
                                    component="img"
                                    src={url}
                                    alt={`Evidence ${idx + 1}`}
                                    onClick={() => setPreviewUrl(url)}
                                    sx={{
                                      width: 48,
                                      height: 48,
                                      borderRadius: 1,
                                      objectFit: "cover",
                                      cursor: "pointer",
                                      border: "1px solid rgba(255,255,255,0.25)",
                                    }}
                                  />
                                ))}
                              </Box>
                            )}
                        </Box>
                      ) : (
                        msg.metadata?.price != null && (
                          <Chip
                            size="small"
                            label={`Price Proposal: ${money(msg.metadata.price)} (${msg.metadata.status || "sent"})`}
                            sx={{ mt: 1, fontWeight: 700 }}
                          />
                        )
                      )}
                    </Box>
                  );
                })}
              </Box>
            )}
          </Paper>
        </Grid2>

        {/* Right Column: Economics, Tracking & Adjudication Actions */}
        <Grid2 size={{ xs: 12, lg: 5 }}>
          {/* Option B: Itemized Unit Economics & P&L Card */}
          <ContractPnLCard pnl={pnl} />

          {/* Awaiting Return for Refund Card OR Make Decision Card */}
          {isAwaitingReturn ? (
            <Paper
              variant="outlined"
              sx={{
                p: 3,
                mb: 3,
                borderRadius: 2,
                borderColor: pendingResolution?.returnDeliveredAt ? "#10B981" : "#D97706",
                bgcolor: pendingResolution?.returnDeliveredAt
                  ? "rgba(16, 185, 129, 0.04)"
                  : "rgba(245, 158, 11, 0.04)",
              }}
            >
              <Box
                sx={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 1,
                  mb: 2,
                }}
              >
                <Typography variant="h6" fontWeight={800}>
                  Awaiting Return for Refund
                </Typography>
                <Chip
                  size="small"
                  label={
                    pendingResolution?.returnDeliveredAt
                      ? "Return Delivered — Ready"
                      : "Awaiting Return Shipment"
                  }
                  sx={{
                    fontWeight: 700,
                    bgcolor: pendingResolution?.returnDeliveredAt
                      ? "rgba(16, 185, 129, 0.15)"
                      : "rgba(245, 158, 11, 0.15)",
                    color: pendingResolution?.returnDeliveredAt ? "#10B981" : "#D97706",
                  }}
                />
              </Box>

              {pendingResolution?.returnDeliveredAt ? (
                <Alert severity="success" sx={{ mb: 2, fontWeight: 600 }}>
                  Return shipment delivered! Ready to execute refund &amp; payout.
                  <Typography variant="caption" sx={{ display: "block", mt: 0.25 }}>
                    Delivered: {formatDateTime(pendingResolution.returnDeliveredAt)}
                  </Typography>
                </Alert>
              ) : (
                <Alert
                  severity={contract.outboundLabelStatus === "FAILED" ? "error" : "info"}
                  sx={{ mb: 2 }}
                >
                  {contract.outboundLabelStatus === "FAILED"
                    ? "The return label failed to generate. Retry it from the contract detail page before the restorer can ship."
                    : !contract.outboundLabelUrl
                      ? "The return label has not been generated yet. Funds remain frozen in escrow until it ships and delivery is confirmed."
                      : "Return shipment is still in transit. Funds remain frozen in escrow until outbound return tracking confirms delivery."}
                </Alert>
              )}

              <Box
                sx={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 1,
                  p: 1.5,
                  mb: 2,
                  borderRadius: 1.5,
                  bgcolor: "background.paper",
                  border: "1px solid",
                  borderColor: "divider",
                }}
              >
                <Box sx={{ display: "flex", justifyContent: "space-between" }}>
                  <Typography variant="body2" color="text.secondary">
                    Approved Customer Refund:
                  </Typography>
                  <Typography variant="body2" fontWeight={800} color="primary.main">
                    {money((pendingResolution?.refundCents || 0) / 100)}
                  </Typography>
                </Box>
                <Box sx={{ display: "flex", justifyContent: "space-between" }}>
                  <Typography variant="body2" color="text.secondary">
                    Approved Restorer Payout:
                  </Typography>
                  <Typography variant="body2" fontWeight={800}>
                    {money((pendingResolution?.payoutCents || 0) / 100)}
                  </Typography>
                </Box>
                <Box sx={{ display: "flex", justifyContent: "space-between" }}>
                  <Typography variant="body2" color="text.secondary">
                    Pending Account Bans:
                  </Typography>
                  <Typography variant="body2" fontWeight={600}>
                    {pendingResolution?.banUser && pendingResolution?.banMember
                      ? "Ban customer & restorer"
                      : pendingResolution?.banUser
                      ? "Ban customer"
                      : pendingResolution?.banMember
                      ? "Ban restorer"
                      : "None"}
                  </Typography>
                </Box>
                <Box sx={{ display: "flex", justifyContent: "space-between" }}>
                  <Typography variant="body2" color="text.secondary">
                    Approved At:
                  </Typography>
                  <Typography variant="body2">
                    {formatDateTime(pendingResolution?.approvedAt)}
                  </Typography>
                </Box>
                <Box sx={{ display: "flex", justifyContent: "space-between", gap: 1 }}>
                  <Typography variant="body2" color="text.secondary">
                    Return Tracking:
                  </Typography>
                  <Typography variant="body2" fontWeight={600} sx={{ textAlign: "right" }}>
                    {contract.outboundTracking?.trackingNumber
                      ? `${contract.outboundTracking?.carrier ? `${contract.outboundTracking.carrier} · ` : ""}${contract.outboundTracking.trackingNumber}`
                      : "Not recorded yet"}
                  </Typography>
                </Box>
                {pendingResolution?.reason && (
                  <Box sx={{ pt: 1, borderTop: "1px solid", borderColor: "divider" }}>
                    <Typography variant="caption" color="text.secondary" fontWeight={700}>
                      Approval Reason:
                    </Typography>
                    <Typography variant="body2" sx={{ fontStyle: "italic" }}>
                      {pendingResolution.reason}
                    </Typography>
                  </Box>
                )}
              </Box>

              <Button
                variant="contained"
                fullWidth
                color={pendingResolution?.returnDeliveredAt ? "success" : "warning"}
                onClick={() => {
                  resetCompleteReturn();
                  setCompleteReturnOpen(true);
                }}
                sx={{ py: 1.4, fontWeight: 800, textTransform: "none" }}
              >
                Complete Refund &amp; Payout
              </Button>
            </Paper>
          ) : (
            <Paper variant="outlined" sx={{ p: 3, mb: 3, borderRadius: 2 }}>
              <Typography variant="h6" fontWeight={700} sx={{ mb: 1 }}>
                Make Decision
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
                Review the evidence, then issue a binding resolution. Refunds move immediately through Stripe, payouts release, and the timeline updates.
              </Typography>

              {isTerminal ? (
                <Alert severity="success" sx={{ fontWeight: 600 }}>
                  This contract has already been resolved ({contract.status}). No further actions required.
                </Alert>
              ) : !isUnderReview ? (
                <Alert severity="info" sx={{ fontWeight: 600 }}>
                  This dispute was dismissed or resumed to {contract.status}. No decision is currently
                  pending.
                </Alert>
              ) : (
                <Button
                  variant="contained"
                  fullWidth
                  startIcon={<FiSliders />}
                  onClick={() => setDecisionOpen(true)}
                  sx={{
                    py: 1.4,
                    fontWeight: 800,
                    bgcolor: "#FFD100",
                    color: "#000",
                    "&:hover": { bgcolor: "#e6bd00" },
                  }}
                >
                  Make Decision
                </Button>
              )}
            </Paper>
          )}

          {/* Restorer Debt Ledger Card */}
          <Paper variant="outlined" sx={{ p: 3, mb: 3, borderRadius: 2 }}>
            <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 0.5 }}>
              <Typography variant="h6" fontWeight={700}>
                Restorer Debt Ledger
              </Typography>
              {memberId && (
                <Button
                  size="small"
                  variant="text"
                  onClick={openCapDialog}
                  sx={{ textTransform: "none", fontWeight: 700 }}
                >
                  Override Cap
                </Button>
              )}
            </Box>
            {!memberId ? (
              <Typography variant="body2" color="text.secondary">
                No restorer is attached to this contract.
              </Typography>
            ) : (
              <>
                <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", mb: 0.75 }}>
                  <Typography variant="body2" color="text.secondary">
                    Total outstanding debt
                  </Typography>
                  <Typography
                    variant="h6"
                    fontWeight={800}
                    color={Number(totalOutstandingDebt) > 0 ? "error.main" : "success.main"}
                  >
                    {money(totalOutstandingDebt)}
                  </Typography>
                </Box>

                <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 2 }}>
                  <Typography variant="caption" color="text.secondary">
                    Effective debt cap
                  </Typography>
                  <Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
                    <Typography variant="body2" fontWeight={700}>
                      {effectiveCapCents === 0 ? "Disabled (no cap)" : money(effectiveCapCents / 100)}
                    </Typography>
                    <Chip
                      size="small"
                      label={hasCustomCap ? "Custom Override" : "Default"}
                      variant="outlined"
                      color={hasCustomCap ? "info" : "default"}
                      sx={{ height: 20, fontSize: "0.68rem", fontWeight: 700 }}
                    />
                  </Box>
                </Box>

                {debtStatus?.isOverCap && (
                  <Alert
                    severity="warning"
                    sx={{ mb: 2 }}
                    action={
                      <Button
                        color="inherit"
                        size="small"
                        onClick={openCapDialog}
                        sx={{ fontWeight: 800, textTransform: "none", whiteSpace: "nowrap" }}
                      >
                        Override Cap
                      </Button>
                    }
                  >
                    Restorer has reached their debt cap — new contracts are paused until debt is
                    settled/forgiven or cap is overridden.
                  </Alert>
                )}

                {ledgerLoading && !ledgerData ? (
                  <Box sx={{ display: "flex", justifyContent: "center", py: 2 }}>
                    <CircularProgress size={22} />
                  </Box>
                ) : ledgerError ? (
                  <Alert severity="error">Failed to load ledger: {ledgerError.message}</Alert>
                ) : ledgerEntries.length === 0 ? (
                  <Typography variant="body2" color="text.secondary">
                    No ledger entries for this restorer.
                  </Typography>
                ) : (
                  <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
                    {ledgerEntries.map((entry) => {
                      const remainingCents = Math.max(
                        0,
                        (entry.amountCents || 0) - (entry.settledCents || 0)
                      );
                      return (
                        <Paper key={entry.id} variant="outlined" sx={{ p: 1.5, borderRadius: 1.5 }}>
                          <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 1 }}>
                            <Box sx={{ minWidth: 0 }}>
                              <Typography variant="body2" fontWeight={700} noWrap>
                                {entry.orderRef || "—"} · {String(entry.type || "").replace(/_/g, " ")}
                              </Typography>
                              <Typography variant="caption" color="text.secondary">
                                {formatDateTime(entry.createdAt)}
                              </Typography>
                            </Box>
                            <Chip
                              size="small"
                              label={String(entry.status || "").replace(/_/g, " ")}
                              color={LEDGER_STATUS_COLOR[entry.status] || "default"}
                              variant={entry.status === "OUTSTANDING" ? "filled" : "outlined"}
                              sx={{ fontWeight: 700 }}
                            />
                          </Box>
                          <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap", mt: 1 }}>
                            <Typography variant="caption">
                              Total: <strong>{money((entry.amountCents || 0) / 100)}</strong>
                            </Typography>
                            <Typography variant="caption">
                              Settled: <strong>{money((entry.settledCents || 0) / 100)}</strong>
                            </Typography>
                            <Typography variant="caption">
                              Remaining: <strong>{money(remainingCents / 100)}</strong>
                            </Typography>
                          </Box>
                          {entry.reason && (
                            <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.5 }}>
                              {entry.reason}
                            </Typography>
                          )}
                          {entry.status === "OUTSTANDING" && (
                            <Button
                              size="small"
                              variant="outlined"
                              color="warning"
                              onClick={() => {
                                resetWriteOff();
                                setWriteOffReason("");
                                setWriteOffEntry(entry);
                              }}
                              sx={{ mt: 1, textTransform: "none", fontWeight: 700 }}
                            >
                              Write Off / Forgive
                            </Button>
                          )}
                        </Paper>
                      );
                    })}
                  </Box>
                )}
              </>
            )}
          </Paper>

          {/* Logistics & Tracking Card */}
          <Paper variant="outlined" sx={{ p: 3, mb: 3, borderRadius: 2 }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 2 }}>
              <FiTruck size={20} />
              <Typography variant="h6" fontWeight={700}>
                Logistics & Carrier Custody
              </Typography>
            </Box>

            <Box sx={{ mb: 2 }}>
              <Typography variant="caption" color="text.secondary" fontWeight={700}>
                INBOUND LEG (Customer → Restorer)
              </Typography>
              <Typography variant="body2" fontWeight={600}>
                Carrier: {contract.inboundTracking?.carrier || "Shippo / USPS"}
              </Typography>
              <Typography variant="body2">
                Tracking: {contract.inboundTracking?.trackingNumber || "—"}
              </Typography>
              {contract.inboundLabelUrl && (
                <Button
                  size="small"
                  startIcon={<FiExternalLink />}
                  href={contract.inboundLabelUrl}
                  target="_blank"
                  sx={{ mt: 0.5, textTransform: "none" }}
                >
                  View Inbound PDF Label
                </Button>
              )}
            </Box>

            <Divider sx={{ my: 1.5 }} />

            <Box>
              <Typography variant="caption" color="text.secondary" fontWeight={700}>
                OUTBOUND LEG (Restorer → Customer)
              </Typography>
              <Typography variant="body2" fontWeight={600}>
                Carrier: {contract.outboundTracking?.carrier || "Shippo / USPS"}
              </Typography>
              <Typography variant="body2">
                Tracking: {contract.outboundTracking?.trackingNumber || "—"}
              </Typography>
              {contract.outboundLabelUrl && (
                <Button
                  size="small"
                  startIcon={<FiExternalLink />}
                  href={contract.outboundLabelUrl}
                  target="_blank"
                  sx={{ mt: 0.5, textTransform: "none" }}
                >
                  View Outbound PDF Label
                </Button>
              )}
            </Box>
          </Paper>

          {/* Timeline Audit History */}
          <Paper variant="outlined" sx={{ p: 3, borderRadius: 2 }}>
            <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>
              Timeline Audit Trail
            </Typography>
            <Timeline events={contract.timeline || []} />
          </Paper>
        </Grid2>
      </Grid2>

      {/* Decision Modal */}
      {decisionOpen && (
        <DisputeResolutionModal
          open={decisionOpen}
          onClose={() => setDecisionOpen(false)}
          contract={contract}
          pnl={pnl}
          onSuccess={() => {
            refetchAllMemberDebt();
          }}
        />
      )}

      {/* Complete Return for Refund Confirmation Dialog */}
      <Dialog
        open={completeReturnOpen}
        onClose={closeCompleteReturn}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle sx={{ fontWeight: 800 }}>Complete Refund &amp; Payout</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Execute the approved settlement for Order <strong>{contract.orderRef || contract.id}</strong>:
            refund <strong>{money((pendingResolution?.refundCents || 0) / 100)}</strong> to customer
            and release <strong>{money((pendingResolution?.payoutCents || 0) / 100)}</strong> to
            restorer.
          </Typography>
          {!pendingResolution?.returnDeliveredAt && (
            <Alert severity="warning" sx={{ mb: 2 }}>
              Carrier tracking has not recorded return delivery yet. Only proceed if you have
              independently verified the customer received the returned shoes.
            </Alert>
          )}
          {completeReturnError && (
            <Alert severity="error" sx={{ mt: 1 }}>
              {completeReturnError.message}
            </Alert>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={closeCompleteReturn} disabled={completeReturnLoading}>
            Cancel
          </Button>
          <Button
            variant="contained"
            color={pendingResolution?.returnDeliveredAt ? "success" : "warning"}
            onClick={handleCompleteReturn}
            disabled={completeReturnLoading}
            startIcon={
              completeReturnLoading ? <CircularProgress size={16} color="inherit" /> : null
            }
            sx={{ fontWeight: 700, textTransform: "none" }}
          >
            {completeReturnLoading ? "Executing…" : "Confirm & Execute"}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Override Debt Cap Dialog */}
      <Dialog open={capDialogOpen} onClose={closeCapDialog} fullWidth maxWidth="xs">
        <DialogTitle sx={{ fontWeight: 800 }}>Override Restorer Debt Cap</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Set a custom debt cap for this restorer, or reset to the platform default.
            Current outstanding debt: <strong>{money(totalOutstandingDebt)}</strong>.
          </Typography>
          <TextField
            label="Custom Debt Cap ($)"
            type="number"
            fullWidth
            size="small"
            value={capDollarsInput}
            onChange={(e) => {
              setCapDollarsInput(e.target.value);
              setCapValidationError(null);
            }}
            disabled={capOverrideLoading}
            inputProps={{ min: 0, step: "0.01" }}
            helperText="Enter 0 to disable debt-cap enforcement for this restorer, or enter a custom dollar cap."
          />
          {capValidationError && (
            <Alert severity="warning" sx={{ mt: 2 }}>
              {capValidationError}
            </Alert>
          )}
          {capOverrideError && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {capOverrideError.message}
            </Alert>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2, justifyContent: "space-between" }}>
          <Button
            color="inherit"
            onClick={handleResetCapOverride}
            disabled={capOverrideLoading}
            sx={{ textTransform: "none", fontWeight: 700 }}
          >
            Reset to default
          </Button>
          <Box sx={{ display: "flex", gap: 1 }}>
            <Button onClick={closeCapDialog} disabled={capOverrideLoading}>
              Cancel
            </Button>
            <Button
              variant="contained"
              onClick={handleSaveCapOverride}
              disabled={capOverrideLoading}
              startIcon={capOverrideLoading ? <CircularProgress size={16} color="inherit" /> : null}
              sx={{ fontWeight: 700, textTransform: "none" }}
            >
              {capOverrideLoading ? "Saving…" : "Save Cap"}
            </Button>
          </Box>
        </DialogActions>
      </Dialog>

      {/* Write-off Dialog */}
      <Dialog open={Boolean(writeOffEntry)} onClose={closeWriteOff} fullWidth maxWidth="xs">
        <DialogTitle sx={{ fontWeight: 800 }}>Write Off / Forgive Debt</DialogTitle>
        <DialogContent>
          {writeOffEntry && (
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              Forgive the remaining{" "}
              {money(
                Math.max(0, (writeOffEntry.amountCents || 0) - (writeOffEntry.settledCents || 0)) / 100
              )}{" "}
              on {writeOffEntry.orderRef || "this entry"}. This will be recorded on the timeline.
            </Typography>
          )}
          <TextField
            label="Memo (optional)"
            placeholder="e.g. First-offense goodwill waiver"
            fullWidth
            multiline
            rows={2}
            value={writeOffReason}
            onChange={(e) => setWriteOffReason(e.target.value)}
            disabled={writeOffLoading}
          />
          {writeOffError && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {writeOffError.message}
            </Alert>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={closeWriteOff} disabled={writeOffLoading}>
            Cancel
          </Button>
          <Button
            variant="contained"
            color="warning"
            onClick={handleWriteOff}
            disabled={writeOffLoading}
            startIcon={writeOffLoading ? <CircularProgress size={16} color="inherit" /> : null}
          >
            {writeOffLoading ? "Writing off…" : "Confirm Write-Off"}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Image Zoom Preview */}
      <ImagePreviewDialog
        open={Boolean(previewUrl)}
        url={previewUrl}
        onClose={() => setPreviewUrl(null)}
      />
    </Box>
  );
};

export default AdminDisputeDetailPage;
