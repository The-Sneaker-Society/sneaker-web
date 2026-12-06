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
  Stack,
} from "@mui/material";
import { Navigate, useNavigate } from "react-router-dom";
import { useQuery } from "@apollo/client";
import { useClerk } from "@clerk/clerk-react";
import { format } from "date-fns";
import {
  FiShieldOff,
  FiLogOut,
  FiArrowRight,
  FiFileText,
  FiMail,
  FiPackage,
  FiTruck,
} from "react-icons/fi";
import { MY_ACCOUNT_STATUS } from "./graphql";
import { STATUS_UI_CONFIG } from "../../utils/statusConfig";

const money = (val) => `$${Number(val || 0).toFixed(2)}`;

const formatDate = (value) => {
  if (!value) return null;
  try {
    const d = new Date(Number(value) || value);
    if (Number.isNaN(d.getTime())) return null;
    return format(d, "MMM d, yyyy · h:mm a");
  } catch {
    return null;
  }
};

const formatRole = (role) => {
  if (!role) return null;
  const r = String(role).toLowerCase();
  if (r === "member") return "Restorer Account";
  if (r === "client" || r === "user") return "Customer Account";
  return role;
};

const getReturnStatusChip = (contract, isMember) => {
  if (contract.returnMarkedShipped && contract.status !== "RETURN_SHIPPED") {
    return { label: "Return Shipped", color: "#06B6D4" };
  }
  if (!isMember) {
    return null;
  }
  if (contract.outboundLabelStatus === "FAILED") {
    return { label: "Return Label Failed", color: "#EF4444" };
  }
  if (contract.outboundLabelUrl) {
    return { label: "Return Label Ready", color: "#22C55E" };
  }
  return null;
};

const getTrackingSummary = (contract) => {
  const parts = [];
  if (contract.inboundTracking?.trackingNumber) {
    const carrier = contract.inboundTracking?.carrier;
    parts.push(`Inbound: ${carrier ? `${carrier} · ` : ""}${contract.inboundTracking.trackingNumber}`);
  }
  if (contract.outboundTracking?.trackingNumber) {
    const carrier = contract.outboundTracking?.carrier;
    parts.push(`Return: ${carrier ? `${carrier} · ` : ""}${contract.outboundTracking.trackingNumber}`);
  }
  return parts.join("  ·  ");
};

const SuspendedAccountPage = () => {
  const navigate = useNavigate();
  const { signOut } = useClerk();

  const { data, loading, error, refetch } = useQuery(MY_ACCOUNT_STATUS, {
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

  const accountStatus = data?.myAccountStatus;

  if (!loading && accountStatus && !accountStatus.isBanned) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleSignOut = () => {
    signOut({ redirectUrl: "/" });
  };

  if (error && !accountStatus) {
    return (
      <Box
        sx={{
          minHeight: "100vh",
          py: { xs: 4, sm: 6 },
          px: { xs: 2, sm: 3 },
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <Paper
          variant="outlined"
          sx={{ p: { xs: 3, sm: 4 }, width: "100%", maxWidth: 520, borderRadius: 3 }}
        >
          <Alert severity="error" sx={{ mb: 2.5, borderRadius: 2 }}>
            Unable to load account status: {error.message}
          </Alert>
          <Box sx={{ display: "flex", gap: 1.5, flexWrap: "wrap" }}>
            <Button
              variant="contained"
              onClick={() => {
                Promise.resolve(refetch()).catch(() => {});
              }}
              sx={{ textTransform: "none", fontWeight: 700 }}
            >
              Retry
            </Button>
            <Button
              variant="outlined"
              color="inherit"
              startIcon={<FiLogOut />}
              onClick={handleSignOut}
              sx={{ textTransform: "none", fontWeight: 700 }}
            >
              Sign Out
            </Button>
          </Box>
        </Paper>
      </Box>
    );
  }

  const disputes = accountStatus?.disputes || [];
  const inFlightContracts = accountStatus?.inFlightContracts || [];
  const isPhaseA = inFlightContracts.length > 0;
  const isMember = String(accountStatus?.role || "").toLowerCase() === "member";
  const suspendedAtFormatted = formatDate(accountStatus?.suspendedAt);
  const roleLabel = formatRole(accountStatus?.role);

  return (
    <Box
      sx={{
        minHeight: "100vh",
        py: { xs: 4, sm: 6 },
        px: { xs: 2, sm: 3 },
        display: "flex",
        justifyContent: "center",
        alignItems: "flex-start",
      }}
    >
      <Box sx={{ width: "100%", maxWidth: 760 }}>
        {error && (
          <Alert
            severity="error"
            sx={{ mb: 3, borderRadius: 2 }}
            action={
              <Button
                color="inherit"
                size="small"
                onClick={() => {
                  Promise.resolve(refetch()).catch(() => {});
                }}
              >
                Retry
              </Button>
            }
          >
            Unable to load account status: {error.message}
          </Alert>
        )}

        {/* Suspension Notice Card */}
        <Paper
          variant="outlined"
          sx={{
            p: { xs: 3, sm: 4 },
            mb: 3,
            borderRadius: 3,
            borderColor: "error.main",
          }}
        >
          <Box
            sx={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              flexWrap: "wrap",
              gap: 2,
              mb: 2,
            }}
          >
            <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
              <Box
                sx={{
                  p: 1.25,
                  borderRadius: 2,
                  bgcolor: "rgba(239, 68, 68, 0.12)",
                  color: "#EF4444",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <FiShieldOff size={24} />
              </Box>
              <Box>
                <Typography variant="h5" fontWeight={800}>
                  Account Suspended
                </Typography>
                {roleLabel && (
                  <Chip
                    size="small"
                    label={roleLabel}
                    variant="outlined"
                    sx={{ mt: 0.5, fontWeight: 700, fontSize: "0.72rem" }}
                  />
                )}
              </Box>
            </Box>

            <Button
              variant="outlined"
              color="inherit"
              startIcon={<FiLogOut />}
              onClick={handleSignOut}
              sx={{ textTransform: "none", fontWeight: 700 }}
            >
              Sign Out
            </Button>
          </Box>

          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Your Sneaker Society account has been suspended and can no longer create new orders,
            accept requests, or send messages. You may still review the read-only status of your
            disputed orders below.
          </Typography>

          <Box
            sx={{
              p: 2,
              borderRadius: 2,
              bgcolor: "action.hover",
              display: "flex",
              flexDirection: "column",
              gap: 1.25,
            }}
          >
            {suspendedAtFormatted && (
              <Box sx={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 1 }}>
                <Typography variant="caption" color="text.secondary" fontWeight={700}>
                  SUSPENDED ON
                </Typography>
                <Typography variant="body2" fontWeight={600}>
                  {suspendedAtFormatted}
                </Typography>
              </Box>
            )}
            <Box>
              <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ display: "block", mb: 0.5 }}>
                REASON
              </Typography>
              <Typography variant="body2" fontWeight={600}>
                {accountStatus?.banReason ||
                  "Your account was suspended following a platform policy or dispute review decision."}
              </Typography>
            </Box>
          </Box>

          <Divider sx={{ my: 2.5 }} />

          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: 1.5,
            }}
          >
            <Typography variant="caption" color="text.secondary">
              Believe this was a mistake or have a question about an open dispute?
            </Typography>
            <Button
              size="small"
              variant="text"
              startIcon={<FiMail />}
              href="mailto:support@thesneakersociety.com"
              sx={{ textTransform: "none", fontWeight: 700 }}
            >
              Contact Support
            </Button>
          </Box>
        </Paper>

        {/* Phase Notice */}
        {isPhaseA ? (
          <Alert severity="warning" sx={{ mb: 3, borderRadius: 2 }}>
            <Typography variant="subtitle2" fontWeight={800}>
              Wind-Down Mode
            </Typography>
            <Typography variant="body2">
              New orders, requests, and messaging are disabled. In-flight orders below remain
              accessible to track shipments or complete returns until resolved.
            </Typography>
          </Alert>
        ) : (
          <Alert severity="info" sx={{ mb: 3, borderRadius: 2 }}>
            <Typography variant="subtitle2" fontWeight={800}>
              Read-Only Archive
            </Typography>
            <Typography variant="body2">
              There are no remaining active in-flight orders. Your account is in read-only
              archival mode; past dispute records remain viewable below.
            </Typography>
          </Alert>
        )}

        {/* Active In-Flight Orders */}
        {isPhaseA && (
          <Paper variant="outlined" sx={{ p: { xs: 3, sm: 4 }, mb: 3, borderRadius: 3 }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 2 }}>
              <FiPackage size={20} />
              <Typography variant="h6" fontWeight={800}>
                Active In-Flight Orders ({inFlightContracts.length})
              </Typography>
            </Box>

            <Stack spacing={1.5}>
              {inFlightContracts.map((contract) => {
                const statusCfg = STATUS_UI_CONFIG[contract.status] || {
                  label: String(contract.status || "Unknown").replace(/_/g, " "),
                  color: "#6B7280",
                };
                const returnChip = getReturnStatusChip(contract, isMember);
                const targetRef = contract.orderRef || contract.id;
                const shoeTitle =
                  [contract.shoeBrand, contract.shoeModel].filter(Boolean).join(" ") ||
                  "Sneaker Order";
                const trackingSummary = getTrackingSummary(contract);

                return (
                  <Paper
                    key={contract.id || targetRef}
                    variant="outlined"
                    sx={{
                      p: 2,
                      borderRadius: 2,
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: 2,
                    }}
                  >
                    <Box sx={{ minWidth: 220, flex: 1 }}>
                      <Box
                        sx={{
                          display: "flex",
                          alignItems: "center",
                          gap: 1,
                          flexWrap: "wrap",
                          mb: 0.5,
                        }}
                      >
                        <Typography variant="subtitle2" fontWeight={800}>
                          Order {targetRef}
                        </Typography>
                        <Chip
                          size="small"
                          label={statusCfg.label}
                          sx={{
                            fontWeight: 700,
                            fontSize: "0.7rem",
                            height: 22,
                            bgcolor: `${statusCfg.color}22`,
                            color: statusCfg.color,
                          }}
                        />
                        {returnChip && (
                          <Chip
                            size="small"
                            label={returnChip.label}
                            sx={{
                              fontWeight: 700,
                              fontSize: "0.7rem",
                              height: 22,
                              bgcolor: `${returnChip.color}22`,
                              color: returnChip.color,
                            }}
                          />
                        )}
                      </Box>
                      <Typography variant="body2" fontWeight={600}>
                        {shoeTitle}
                      </Typography>
                      {contract.counterpartyDisplayName && (
                        <Typography
                          variant="caption"
                          color="text.secondary"
                          sx={{ display: "block", mt: 0.25 }}
                        >
                          Counterparty: {contract.counterpartyDisplayName}
                        </Typography>
                      )}
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        sx={{ display: "block", mt: 0.25 }}
                      >
                        Service: {money(contract.servicePrice)} · Declared Value:{" "}
                        {money(contract.declaredMarketValue)}
                        {contract.updatedAt ? ` · Updated ${formatDate(contract.updatedAt)}` : ""}
                      </Typography>
                      {trackingSummary && (
                        <Typography
                          variant="caption"
                          color="text.secondary"
                          sx={{
                            display: "flex",
                            alignItems: "center",
                            gap: 0.5,
                            mt: 0.5,
                            wordBreak: "break-word",
                          }}
                        >
                          <FiTruck size={12} />
                          {trackingSummary}
                        </Typography>
                      )}
                    </Box>

                    <Button
                      variant="outlined"
                      size="small"
                      endIcon={<FiArrowRight />}
                      onClick={() => navigate(`/wind-down/${targetRef}`)}
                      sx={{ textTransform: "none", fontWeight: 700 }}
                    >
                      Open Wind-Down Details
                    </Button>
                  </Paper>
                );
              })}
            </Stack>
          </Paper>
        )}

        {/* Disputed Orders List */}
        <Paper variant="outlined" sx={{ p: { xs: 3, sm: 4 }, borderRadius: 3 }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 2 }}>
            <FiFileText size={20} />
            <Typography variant="h6" fontWeight={800}>
              Your Disputed Orders ({disputes.length})
            </Typography>
          </Box>

          {disputes.length === 0 ? (
            <Typography variant="body2" color="text.secondary">
              There are no disputed orders associated with your account.
            </Typography>
          ) : (
            <Stack spacing={1.5}>
              {disputes.map((dispute) => {
                const statusCfg = STATUS_UI_CONFIG[dispute.status] || {
                  label: String(dispute.status || "Unknown").replace(/_/g, " "),
                  color: "#6B7280",
                };
                const targetRef = dispute.orderRef || dispute.id;
                const shoeTitle = [dispute.shoeBrand, dispute.shoeModel]
                  .filter(Boolean)
                  .join(" ") || "Sneaker Order";

                return (
                  <Paper
                    key={dispute.id}
                    variant="outlined"
                    sx={{
                      p: 2,
                      borderRadius: 2,
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: 2,
                    }}
                  >
                    <Box sx={{ minWidth: 200, flex: 1 }}>
                      <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap", mb: 0.5 }}>
                        <Typography variant="subtitle2" fontWeight={800}>
                          Order {targetRef}
                        </Typography>
                        <Chip
                          size="small"
                          label={statusCfg.label}
                          sx={{
                            fontWeight: 700,
                            fontSize: "0.7rem",
                            height: 22,
                            bgcolor: `${statusCfg.color}22`,
                            color: statusCfg.color,
                          }}
                        />
                      </Box>
                      <Typography variant="body2" fontWeight={600}>
                        {shoeTitle}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.25 }}>
                        Service: {money(dispute.servicePrice)} · Declared Value:{" "}
                        {money(dispute.declaredMarketValue)}
                        {dispute.updatedAt ? ` · Updated ${formatDate(dispute.updatedAt)}` : ""}
                      </Typography>
                      {dispute.resolutionOutcome && (
                        <Typography
                          variant="caption"
                          color="text.primary"
                          fontWeight={600}
                          sx={{ display: "block", mt: 0.5 }}
                        >
                          Outcome: {dispute.resolutionOutcome}
                        </Typography>
                      )}
                    </Box>

                    <Button
                      variant="outlined"
                      size="small"
                      endIcon={<FiArrowRight />}
                      onClick={() => navigate(`/dispute-view/${targetRef}`)}
                      sx={{ textTransform: "none", fontWeight: 700 }}
                    >
                      View Details
                    </Button>
                  </Paper>
                );
              })}
            </Stack>
          )}
        </Paper>
      </Box>
    </Box>
  );
};

export default SuspendedAccountPage;
