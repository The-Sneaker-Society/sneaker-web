import React, { useState } from "react";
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
  Card,
  CardMedia,
  Stack,
} from "@mui/material";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation } from "@apollo/client";
import { format } from "date-fns";
import {
  FiArrowLeft,
  FiTruck,
  FiPackage,
  FiClock,
  FiMessageSquare,
  FiPrinter,
  FiRefreshCw,
  FiUpload,
  FiCheckCircle,
  FiMail,
} from "react-icons/fi";
import { MY_WIND_DOWN_CONTRACT } from "./graphql";
import {
  RETRY_OUTBOUND_LABEL,
  UPLOAD_RETURN_PACKAGING_PHOTOS,
  MARK_RETURN_SHIPPED,
} from "../../context/graphql/escrowMutations";
import { useImageUploader } from "../../hooks/useImageUploader";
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

const timestampValue = (value) => {
  if (!value) return 0;
  const d = new Date(Number(value) || value);
  return Number.isNaN(d.getTime()) ? 0 : d.getTime();
};

const isSafeHttpsUrl = (value) => {
  if (!value) return false;
  try {
    return new URL(String(value)).protocol === "https:";
  } catch {
    return false;
  }
};

const getSenderLabel = (message) => {
  const senderType = String(message?.senderType || "").toUpperCase();
  if (senderType === "MEMBER") return "Member";
  if (senderType === "USER" || senderType === "CLIENT") return "Client";
  return message?.senderType || "Unknown";
};

const WindDownOrderPage = () => {
  const { orderRef } = useParams();
  const navigate = useNavigate();
  const [actionError, setActionError] = useState(null);

  const { upload, loading: uploading } = useImageUploader();
  const [retryLabel, { loading: retryingLabel }] = useMutation(RETRY_OUTBOUND_LABEL);
  const [uploadPhotos, { loading: savingPhotos }] = useMutation(
    UPLOAD_RETURN_PACKAGING_PHOTOS
  );
  const [markShipped, { loading: markingShipped }] = useMutation(MARK_RETURN_SHIPPED);

  const { data, loading, error, refetch } = useQuery(MY_WIND_DOWN_CONTRACT, {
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

  const contract = data?.myWindDownContract;

  if (error || !contract) {
    return (
      <Box sx={{ maxWidth: 760, mx: "auto", py: 5, px: 2 }}>
        <Button
          startIcon={<FiArrowLeft />}
          onClick={() => navigate("/suspended")}
          sx={{ mb: 2, textTransform: "none", fontWeight: 700 }}
        >
          Back to Account Status
        </Button>
        <Alert
          severity="error"
          sx={{ borderRadius: 2 }}
          action={
            error ? (
              <Button
                color="inherit"
                size="small"
                onClick={() => {
                  Promise.resolve(refetch()).catch(() => {});
                }}
              >
                Retry
              </Button>
            ) : undefined
          }
        >
          {error?.message || "Unable to find this wind-down order record."}
        </Alert>
      </Box>
    );
  }

  const statusCfg = STATUS_UI_CONFIG[contract.status] || {
    label: String(contract.status || "Unknown").replace(/_/g, " "),
    color: "#6B7280",
  };

  const shoeTitle =
    [contract.shoeBrand, contract.shoeModel].filter(Boolean).join(" ") || "Sneaker Order";

  const timelineEvents = (contract.timeline || []).map((entry) => ({
    event: entry.event,
    date: entry.date,
    reason: entry.publicNote || undefined,
  }));

  const chatMessages = [...(contract.chatMessages || [])].sort(
    (a, b) => timestampValue(a.createdAt) - timestampValue(b.createdAt)
  );

  const safeOutboundLabelUrl = isSafeHttpsUrl(contract.outboundLabelUrl)
    ? contract.outboundLabelUrl
    : null;

  const packagingPhotos = Array.isArray(contract.returnPackagingPhotos)
    ? contract.returnPackagingPhotos.filter(isSafeHttpsUrl).slice(0, 3)
    : [];

  const hasMemberReturnActions = Boolean(
    safeOutboundLabelUrl ||
      contract.canRetryOutboundLabel ||
      contract.canUploadReturnPhotos ||
      contract.canReturnShip
  );

  const showReturnShipping = Boolean(
    hasMemberReturnActions ||
      contract.returnMarkedShipped ||
      packagingPhotos.length > 0
  );

  const handleRetryLabel = async () => {
    setActionError(null);
    try {
      await retryLabel({ variables: { contractId: contract.id } });
      await refetch();
    } catch (err) {
      setActionError(err?.message || "Unable to retry the return label.");
    }
  };

  const handleFiles = async (event) => {
    const remaining = Math.max(0, 3 - packagingPhotos.length);
    const files = Array.from(event.target.files ?? []).slice(0, remaining);
    event.target.value = "";
    if (files.length === 0) return;

    setActionError(null);
    try {
      const keys = [];
      for (const file of files) {
        const confirmed = await upload(file);
        const key = confirmed?.url || confirmed?.key;
        if (key) keys.push(key);
      }
      if (keys.length > 0) {
        await uploadPhotos({ variables: { contractId: contract.id, keys } });
        await refetch();
      }
    } catch (err) {
      setActionError(err?.message || "Return packaging photo upload failed.");
    }
  };

  const handleMarkReturnShipped = async () => {
    setActionError(null);
    try {
      await markShipped({ variables: { contractId: contract.id } });
      await refetch();
    } catch (err) {
      setActionError(err?.message || "Unable to mark the return as shipped.");
    }
  };

  const canMarkReturnShipped = Boolean(
    safeOutboundLabelUrl || contract.outboundTracking?.trackingNumber
  );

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
        {/* Persistent Wind-Down Access Banner */}
        <Alert severity="warning" sx={{ mb: 3, borderRadius: 2 }}>
          <Box
            sx={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              flexWrap: "wrap",
              gap: 1.5,
            }}
          >
            <Box>
              <Typography variant="subtitle2" fontWeight={800}>
                Account Suspended — Wind-Down Access
              </Typography>
              <Typography variant="body2">
                This order is read-only while your account is suspended. You can still track
                shipments and complete any required return steps below.
              </Typography>
            </Box>
            <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
              <Button
                size="small"
                variant="text"
                color="inherit"
                startIcon={<FiMail />}
                href="mailto:support@thesneakersociety.com"
                sx={{ textTransform: "none", fontWeight: 700 }}
              >
                Contact Support
              </Button>
              <Button
                size="small"
                variant="outlined"
                color="inherit"
                startIcon={<FiArrowLeft />}
                onClick={() => navigate("/suspended")}
                sx={{ textTransform: "none", fontWeight: 700 }}
              >
                Back to Account Status
              </Button>
            </Box>
          </Box>
        </Alert>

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
                WIND-DOWN ORDER RECORD
              </Typography>
              <Typography variant="h5" fontWeight={800} sx={{ mt: 0.25 }}>
                Order {contract.orderRef || contract.id}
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
              {contract.payoutStatus && (
                <Chip
                  size="small"
                  variant="outlined"
                  label={`Payout: ${contract.payoutStatus}`}
                  sx={{ fontWeight: 700, textTransform: "capitalize" }}
                />
              )}
            </Box>
          </Box>

          <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 2 }}>
            Created {formatDateTime(contract.createdAt)} · Last Updated{" "}
            {formatDateTime(contract.updatedAt)}
          </Typography>

          {contract.resolutionOutcome && (
            <Alert severity="info" sx={{ borderRadius: 2 }}>
              <Typography variant="subtitle2" fontWeight={800}>
                Resolution Outcome
              </Typography>
              <Typography variant="body2">{contract.resolutionOutcome}</Typography>
            </Alert>
          )}
        </Paper>

        {/* Order Details & Shipping Tracking */}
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
                    {contract.counterpartyDisplayName || "—"}
                  </Typography>
                </Box>
                <Divider />
                <Box sx={{ display: "flex", justifyContent: "space-between", gap: 2 }}>
                  <Typography variant="body2" color="text.secondary">
                    Service Price
                  </Typography>
                  <Typography variant="body2" fontWeight={700}>
                    {money(contract.servicePrice)}
                  </Typography>
                </Box>
                <Box sx={{ display: "flex", justifyContent: "space-between", gap: 2 }}>
                  <Typography variant="body2" color="text.secondary">
                    Declared Value
                  </Typography>
                  <Typography variant="body2" fontWeight={700}>
                    {money(contract.declaredMarketValue)}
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
                  Carrier: {contract.inboundTracking?.carrier || "—"}
                </Typography>
                <Typography variant="body2">
                  Tracking: {contract.inboundTracking?.trackingNumber || "—"}
                </Typography>
              </Box>

              <Divider sx={{ my: 1.5 }} />

              <Box>
                <Typography variant="caption" color="text.secondary" fontWeight={700}>
                  RETURN / OUTBOUND SHIPMENT
                </Typography>
                <Typography variant="body2" fontWeight={600}>
                  Carrier: {contract.outboundTracking?.carrier || "—"}
                </Typography>
                <Typography variant="body2">
                  Tracking: {contract.outboundTracking?.trackingNumber || "—"}
                </Typography>
              </Box>
            </Paper>
          </Grid2>
        </Grid2>

        {/* Return Shipping & Packaging Actions */}
        {showReturnShipping && (
          <Paper variant="outlined" sx={{ p: 3, mb: 3, borderRadius: 3 }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 2 }}>
              <FiPackage size={18} />
              <Typography variant="h6" fontWeight={800}>
                {hasMemberReturnActions
                  ? "Return Shipping & Packaging Actions"
                  : "Return Shipment Details"}
              </Typography>
            </Box>

            {contract.returnMarkedShipped && (
              <Alert severity="success" sx={{ mb: 2, borderRadius: 2 }}>
                Return marked as shipped
              </Alert>
            )}

            {actionError && (
              <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }}>
                {actionError}
              </Alert>
            )}

            <Stack spacing={2}>
              <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
                {safeOutboundLabelUrl && (
                  <Button
                    variant="outlined"
                    size="small"
                    startIcon={<FiPrinter />}
                    onClick={() =>
                      window.open(safeOutboundLabelUrl, "_blank", "noopener,noreferrer")
                    }
                    sx={{ textTransform: "none", fontWeight: 700 }}
                  >
                    Print Return Label
                  </Button>
                )}

                {contract.canRetryOutboundLabel && (
                  <Button
                    variant="outlined"
                    size="small"
                    startIcon={
                      retryingLabel ? <CircularProgress size={16} /> : <FiRefreshCw />
                    }
                    disabled={retryingLabel}
                    onClick={handleRetryLabel}
                    sx={{ textTransform: "none", fontWeight: 700 }}
                  >
                    Retry Return Label
                  </Button>
                )}

                {contract.canReturnShip && (
                  <Button
                    variant="contained"
                    size="small"
                    startIcon={
                      markingShipped ? <CircularProgress size={16} color="inherit" /> : <FiCheckCircle />
                    }
                    disabled={markingShipped || !canMarkReturnShipped}
                    onClick={handleMarkReturnShipped}
                    sx={{ textTransform: "none", fontWeight: 700 }}
                  >
                    Mark Return Shipped
                  </Button>
                )}
              </Box>

              {(packagingPhotos.length > 0 || contract.canUploadReturnPhotos) && (
                <Box>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    fontWeight={700}
                    sx={{ display: "block", mb: 1 }}
                  >
                    RETURN PACKAGING PHOTOS
                  </Typography>

                  {packagingPhotos.length > 0 && (
                    <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mb: 1.5 }}>
                      {packagingPhotos.map((url, index) => (
                        <Card key={`${url}-${index}`} sx={{ width: 120 }}>
                          <CardMedia
                            component="img"
                            height="90"
                            image={url}
                            alt={`Return packaging ${index + 1}`}
                            sx={{ objectFit: "cover" }}
                          />
                        </Card>
                      ))}
                    </Box>
                  )}

                  {contract.canUploadReturnPhotos && (
                    <Button
                      variant="outlined"
                      size="small"
                      component="label"
                      disabled={uploading || savingPhotos}
                      startIcon={
                        uploading || savingPhotos ? <CircularProgress size={16} /> : <FiUpload />
                      }
                      sx={{ textTransform: "none", fontWeight: 700 }}
                    >
                      Add return packaging photos
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        hidden
                        onChange={handleFiles}
                      />
                    </Button>
                  )}
                </Box>
              )}
            </Stack>
          </Paper>
        )}

        {/* Read-Only Chat History */}
        <Paper variant="outlined" sx={{ p: 3, mb: 3, borderRadius: 3 }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 2 }}>
            <FiMessageSquare size={18} />
            <Typography variant="h6" fontWeight={800}>
              Read-Only Chat History
            </Typography>
          </Box>

          <Alert severity="info" sx={{ mb: 2, borderRadius: 2 }}>
            Chat history is read-only while your account is suspended. Contact
            support@thesneakersociety.com if you need help with this order.
          </Alert>

          {chatMessages.length === 0 ? (
            <Typography variant="body2" color="text.secondary">
              No chat messages recorded for this order.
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
              {chatMessages.map((message) => (
                <Box
                  key={message.id}
                  sx={{
                    bgcolor: "background.paper",
                    border: "1px solid",
                    borderColor: "divider",
                    p: 1.5,
                    borderRadius: 2,
                  }}
                >
                  <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 0.5 }}>
                    <Typography variant="caption" fontWeight={800}>
                      {getSenderLabel(message)}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {formatDateTime(message.createdAt)}
                    </Typography>
                  </Box>

                  <Typography variant="body2" sx={{ wordBreak: "break-word" }}>
                    {message.content}
                  </Typography>

                  {message.metadata &&
                    (message.metadata.title ||
                      message.metadata.price != null ||
                      message.metadata.status) && (
                      <Box sx={{ display: "flex", gap: 0.75, flexWrap: "wrap", mt: 1 }}>
                        {message.metadata.title && (
                          <Chip
                            size="small"
                            variant="outlined"
                            label={message.metadata.title}
                            sx={{ fontWeight: 700 }}
                          />
                        )}
                        {message.metadata.price != null && (
                          <Chip
                            size="small"
                            variant="outlined"
                            label={`Price: ${money(message.metadata.price)}`}
                            sx={{ fontWeight: 700 }}
                          />
                        )}
                        {message.metadata.status && (
                          <Chip
                            size="small"
                            variant="outlined"
                            label={`Status: ${message.metadata.status}`}
                            sx={{ fontWeight: 700, textTransform: "capitalize" }}
                          />
                        )}
                      </Box>
                    )}
                </Box>
              ))}
            </Box>
          )}
        </Paper>

        {/* Order Timeline */}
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

export default WindDownOrderPage;
