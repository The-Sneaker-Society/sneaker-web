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
  Grid2,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
} from "@mui/material";
import { useParams, useNavigate } from "react-router-dom";
import { useMutation, useQuery } from "@apollo/client";
import { GET_ADMIN_CONTRACT_DETAIL, RETRY_OUTBOUND_LABEL, UPDATE_CONTRACT_RETURN_ADDRESS } from "./graphql";
import ContractPnLCard from "./ContractPnLCard";
import EvidenceStrip from "../../components/EvidenceStrip";
import ImagePreviewDialog from "../../components/ImagePreviewDialog";
import ChangeOrdersSummaryCard from "../../components/ChangeOrdersSummaryCard";
import Timeline from "../../components/Timeline";
import Header from "../../components/Header";
import {
  FiArrowLeft,
  FiUser,
  FiTool,
  FiTruck,
  FiExternalLink,
  FiAlertTriangle,
  FiRefreshCw,
  FiEdit3,
} from "react-icons/fi";

const money = (val) => `$${Number(val || 0).toFixed(2)}`;

const EMPTY_RETURN_SHIP_TO = {
  name: "",
  street1: "",
  street2: "",
  city: "",
  state: "",
  zip: "",
  country: "US",
  phone: "",
  email: "",
};

const RETURN_LABEL_STATUS = {
  NONE: { label: "Not generated", color: "default" },
  PURCHASING: { label: "Purchasing…", color: "info" },
  READY: { label: "Ready", color: "success" },
  FAILED: { label: "Failed — retry needed", color: "error" },
};

const addressLines = (address) => {
  if (!address) return [];
  return [
    address.name,
    address.street1,
    address.street2,
    [address.city, address.state, address.zip].filter(Boolean).join(", "),
    address.country,
    address.phone,
    address.email,
  ].filter(Boolean);
};

const ReturnLabelAdminCard = ({ contract, queryOrderRef }) => {
  const refetchOrderRef = queryOrderRef || contract?.orderRef;
  const [retryLabel, { loading: retrying }] = useMutation(RETRY_OUTBOUND_LABEL, {
    refetchQueries: refetchOrderRef
      ? [{ query: GET_ADMIN_CONTRACT_DETAIL, variables: { orderRef: refetchOrderRef } }]
      : [],
  });
  const [saveAddress, { loading: saving }] = useMutation(UPDATE_CONTRACT_RETURN_ADDRESS, {
    refetchQueries: refetchOrderRef
      ? [{ query: GET_ADMIN_CONTRACT_DETAIL, variables: { orderRef: refetchOrderRef } }]
      : [],
  });
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(EMPTY_RETURN_SHIP_TO);
  const [errorMsg, setErrorMsg] = useState(null);

  const labelMinted = Boolean(
    contract.outboundLabelUrl ||
      contract.outboundTransactionId ||
      contract.outboundShipmentId
  );
  const labelPurchasing = contract.outboundLabelStatus === "PURCHASING";
  const addressLocked =
    labelMinted ||
    labelPurchasing ||
    ["RETURN_SHIPPED", "DELIVERED_TO_USER", "COMPLETED", "CANCELED"].includes(contract.status);
  const canRetry =
    !labelMinted &&
    ["READY_FOR_RETURN", "RETURN_SHIPPED", "AWAITING_RETURN_FOR_REFUND"].includes(
      contract.status
    );
  const statusMeta = RETURN_LABEL_STATUS[contract.outboundLabelStatus] || RETURN_LABEL_STATUS.NONE;
  const address = contract.returnShipTo;
  const lines = addressLines(address);

  const openEditor = () => {
    setDraft({ ...EMPTY_RETURN_SHIP_TO, ...(address || {}), country: address?.country || "US" });
    setErrorMsg(null);
    setOpen(true);
  };

  const handleRetry = async () => {
    setErrorMsg(null);
    try {
      await retryLabel({ variables: { contractId: contract.id } });
    } catch (err) {
      setErrorMsg(err.message || "Failed to generate return label.");
    }
  };

  const handleSave = async () => {
    setErrorMsg(null);
    try {
      await saveAddress({
        variables: {
          contractId: contract.id,
          data: {
            name: draft.name?.trim() || null,
            street1: draft.street1?.trim(),
            street2: draft.street2?.trim() || null,
            city: draft.city?.trim(),
            state: draft.state?.trim(),
            zip: draft.zip?.trim(),
            country: draft.country?.trim() || "US",
            phone: draft.phone?.trim() || null,
            email: draft.email?.trim() || null,
          },
        },
      });
      setOpen(false);
    } catch (err) {
      setErrorMsg(err.message || "Failed to save return address.");
    }
  };

  return (
    <Paper variant="outlined" sx={{ p: 3, mb: 3, borderRadius: 2 }}>
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2, mb: 2, flexWrap: "wrap" }}>
        <Box>
          <Typography variant="h6" fontWeight={700}>Return Label & Destination</Typography>
          <Typography variant="caption" color="text.secondary">
            The return label is minted when the restorer marks work complete.
          </Typography>
        </Box>
        <Chip size="small" label={statusMeta.label} color={statusMeta.color} sx={{ fontWeight: 700 }} />
      </Box>

      {contract.outboundLabelError && contract.outboundLabelStatus === "FAILED" && (
        <Alert severity="error" sx={{ mb: 2 }}>{contract.outboundLabelError}</Alert>
      )}
      {errorMsg && <Alert severity="error" sx={{ mb: 2 }}>{errorMsg}</Alert>}

      <Grid2 container spacing={2}>
        <Grid2 size={{ xs: 12, md: 7 }}>
          <Typography variant="caption" color="text.secondary" fontWeight={700}>RETURN SHIP-TO</Typography>
          {lines.length > 0 ? (
            lines.map((line, idx) => (
              <Typography key={idx} variant="body2" sx={{ overflowWrap: "anywhere" }}>{line}</Typography>
            ))
          ) : (
            <Typography variant="body2" color="text.secondary">
              Not set — the client&apos;s live profile address will be used.
            </Typography>
          )}
          <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1 }}>
            {labelMinted
              ? "Locked after the return label is minted."
              : labelPurchasing
                ? "Locked while the return label is being generated."
                : addressLocked
                  ? "Locked because this contract is no longer eligible for return address changes."
                  : "Admin override available until the label is minted."}
          </Typography>
        </Grid2>
        <Grid2 size={{ xs: 12, md: 5 }} sx={{ display: "flex", gap: 1, alignItems: "flex-start", justifyContent: { xs: "flex-start", md: "flex-end" } }}>
          <Button
            size="small"
            variant="outlined"
            startIcon={<FiEdit3 size={14} />}
            disabled={addressLocked}
            onClick={openEditor}
            sx={{ textTransform: "none", fontWeight: 700 }}
          >
            Edit return address
          </Button>
          <Button
            size="small"
            variant="contained"
            startIcon={retrying ? <CircularProgress size={14} color="inherit" /> : <FiRefreshCw size={14} />}
            disabled={!canRetry || retrying || contract.outboundLabelStatus === "PURCHASING"}
            onClick={handleRetry}
            sx={{ textTransform: "none", fontWeight: 700, bgcolor: "#FFD100", color: "#000", "&:hover": { bgcolor: "#E6BC00" } }}
          >
            {labelMinted ? "Label ready" : "Retry return label"}
          </Button>
        </Grid2>
      </Grid2>

      <Dialog open={open} onClose={saving ? undefined : () => setOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Edit return address</DialogTitle>
        <DialogContent>
          {errorMsg && <Alert severity="error" sx={{ mb: 2 }}>{errorMsg}</Alert>}
          <Grid2 container spacing={2} sx={{ mt: 0 }}>
            {[
              ["name", "Name / business", false],
              ["street1", "Street address", true],
              ["street2", "Apt / suite", false],
              ["city", "City", true],
              ["state", "State", true],
              ["zip", "ZIP", true],
              ["country", "Country", false],
              ["phone", "Phone", false],
              ["email", "Email", false],
            ].map(([field, label, required]) => (
              <Grid2 key={field} size={{ xs: 12, sm: field === "street1" ? 12 : 6 }}>
                <TextField
                  fullWidth
                  size="small"
                  label={label}
                  required={required}
                  value={draft[field] || ""}
                  onChange={(e) => setDraft((prev) => ({ ...prev, [field]: e.target.value }))}
                />
              </Grid2>
            ))}
          </Grid2>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setOpen(false)} disabled={saving}>Cancel</Button>
          <Button
            variant="contained"
            onClick={handleSave}
            disabled={
              saving ||
              !draft.street1?.trim() ||
              !draft.city?.trim() ||
              !draft.state?.trim() ||
              !draft.zip?.trim()
            }
            sx={{ bgcolor: "#FFD100", color: "#000", fontWeight: 700, "&:hover": { bgcolor: "#E6BC00" } }}
          >
            {saving ? "Saving…" : "Save address"}
          </Button>
        </DialogActions>
      </Dialog>
    </Paper>
  );
};

const AdminContractDetailPage = () => {
  const { orderRef } = useParams();
  const navigate = useNavigate();
  const [previewUrl, setPreviewUrl] = useState(null);

  const { data, loading, error } = useQuery(GET_ADMIN_CONTRACT_DETAIL, {
    variables: { orderRef },
    fetchPolicy: "network-only",
  });

  if (loading) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "60vh" }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error || !data?.contractByOrderRef) {
    return (
      <Box m="20px">
        <Button startIcon={<FiArrowLeft />} onClick={() => navigate("/admin/contracts")} sx={{ mb: 2 }}>
          Back to Contracts
        </Button>
        <Alert severity="error">
          Failed to load contract: {error?.message || "Contract not found"}
        </Alert>
      </Box>
    );
  }

  const contract = data.contractByOrderRef;
  const pnl = contract.pnl;
  const isDisputed =
    contract.status === "UNDER_MANUAL_REVIEW" ||
    contract.status === "AWAITING_RETURN_FOR_REFUND";

  return (
    <Box sx={{ p: "20px", width: "100%", maxWidth: "100%", boxSizing: "border-box" }}>
      {/* Top Header & Breadcrumb */}
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mb: 2 }}>
        <Button
          startIcon={<FiArrowLeft />}
          onClick={() => navigate("/admin/contracts")}
          sx={{ fontWeight: 600, color: "text.primary" }}
        >
          Back to All Contracts
        </Button>
        <Box sx={{ display: "flex", gap: 1, alignItems: "center" }}>
          <Chip
            label={contract.status}
            sx={{
              fontWeight: 800,
              bgcolor: contract.status === "COMPLETED"
                ? "rgba(16, 185, 129, 0.15)"
                : isDisputed
                ? "rgba(239, 68, 68, 0.15)"
                : "rgba(59, 130, 246, 0.15)",
              color: contract.status === "COMPLETED"
                ? "#10B981"
                : isDisputed
                ? "#EF4444"
                : "#3B82F6",
            }}
          />
          <Chip
            label={`Payout: ${contract.payoutStatus || "pending"}`}
            variant="outlined"
            sx={{ fontWeight: 700 }}
          />
        </Box>
      </Box>

      {isDisputed && (
        <Alert
          severity="error"
          icon={<FiAlertTriangle size={20} />}
          action={
            <Button
              color="inherit"
              size="small"
              onClick={() => navigate(`/admin/disputes/${contract.orderRef || contract.id}`)}
              sx={{ fontWeight: 700 }}
            >
              Open Dispute Hub →
            </Button>
          }
          sx={{ mb: 3 }}
        >
          This contract is currently under dispute and frozen for manual review.
        </Alert>
      )}

      <Header
        title={`Contract & P&L Audit: ${contract.orderRef || contract.id}`}
        subtitle="Itemized revenue, restorer payouts, shipping/insurance margins, and fulfillment evidence"
      />

      <ReturnLabelAdminCard contract={contract} queryOrderRef={orderRef} />

      <Grid2 container spacing={3} sx={{ mt: 1 }}>
        {/* Left Column: Specs, Parties & Photo Evidence */}
        <Grid2 size={{ xs: 12, lg: 7 }}>
          {/* Parties Card */}
          <Paper variant="outlined" sx={{ p: 3, mb: 3, borderRadius: 2 }}>
            <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>
              Contract Parties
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

          {/* Shoe Specifications */}
          <Paper variant="outlined" sx={{ p: 3, mb: 3, borderRadius: 2 }}>
            <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>
              Shoe Specifications
            </Typography>
            <Grid2 container spacing={2}>
              <Grid2 size={{ xs: 6, sm: 4 }}>
                <Typography variant="caption" color="text.secondary">Brand & Model</Typography>
                <Typography variant="body2" fontWeight={700}>
                  {[contract.shoeDetails?.brand, contract.shoeDetails?.model].filter(Boolean).join(" ") || "Custom Repair"}
                </Typography>
              </Grid2>
              <Grid2 size={{ xs: 6, sm: 4 }}>
                <Typography variant="caption" color="text.secondary">Declared Market Value</Typography>
                <Typography variant="body2" fontWeight={700}>{money(contract.declaredMarketValue)}</Typography>
              </Grid2>
              <Grid2 size={{ xs: 6, sm: 4 }}>
                <Typography variant="caption" color="text.secondary">Service Agreed Price</Typography>
                <Typography variant="body2" fontWeight={700}>{money(contract.price ?? contract.proposedPrice ?? 0)}</Typography>
              </Grid2>
              <Grid2 size={{ xs: 6, sm: 4 }}>
                <Typography variant="caption" color="text.secondary">Size / Year</Typography>
                <Typography variant="body2">{contract.shoeDetails?.size || "—"} / {contract.shoeDetails?.year || "—"}</Typography>
              </Grid2>
              <Grid2 size={{ xs: 6, sm: 4 }}>
                <Typography variant="caption" color="text.secondary">Condition</Typography>
                <Typography variant="body2">{contract.shoeDetails?.soleCondition || "—"}</Typography>
              </Grid2>
              <Grid2 size={{ xs: 6, sm: 4 }}>
                <Typography variant="caption" color="text.secondary">Return Target</Typography>
                <Typography variant="body2">{contract.shoeDetails?.returnTimeframe || "Standard"}</Typography>
              </Grid2>
            </Grid2>

            {contract.repairDetails?.clientNotes && (
              <Box sx={{ mt: 2, p: 1.5, bgcolor: "action.hover", borderRadius: 1.5 }}>
                <Typography variant="caption" fontWeight={700} color="text.secondary">
                  Customer Notes:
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
        </Grid2>

        {/* Right Column: Option B Unit Economics & Logistics */}
        <Grid2 size={{ xs: 12, lg: 5 }}>
          {/* Option B: Itemized Contract P&L Card */}
          <ContractPnLCard pnl={pnl} />

          {/* Carrier Custody & Tracking Card */}
          <Paper variant="outlined" sx={{ p: 3, mb: 3, borderRadius: 2 }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 2 }}>
              <FiTruck size={20} />
              <Typography variant="h6" fontWeight={700}>
                Carrier Custody & Tracking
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

          {/* Timeline Audit Trail */}
          <Paper variant="outlined" sx={{ p: 3, borderRadius: 2 }}>
            <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>
              Timeline Audit Trail
            </Typography>
            <Timeline events={contract.timeline || []} />
          </Paper>
        </Grid2>
      </Grid2>

      {/* Image Zoom Preview */}
      <ImagePreviewDialog
        open={Boolean(previewUrl)}
        url={previewUrl}
        onClose={() => setPreviewUrl(null)}
      />
    </Box>
  );
};

export default AdminContractDetailPage;
