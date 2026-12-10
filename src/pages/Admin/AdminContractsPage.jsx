import React, { useState, useEffect } from "react";
import {
  Box,
  Typography,
  Paper,
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableCell,
  Button,
  Chip,
  CircularProgress,
  Alert,
  Card,
  CardContent,
  TextField,
  InputAdornment,
  Grid2,
  ToggleButtonGroup,
  ToggleButton,
} from "@mui/material";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@apollo/client";
import { GET_ADMIN_CONTRACTS } from "./graphql";
import Header from "../../components/Header";
import {
  FiSearch,
  FiTrendingUp,
  FiDollarSign,
  FiCheckCircle,
  FiAlertCircle,
  FiClock,
  FiEye,
} from "react-icons/fi";
import { format } from "date-fns";

const money = (val) => {
  const num = Number(val || 0);
  if (num < 0) return `-$${Math.abs(num).toFixed(2)}`;
  return `$${num.toFixed(2)}`;
};

const AdminContractsPage = () => {
  const navigate = useNavigate();
  const [selectedStatus, setSelectedStatus] = useState("ALL");
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [timeframe, setTimeframe] = useState("ALL");

  // Debounce search input (300ms); clear immediately when emptied.
  useEffect(() => {
    if (!searchTerm) {
      setDebouncedSearch("");
      return undefined;
    }
    const handle = setTimeout(() => setDebouncedSearch(searchTerm), 300);
    return () => clearTimeout(handle);
  }, [searchTerm]);

  const { data: currentData, previousData, loading, error, refetch } = useQuery(GET_ADMIN_CONTRACTS, {
    variables: {
      status: selectedStatus === "ALL" ? null : selectedStatus,
      search: debouncedSearch.trim() || null,
      timeframe,
      limit: 100,
      offset: 0,
    },
    fetchPolicy: "network-only",
    pollInterval: 30000,
  });
  // Keep showing prior results while a new search is in flight (avoids unmounting the search box).
  const data = currentData ?? previousData;

  if (loading && !data) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "60vh" }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return (
      <Box m="20px">
        <Alert severity="error">Failed to load contracts: {error.message}</Alert>
      </Box>
    );
  }

  const items = data?.adminContracts?.items || [];
  const metrics = data?.adminContracts?.metrics || {
    totalVolume: 0,
    totalPayouts: 0,
    totalNetProfit: 0,
    avgMarginPercent: 0,
    completedCount: 0,
    inFlightCount: 0,
    disputeCount: 0,
  };
  const netProfitValue = Number(metrics.totalNetProfit || 0);
  const netProfitNegative = netProfitValue < 0;
  const netProfitColor = netProfitNegative ? "#EF4444" : "#10B981";

  const statusFilters = [
    { label: "All Contracts", value: "ALL" },
    { label: `Completed (${metrics.completedCount})`, value: "COMPLETED" },
    { label: `In-Flight (${metrics.inFlightCount})`, value: "IN_FLIGHT" },
    { label: `Disputes (${metrics.disputeCount})`, value: "DISPUTES" },
    { label: "Canceled", value: "CANCELED" },
  ];

  const timeframeOptions = [
    { label: "All Time", value: "ALL" },
    { label: "30 Days", value: "30D" },
    { label: "This Month", value: "MTD" },
    { label: "This Year", value: "YTD" },
    { label: "12 Months", value: "1Y" },
  ];

  return (
    <Box sx={{ p: "20px", width: "100%", maxWidth: "100%", boxSizing: "border-box" }}>
      <Header
        title="Contracts Overview & P&L"
        subtitle="Lookup any contract, monitor profit & loss, and audit unit economics across the portfolio"
      />

      <Box sx={{ mb: 2, display: "flex", alignItems: "center", gap: 1.5, flexWrap: "wrap" }}>
        <Typography variant="body2" fontWeight={700} color="text.secondary">
          Time Period
        </Typography>
        <ToggleButtonGroup
          size="small"
          exclusive
          value={timeframe}
          onChange={(_, value) => {
            if (value) setTimeframe(value);
          }}
          aria-label="timeframe filter"
          sx={{
            flexWrap: "wrap",
            gap: 0.5,
            "& .MuiToggleButtonGroup-grouped": {
              border: "1px solid",
              borderColor: "divider",
              borderRadius: "999px !important",
              mx: 0.25,
              px: 1.5,
              py: 0.5,
              textTransform: "none",
              fontWeight: 700,
            },
            "& .MuiToggleButton-root.Mui-selected": {
              bgcolor: "#FFD100",
              color: "#000",
              borderColor: "#FFD100",
              "&:hover": { bgcolor: "#e6bd00" },
            },
          }}
        >
          {timeframeOptions.map((opt) => (
            <ToggleButton key={opt.value} value={opt.value} aria-label={opt.label}>
              {opt.label}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
      </Box>

      {/* Financial Portfolio Metrics */}
      <Grid2 container spacing={2} sx={{ mb: 3 }}>
        <Grid2 size={{ xs: 12, sm: 6, md: 3 }}>
          <Card variant="outlined" sx={{ borderRadius: 2 }}>
            <CardContent sx={{ display: "flex", alignItems: "center", gap: 2 }}>
              <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: "rgba(59, 130, 246, 0.1)", color: "#3B82F6" }}>
                <FiDollarSign size={24} />
              </Box>
              <Box>
                <Typography variant="h4" fontWeight={800}>{money(metrics.totalVolume)}</Typography>
                <Typography variant="body2" color="text.secondary">Gross Volume (GMV)</Typography>
              </Box>
            </CardContent>
          </Card>
        </Grid2>

        <Grid2 size={{ xs: 12, sm: 6, md: 3 }}>
          <Card variant="outlined" sx={{ borderRadius: 2 }}>
            <CardContent sx={{ display: "flex", alignItems: "center", gap: 2 }}>
              <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: "rgba(255, 209, 0, 0.15)", color: "#B45309" }}>
                <FiCheckCircle size={24} />
              </Box>
              <Box>
                <Typography variant="h4" fontWeight={800}>{money(metrics.totalPayouts)}</Typography>
                <Typography variant="body2" color="text.secondary">Restorer Payouts</Typography>
              </Box>
            </CardContent>
          </Card>
        </Grid2>

        <Grid2 size={{ xs: 12, sm: 6, md: 3 }}>
          <Card variant="outlined" sx={{ borderRadius: 2 }}>
            <CardContent sx={{ display: "flex", alignItems: "center", gap: 2 }}>
              <Box
                sx={{
                  p: 1.5,
                  borderRadius: 2,
                  bgcolor: netProfitNegative ? "rgba(239, 68, 68, 0.15)" : "rgba(16, 185, 129, 0.15)",
                  color: netProfitColor,
                }}
              >
                <FiTrendingUp size={24} />
              </Box>
              <Box>
                <Typography variant="h4" fontWeight={800} color={netProfitColor}>
                  {netProfitNegative
                    ? `-$${Math.abs(netProfitValue).toFixed(2)}`
                    : `+$${netProfitValue.toFixed(2)}`}
                </Typography>
                <Typography variant="body2" color="text.secondary">Net Platform Profit</Typography>
              </Box>
            </CardContent>
          </Card>
        </Grid2>

        <Grid2 size={{ xs: 12, sm: 6, md: 3 }}>
          <Card variant="outlined" sx={{ borderRadius: 2 }}>
            <CardContent sx={{ display: "flex", alignItems: "center", gap: 2 }}>
              <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: "rgba(139, 92, 246, 0.1)", color: "#8B5CF6" }}>
                <FiTrendingUp size={24} />
              </Box>
              <Box>
                <Typography variant="h4" fontWeight={800}>{metrics.avgMarginPercent.toFixed(1)}%</Typography>
                <Typography variant="body2" color="text.secondary">Avg Net Margin</Typography>
              </Box>
            </CardContent>
          </Card>
        </Grid2>
      </Grid2>

      {/* Filter & Search Bar */}
      <Paper variant="outlined" sx={{ p: 2, mb: 3, borderRadius: 2, display: "flex", flexWrap: "wrap", gap: 2, alignItems: "center", justifyContent: "space-between" }}>
        <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
          {statusFilters.map((tab) => (
            <Button
              key={tab.value}
              size="small"
              variant={selectedStatus === tab.value ? "contained" : "outlined"}
              onClick={() => setSelectedStatus(tab.value)}
              sx={{
                borderRadius: 4,
                textTransform: "none",
                fontWeight: 700,
                ...(selectedStatus === tab.value
                  ? { bgcolor: "#FFD100", color: "#000", "&:hover": { bgcolor: "#e6bd00" } }
                  : {}),
              }}
            >
              {tab.label}
            </Button>
          ))}
        </Box>

        <TextField
          size="small"
          placeholder="Search Order Ref, shoe, brand..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          sx={{ minWidth: 280 }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <FiSearch size={16} />
              </InputAdornment>
            ),
          }}
        />
      </Paper>

      {/* Contracts Table */}
      <Paper variant="outlined" sx={{ borderRadius: 2, overflow: "hidden" }}>
        {items.length === 0 ? (
          <Box sx={{ p: 6, textAlign: "center" }}>
            <Typography variant="h5" fontWeight={700} gutterBottom>
              No Contracts Found
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 450, mx: "auto", mb: 2 }}>
              {searchTerm || selectedStatus !== "ALL" || timeframe !== "ALL"
                ? "No contracts match your search and filter criteria."
                : "No contracts have been created yet on the platform."}
            </Typography>
            <Button variant="outlined" size="small" onClick={() => { setSearchTerm(""); setDebouncedSearch(""); setSelectedStatus("ALL"); setTimeframe("ALL"); refetch(); }}>
              Reset Filters
            </Button>
          </Box>
        ) : (
          <Table>
            <TableHead>
              <TableRow sx={{ bgcolor: "action.hover" }}>
                <TableCell sx={{ fontWeight: 700 }}>Order Ref</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Shoe / Item</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Customer</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Restorer</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
                <TableCell align="right" sx={{ fontWeight: 700 }}>Customer Paid</TableCell>
                <TableCell align="right" sx={{ fontWeight: 700 }}>Restorer Net</TableCell>
                <TableCell align="right" sx={{ fontWeight: 700 }}>Platform Profit</TableCell>
                <TableCell align="right" sx={{ fontWeight: 700 }}>Margin %</TableCell>
                <TableCell align="right" sx={{ fontWeight: 700 }}>Action</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {items.map((contract) => {
                const pnl = contract.pnl || {};
                const isProfitable = (pnl.netPlatformProfit || 0) >= 0;
                const clientName = `${contract.client?.firstName || ""} ${contract.client?.lastName || ""}`.trim() || contract.client?.email || "Customer";
                const memberName = `${contract.member?.firstName || ""} ${contract.member?.lastName || ""}`.trim() || contract.member?.businessName || "Restorer";
                const shoeName = [contract.shoeDetails?.brand, contract.shoeDetails?.model].filter(Boolean).join(" ") || "Custom Repair";

                return (
                  <TableRow key={contract.id} hover>
                    <TableCell>
                      <Typography variant="body2" fontWeight={800} sx={{ letterSpacing: "0.05em" }}>
                        {contract.orderRef || contract.id.slice(-6)}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" fontWeight={600}>{shoeName}</Typography>
                    </TableCell>
                    <TableCell>{clientName}</TableCell>
                    <TableCell>{memberName}</TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        label={contract.status}
                        sx={{
                          fontWeight: 700,
                          fontSize: "0.72rem",
                          bgcolor: contract.status === "COMPLETED"
                            ? "rgba(16, 185, 129, 0.15)"
                            : contract.status === "UNDER_MANUAL_REVIEW"
                            ? "rgba(239, 68, 68, 0.15)"
                            : contract.status === "AWAITING_RETURN_FOR_REFUND"
                            ? "rgba(245, 158, 11, 0.15)"
                            : "rgba(59, 130, 246, 0.15)",
                          color: contract.status === "COMPLETED"
                            ? "#10B981"
                            : contract.status === "UNDER_MANUAL_REVIEW"
                            ? "#EF4444"
                            : contract.status === "AWAITING_RETURN_FOR_REFUND"
                            ? "#D97706"
                            : "#3B82F6",
                        }}
                      />
                    </TableCell>
                    <TableCell align="right">{money(pnl.grossCollected || (contract.price ?? contract.proposedPrice ?? 0))}</TableCell>
                    <TableCell align="right">{money(pnl.payoutAmount || contract.payoutAmount)}</TableCell>
                    <TableCell
                      align="right"
                      sx={{
                        fontWeight: 700,
                        color: isProfitable ? "#10B981" : "#EF4444",
                      }}
                    >
                      {isProfitable ? "+" : ""}{money(pnl.netPlatformProfit)}
                    </TableCell>
                    <TableCell
                      align="right"
                      sx={{
                        fontWeight: 700,
                        color: isProfitable ? "#10B981" : "#EF4444",
                      }}
                    >
                      {(pnl.netPlatformMarginPercent || 0).toFixed(1)}%
                    </TableCell>
                    <TableCell align="right">
                      <Button
                        variant="outlined"
                        size="small"
                        startIcon={<FiEye />}
                        onClick={() => navigate(`/admin/contracts/${contract.orderRef || contract.id}`)}
                        sx={{ textTransform: "none", fontWeight: 700 }}
                      >
                        View P&L
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </Paper>
    </Box>
  );
};

export default AdminContractsPage;
