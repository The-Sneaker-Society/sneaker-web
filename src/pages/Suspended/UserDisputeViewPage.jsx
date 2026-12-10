import React from "react";
import {
  Box,
  Paper,
  Typography,
  Button,
  Chip,
  Alert,
  CircularProgress,
  Divider,
  Grid2,
} from "@mui/material";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@apollo/client";
import { format } from "date-fns";
import { FiArrowLeft, FiTruck, FiPackage, FiClock } from "react-icons/fi";
import { MY_DISPUTE_VIEW } from "./graphql";
import Timeline from "../../components/Timeline";
import { STATUS_UI_CONFIG } from "../../utils/statusConfig";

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

const UserDisputeViewPage = () => {
  const { orderRef } = useParams();
  const navigate = useNavigate();

  const { data, loading, error } = useQuery(MY_DISPUTE_VIEW, {
    variables: { orderRef },
    skip: !orderRef,
    fetchPolicy: "network-only",
  });

  if (loading && !data) {
    return (
      <Box
        sx={{
          minHeight: "100vh",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          px: 2,
        }}
      >
        <CircularProgress />
      </Box>
    );
  }

  const dispute = data?.myDisputeView;

  if (error || !dispute) {
    return (
      <Box sx={{ maxWidth: 760, mx: "auto", py: 5, px: 2 }}>
        <Button
          startIcon={<FiArrowLeft />}
          onClick={() => navigate("/suspended")}
          sx={{ mb: 2, textTransform: "none", fontWeight: 700 }}
        >
          Back to Account Status
        </Button>
        <Alert severity="error" sx={{ borderRadius: 2 }}>
          {error?.message || "Unable to find this dispute record."}
        </Alert>
      </Box>
    );
  }

  const statusCfg = STATUS_UI_CONFIG[dispute.status] || {
    label: String(dispute.status || "Unknown").replace(/_/g, " "),
    color: "#6B7280",
  };

  const timelineEvents = (dispute.timeline || []).map((entry) => ({
    event: entry.event,
    date: entry.date,
    reason: entry.publicNote || undefined,
  }));

  const shoeTitle =
    [dispute.shoeBrand, dispute.shoeModel].filter(Boolean).join(" ") || "Sneaker Order";

  return (
    <Box
      sx={{
        minHeight: "100vh",
        py: { xs: 4, sm: 5 },
        px: { xs: 2, sm: 3 },
        display: "flex",
        justifyContent: "center",
        alignItems: "flex-start",
      }}
    >
      <Box sx={{ width: "100%", maxWidth: 820 }}>
        <Button
          startIcon={<FiArrowLeft />}
          onClick={() => navigate("/suspended")}
          sx={{ mb: 2, textTransform: "none", fontWeight: 700, color: "text.primary" }}
        >
          Back to Account Status
        </Button>

        {/* Header Summary */}
        <Paper variant="outlined" sx={{ p: { xs: 2.5, sm: 3.5 }, mb: 3, borderRadius: 3 }}>
          <Box
            sx={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              flexWrap: "wrap",
              gap: 1.5,
              mb: 1.5,
            }}
          >
            <Box>
              <Typography
                variant="caption"
                fontWeight={800}
                color="text.secondary"
                sx={{ letterSpacing: "0.1em" }}
              >
                READ-ONLY DISPUTE RECORD
              </Typography>
              <Typography variant="h5" fontWeight={800} sx={{ mt: 0.25 }}>
                Order {dispute.orderRef || dispute.id}
              </Typography>
            </Box>

            <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
              <Chip
                size="small"
                label={statusCfg.label}
                sx={{
                  fontWeight: 800,
                  bgcolor: `${statusCfg.color}22`,
                  color: statusCfg.color,
                }}
              />
              {dispute.payoutStatus && (
                <Chip
                  size="small"
                  variant="outlined"
                  label={`Payout: ${dispute.payoutStatus}`}
                  sx={{ fontWeight: 700, textTransform: "capitalize" }}
                />
              )}
            </Box>
          </Box>

          <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 2 }}>
            Created {formatDateTime(dispute.createdAt)} · Last Updated{" "}
            {formatDateTime(dispute.updatedAt)}
          </Typography>

          {dispute.resolutionOutcome && (
            <Alert severity="info" sx={{ borderRadius: 2 }}>
              <Typography variant="subtitle2" fontWeight={800}>
                Resolution Outcome
              </Typography>
              <Typography variant="body2">{dispute.resolutionOutcome}</Typography>
            </Alert>
          )}
        </Paper>

        {/* Order Details & Tracking */}
        <Grid2 container spacing={3} sx={{ mb: 3 }}>
          <Grid2 size={{ xs: 12, md: 6 }}>
            <Paper variant="outlined" sx={{ p: 3, height: "100%", borderRadius: 3 }}>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 2 }}>
                <FiPackage size={18} />
                <Typography variant="h6" fontWeight={800}>
                  Order Details
                </Typography>
              </Box>

              <Box sx={{ display: "flex", flexDirection: "column", gap: 1.25 }}>
                <Box sx={{ display: "flex", justifyContent: "space-between", gap: 2 }}>
                  <Typography variant="body2" color="text.secondary">
                    Sneaker
                  </Typography>
                  <Typography variant="body2" fontWeight={700} sx={{ textAlign: "right" }}>
                    {shoeTitle}
                  </Typography>
                </Box>
                <Box sx={{ display: "flex", justifyContent: "space-between", gap: 2 }}>
                  <Typography variant="body2" color="text.secondary">
                    Counterparty
                  </Typography>
                  <Typography variant="body2" fontWeight={700} sx={{ textAlign: "right" }}>
                    {dispute.counterpartyDisplayName || "—"}
                  </Typography>
                </Box>
                <Divider />
                <Box sx={{ display: "flex", justifyContent: "space-between", gap: 2 }}>
                  <Typography variant="body2" color="text.secondary">
                    Service Price
                  </Typography>
                  <Typography variant="body2" fontWeight={700}>
                    {money(dispute.servicePrice)}
                  </Typography>
                </Box>
                <Box sx={{ display: "flex", justifyContent: "space-between", gap: 2 }}>
                  <Typography variant="body2" color="text.secondary">
                    Declared Value
                  </Typography>
                  <Typography variant="body2" fontWeight={700}>
                    {money(dispute.declaredMarketValue)}
                  </Typography>
                </Box>
              </Box>
            </Paper>
          </Grid2>

          <Grid2 size={{ xs: 12, md: 6 }}>
            <Paper variant="outlined" sx={{ p: 3, height: "100%", borderRadius: 3 }}>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 2 }}>
                <FiTruck size={18} />
                <Typography variant="h6" fontWeight={800}>
                  Shipping Tracking
                </Typography>
              </Box>

              <Box sx={{ mb: 2 }}>
                <Typography variant="caption" color="text.secondary" fontWeight={700}>
                  INBOUND SHIPMENT
                </Typography>
                <Typography variant="body2" fontWeight={600}>
                  Carrier: {dispute.inboundTracking?.carrier || "—"}
                </Typography>
                <Typography variant="body2">
                  Tracking: {dispute.inboundTracking?.trackingNumber || "—"}
                </Typography>
              </Box>

              <Divider sx={{ my: 1.5 }} />

              <Box>
                <Typography variant="caption" color="text.secondary" fontWeight={700}>
                  RETURN / OUTBOUND SHIPMENT
                </Typography>
                <Typography variant="body2" fontWeight={600}>
                  Carrier: {dispute.outboundTracking?.carrier || "—"}
                </Typography>
                <Typography variant="body2">
                  Tracking: {dispute.outboundTracking?.trackingNumber || "—"}
                </Typography>
              </Box>
            </Paper>
          </Grid2>
        </Grid2>

        {/* Sanitized Timeline */}
        <Paper variant="outlined" sx={{ p: 3, borderRadius: 3 }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 2 }}>
            <FiClock size={18} />
            <Typography variant="h6" fontWeight={800}>
              Order Timeline
            </Typography>
          </Box>
          <Timeline events={timelineEvents} />
        </Paper>
      </Box>
    </Box>
  );
};

export default UserDisputeViewPage;
