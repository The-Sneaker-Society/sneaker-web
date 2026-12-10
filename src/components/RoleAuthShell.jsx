import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { keyframes } from "@emotion/react";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Divider,
  Link as MuiLink,
  Stack,
  Typography,
} from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import GoogleIcon from "@mui/icons-material/Google";
import PersonIcon from "@mui/icons-material/Person";
import StorefrontOutlinedIcon from "@mui/icons-material/StorefrontOutlined";
import { SignedOut, useUser } from "@clerk/clerk-react";
import {
  Link as RouterLink,
  Outlet,
  useLocation,
  useNavigate,
  useOutletContext,
} from "react-router-dom";
import Logo from "../assets/ss-logo.svg";

const ROLE_THEMES = {
  business: {
    accentColor: "#ffc31c",
    activePillBg: "#ffc31c",
    activePillColor: "#0a0a0a",
    activePillShadow: "0 2px 12px rgba(255, 195, 28, 0.25)",
    badgeBg: "rgba(255, 195, 28, 0.12)",
    badgeColor: "#ffc31c",
    badgeBorder: "1px solid rgba(255, 195, 28, 0.16)",
    focusRingColor: "#ffc31c",
  },
  client: {
    accentColor: "#0ea5e9",
    activePillBg: "#0ea5e9",
    activePillColor: "#ffffff",
    activePillShadow: "0 2px 12px rgba(14, 165, 233, 0.3)",
    badgeBg: "rgba(14, 165, 233, 0.14)",
    badgeColor: "#38bdf8",
    badgeBorder: "1px solid rgba(14, 165, 233, 0.2)",
    focusRingColor: "#38bdf8",
  },
};

const slideInFromRight = keyframes`
  from {
    opacity: 0;
    transform: translateX(24px);
  }
  to {
    opacity: 1;
    transform: translateX(0);
  }
`;

const slideInFromLeft = keyframes`
  from {
    opacity: 0;
    transform: translateX(-24px);
  }
  to {
    opacity: 1;
    transform: translateX(0);
  }
`;

const pillBaseSx = {
  position: "relative",
  zIndex: 1,
  height: "38px",
  borderRadius: "9999px",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 1,
  fontSize: "0.78rem",
  letterSpacing: "0.06em",
  textTransform: "uppercase",
  textDecoration: "none",
  transition: "color 220ms ease",
  userSelect: "none",
};

export const ROLE_MISSING_ERROR =
  "No account profile found for this email. Please sign out and sign up again.";

const resolveRouteState = (pathname, search) => {
  const normalized = pathname.replace(/\/+$/, "");
  if (normalized === "/member/signup") {
    return { mode: "signup", role: "business" };
  }
  if (normalized === "/user/signup") {
    return { mode: "signup", role: "client" };
  }
  const params = new URLSearchParams(search);
  const queryRole = params.get("role");
  return {
    mode: "login",
    role: queryRole === "business" ? "business" : "client",
  };
};

export const RoleAuthCardContent = ({
  role,
  badgeLabel,
  heading,
  subtitle,
  onGoogleAction,
  error,
  footerLines,
}) => {
  const outletContext = useOutletContext() || {};
  const direction = outletContext.direction || null;
  const transitionKey = outletContext.transitionKey ?? role;

  const palette = ROLE_THEMES[role] || ROLE_THEMES.business;
  const isBusiness = role === "business";

  const slideAnimationSx = direction
    ? {
        animation: `${
          direction === "right" ? slideInFromRight : slideInFromLeft
        } 300ms cubic-bezier(0.22, 1, 0.36, 1)`,
        "@media (prefers-reduced-motion: reduce)": {
          animation: "none",
        },
      }
    : undefined;

  return (
    <>
      <Box
        key={`header-${transitionKey}`}
        sx={{
          width: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          ...slideAnimationSx,
        }}
      >
        <Box
          sx={{
            display: "inline-flex",
            alignItems: "center",
            gap: 0.75,
            px: 1.75,
            py: 0.6,
            borderRadius: "9999px",
            mb: 2.25,
            fontSize: "0.72rem",
            fontWeight: 700,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            bgcolor: palette.badgeBg,
            color: palette.badgeColor,
            border: palette.badgeBorder,
          }}
        >
          {isBusiness ? (
            <StorefrontOutlinedIcon sx={{ fontSize: 14 }} />
          ) : (
            <PersonIcon sx={{ fontSize: 14 }} />
          )}
          {badgeLabel}
        </Box>

        <Typography
          component="h1"
          sx={{
            color: "#ffffff",
            fontWeight: 700,
            fontSize: { xs: "1.35rem", sm: "1.5rem" },
            lineHeight: 1.25,
            mb: 1.25,
          }}
        >
          {heading}
        </Typography>

        <Typography
          sx={{
            color: "rgba(255, 255, 255, 0.65)",
            fontSize: "0.875rem",
            lineHeight: 1.55,
            maxWidth: "360px",
            mb: 3.5,
          }}
        >
          {subtitle}
        </Typography>
      </Box>

      <SignedOut>
        <Button
          variant="contained"
          fullWidth
          aria-label="Continue with Google"
          startIcon={<GoogleIcon sx={{ fontSize: "18px !important" }} />}
          onClick={onGoogleAction}
          sx={{
            height: "48px",
            borderRadius: "6px",
            bgcolor: "#ffc31c",
            color: "#0a0a0a",
            fontWeight: 700,
            fontSize: "0.82rem",
            letterSpacing: "0.06em",
            textTransform: "uppercase",
            boxShadow: "none",
            "&:hover": {
              bgcolor: "#ffd04a",
              boxShadow: "none",
            },
          }}
        >
          CONTINUE WITH GOOGLE
        </Button>
      </SignedOut>

      {error && (
        <Alert
          severity="error"
          sx={{ width: "100%", mt: 2, textAlign: "left" }}
        >
          {error}
        </Alert>
      )}

      <Divider
        sx={{
          width: "100%",
          borderColor: "rgba(255, 255, 255, 0.08)",
          my: 3,
        }}
      />

      <Stack
        key={`footer-${transitionKey}`}
        spacing={1.5}
        sx={slideAnimationSx}
      >
        {footerLines.map((line) => (
          <Typography
            key={line.linkTo + line.linkLabel}
            sx={{
              fontSize: "0.82rem",
              color: "rgba(255, 255, 255, 0.55)",
            }}
          >
            {line.prompt}{" "}
            <MuiLink
              component={RouterLink}
              to={line.linkTo}
              underline="hover"
              sx={{ color: "#ffc31c", fontWeight: 600 }}
            >
              {line.linkLabel}
            </MuiLink>
          </Typography>
        ))}
      </Stack>
    </>
  );
};

const RoleAuthShell = () => {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const { isLoaded, isSignedIn, user } = useUser();

  const { mode, role } = resolveRouteState(pathname, search);
  const isBusiness = role === "business";
  const isClient = role === "client";
  const palette = ROLE_THEMES[role];

  const prevRouteRef = useRef({ role, mode });
  const [transitionState, setTransitionState] = useState({
    direction: null,
    transitionKey: 0,
  });

  useLayoutEffect(() => {
    const prev = prevRouteRef.current;
    if (prev.role !== role || prev.mode !== mode) {
      const roleChanged = prev.role !== role;
      prevRouteRef.current = { role, mode };
      setTransitionState((current) => ({
        direction: roleChanged
          ? role === "business"
            ? "right"
            : "left"
          : null,
        transitionKey: current.transitionKey + 1,
      }));
    }
  }, [role, mode]);

  const userRole = user?.publicMetadata?.role || user?.unsafeMetadata?.role;

  useEffect(() => {
    if (isLoaded && isSignedIn && userRole) {
      navigate("/dashboard", { replace: true });
    }
  }, [isLoaded, isSignedIn, userRole, navigate]);

  const focusVisibleSx = {
    "&:focus-visible": {
      outline: `2px solid ${palette.focusRingColor}`,
      outlineOffset: "2px",
    },
  };

  const clientTo = mode === "login" ? "/login?role=client" : "/user/signup";
  const businessTo =
    mode === "login" ? "/login?role=business" : "/member/signup";

  if (!isLoaded || (isSignedIn && Boolean(userRole))) {
    return (
      <Box
        sx={{
          minHeight: "100vh",
          position: "relative",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          bgcolor: "#09090b",
        }}
      >
        <Box
          aria-hidden="true"
          sx={{
            position: "absolute",
            inset: 0,
            pointerEvents: "none",
            background: isBusiness
              ? "linear-gradient(180deg, #1b170c 0%, #100e09 32%, transparent 62%)"
              : "linear-gradient(180deg, #0c1722 0%, #0a1017 32%, transparent 62%)",
          }}
        />
        <CircularProgress
          sx={{ position: "relative", zIndex: 1, color: palette.accentColor }}
        />
      </Box>
    );
  }

  return (
    <Box
      sx={{
        minHeight: "100vh",
        position: "relative",
        display: "flex",
        flexDirection: "column",
        bgcolor: "#09090b",
        overflowX: "hidden",
      }}
    >
      {/* Crossfading ambient background layers */}
      <Box
        aria-hidden="true"
        sx={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          background:
            "linear-gradient(180deg, #1b170c 0%, #100e09 32%, transparent 62%)",
          opacity: isBusiness ? 1 : 0,
          transition: "opacity 420ms ease",
          "@media (prefers-reduced-motion: reduce)": {
            transition: "none",
          },
        }}
      />
      <Box
        aria-hidden="true"
        sx={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          background:
            "linear-gradient(180deg, #0c1722 0%, #0a1017 32%, transparent 62%)",
          opacity: isClient ? 1 : 0,
          transition: "opacity 420ms ease",
          "@media (prefers-reduced-motion: reduce)": {
            transition: "none",
          },
        }}
      />

      <Box
        component="header"
        sx={{
          position: "relative",
          zIndex: 1,
          px: { xs: 2, sm: 3.5 },
          pt: { xs: 2, sm: 3 },
          pb: 1,
          display: "flex",
          alignItems: "center",
        }}
      >
        <MuiLink
          component={RouterLink}
          to="/"
          sx={{
            display: "inline-flex",
            alignItems: "center",
            gap: 1,
            color: "rgba(255, 255, 255, 0.65)",
            fontSize: "0.75rem",
            fontWeight: 500,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            textDecoration: "none",
            borderRadius: "4px",
            transition: "color 150ms ease",
            "&:hover": {
              color: "#ffffff",
            },
            ...focusVisibleSx,
          }}
        >
          <ArrowBackIcon sx={{ fontSize: 16 }} />
          BACK TO HOME
        </MuiLink>
      </Box>

      <Box
        component="main"
        sx={{
          position: "relative",
          zIndex: 1,
          flex: 1,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          px: 2,
          pt: { xs: 3, sm: "clamp(36px, 14vh, 140px)" },
          pb: 6,
        }}
      >
        <Box
          sx={{
            width: "100%",
            maxWidth: "460px",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
          }}
        >
          <Box
            component="nav"
            aria-label="Account type"
            sx={{
              position: "relative",
              width: "100%",
              mb: 2.25,
              p: "4px",
              borderRadius: "9999px",
              bgcolor: "#111214",
              border: "1px solid rgba(255, 255, 255, 0.12)",
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: "4px",
            }}
          >
            {/* Sliding active pill indicator */}
            <Box
              aria-hidden="true"
              sx={{
                position: "absolute",
                top: "4px",
                bottom: "4px",
                left: "4px",
                width: "calc(50% - 6px)",
                borderRadius: "9999px",
                bgcolor: palette.activePillBg,
                boxShadow: palette.activePillShadow,
                transform: isBusiness
                  ? "translateX(calc(100% + 4px))"
                  : "translateX(0%)",
                transition:
                  "transform 340ms cubic-bezier(0.22, 1, 0.36, 1), background-color 280ms ease, box-shadow 280ms ease",
                "@media (prefers-reduced-motion: reduce)": {
                  transition: "none",
                },
              }}
            />

            <Box
              component={RouterLink}
              to={clientTo}
              aria-current={isClient ? "page" : undefined}
              sx={{
                ...pillBaseSx,
                color: isClient
                  ? palette.activePillColor
                  : "rgba(255, 255, 255, 0.8)",
                fontWeight: isClient ? 700 : 600,
                "&:hover": isClient
                  ? undefined
                  : {
                      color: "#ffffff",
                    },
                ...focusVisibleSx,
              }}
            >
              <PersonIcon sx={{ fontSize: 16 }} />
              CLIENT
            </Box>

            <Box
              component={RouterLink}
              to={businessTo}
              aria-current={isBusiness ? "page" : undefined}
              sx={{
                ...pillBaseSx,
                color: isBusiness
                  ? palette.activePillColor
                  : "rgba(255, 255, 255, 0.8)",
                fontWeight: isBusiness ? 700 : 600,
                "&:hover": isBusiness
                  ? undefined
                  : {
                      color: "#ffffff",
                    },
                ...focusVisibleSx,
              }}
            >
              <StorefrontOutlinedIcon sx={{ fontSize: 16 }} />
              BUSINESS
            </Box>
          </Box>

          <Box
            sx={{
              width: "100%",
              bgcolor: "#131315",
              border: "1px solid rgba(255, 255, 255, 0.09)",
              borderRadius: "10px",
              overflow: "hidden",
              boxShadow: "0 20px 50px rgba(0, 0, 0, 0.55)",
            }}
          >
            <Box
              sx={{
                height: "3px",
                width: "100%",
                bgcolor: palette.accentColor,
                transition:
                  "background-color 340ms cubic-bezier(0.22, 1, 0.36, 1)",
                "@media (prefers-reduced-motion: reduce)": {
                  transition: "none",
                },
              }}
            />

            <Box
              sx={{
                px: { xs: 3, sm: 5 },
                pt: { xs: 4.5, sm: 5 },
                pb: { xs: 4, sm: 4.5 },
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                textAlign: "center",
              }}
            >
              <Box
                component={RouterLink}
                to="/"
                sx={{
                  display: "inline-block",
                  mb: 2.5,
                  borderRadius: "6px",
                  ...focusVisibleSx,
                }}
              >
                <Box
                  component="img"
                  src={Logo}
                  alt="The Sneaker Society"
                  sx={{
                    width: { xs: 160, sm: 185 },
                    height: "auto",
                    display: "block",
                  }}
                />
              </Box>

              <Outlet
                context={{
                  mode,
                  role,
                  direction: transitionState.direction,
                  transitionKey: transitionState.transitionKey,
                }}
              />
            </Box>
          </Box>
        </Box>
      </Box>
    </Box>
  );
};

export default RoleAuthShell;
