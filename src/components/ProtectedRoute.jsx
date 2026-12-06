import React from "react";
import { Navigate } from "react-router-dom";
import { useUser } from "@clerk/clerk-react";
import { useQuery } from "@apollo/client";
import { LoadingCircle } from "./LoadingCircle";
import { Alert, Box, Button, Paper, Typography } from "@mui/material";
import { MY_ACCOUNT_STATUS } from "../pages/Suspended/graphql";

export const ProtectedRoute = ({
  redirectPath = "/login",
  children,
  requireRole = null, // Default to null, making it optional
  allowBanned = false,
}) => {
  const { user: clerkUser, isSignedIn, isLoaded } = useUser();

  // Never trust client-writable unsafeMetadata for the "admin" role.
  const unsafeRole = clerkUser?.unsafeMetadata?.role;
  const userRole =
    clerkUser?.publicMetadata?.role ?? (unsafeRole === "admin" ? null : unsafeRole);

  const shouldCheckBan = Boolean(
    isLoaded && isSignedIn && userRole !== "admin" && !allowBanned
  );

  const {
    data: accountStatusData,
    loading: accountStatusLoading,
    error: accountStatusError,
    refetch: refetchAccountStatus,
  } = useQuery(MY_ACCOUNT_STATUS, {
    skip: !shouldCheckBan,
    fetchPolicy: "network-only",
    notifyOnNetworkStatusChange: true,
  });

  if (!isLoaded) {
    return (
      <Box sx={{ width: "100%", height: "100vh", display: "flex" }}>
        <LoadingCircle />
      </Box>
    );
  }

  if (!isSignedIn) {
    return <Navigate to={redirectPath} replace />;
  }

  if (shouldCheckBan && accountStatusLoading) {
    return (
      <Box sx={{ width: "100%", height: "100vh", display: "flex" }}>
        <LoadingCircle />
      </Box>
    );
  }

  // Fail closed: never let an unverifiable or missing account status fall
  // through to protected content (even if stale cache data exists).
  if (shouldCheckBan && (accountStatusError || !accountStatusData?.myAccountStatus)) {
    return (
      <Box
        sx={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          px: 2,
          py: 4,
        }}
      >
        <Paper
          variant="outlined"
          sx={{ p: { xs: 3, sm: 4 }, width: "100%", maxWidth: 480, borderRadius: 3 }}
        >
          <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }}>
            We couldn't verify your account status right now.
          </Alert>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
            For your security, access is paused until your account status can be verified.
            Please check your connection and try again.
          </Typography>
          <Button
            variant="contained"
            onClick={() => {
              Promise.resolve(refetchAccountStatus()).catch(() => {});
            }}
            sx={{ textTransform: "none", fontWeight: 700 }}
          >
            Retry
          </Button>
        </Paper>
      </Box>
    );
  }

  if (!allowBanned && accountStatusData?.myAccountStatus?.isBanned) {
    return <Navigate to="/suspended" replace />;
  }

  if (requireRole) {
    const allowedRoles = Array.isArray(requireRole) ? requireRole : [requireRole];

    if (!allowedRoles.includes(userRole)) {
      return <Navigate to="/unauthorized" replace />;
    }
  }

  return <>{children}</>;
};
