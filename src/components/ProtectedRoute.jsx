import React from "react";
import { Navigate } from "react-router-dom";
import { useUser } from "@clerk/clerk-react";
import { useQuery } from "@apollo/client";
import { LoadingCircle } from "./LoadingCircle";
import { Box } from "@mui/material";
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

  const { data: accountStatusData, loading: accountStatusLoading } = useQuery(
    MY_ACCOUNT_STATUS,
    {
      skip: !shouldCheckBan,
      fetchPolicy: "network-only",
      errorPolicy: "ignore",
    }
  );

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
