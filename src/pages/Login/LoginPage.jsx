import React, { useEffect, useState } from "react";
import { useClerk, useUser } from "@clerk/clerk-react";
import { useSearchParams } from "react-router-dom";
import {
  ROLE_MISSING_ERROR,
  RoleAuthCardContent,
} from "../../components/RoleAuthShell";

const LOGIN_COPY = {
  client: {
    badgeLabel: "FOR CLIENTS",
    heading: "Sign in to your client account",
    subtitle:
      "Access your service inquiries, message sneaker-service professionals, and track your active orders.",
    signUpUrl: "/user/signup",
    footerLines: [
      {
        prompt: "Are you a sneaker-service professional?",
        linkLabel: "Sign in to your business profile",
        linkTo: "/login?role=business",
      },
      {
        prompt: "Don't have an account?",
        linkLabel: "Create a client account",
        linkTo: "/user/signup",
      },
    ],
  },
  business: {
    badgeLabel: "FOR BUSINESSES",
    heading: "Sign in to your business profile",
    subtitle:
      "Manage your sneaker-service business, organize client work, and connect with the community.",
    signUpUrl: "/member/signup",
    footerLines: [
      {
        prompt: "Don't have an account?",
        linkLabel: "Create a business profile",
        linkTo: "/member/signup",
      },
    ],
  },
};

export default function LoginPage() {
  const [error, setError] = useState("");
  const [searchParams] = useSearchParams();
  const { isSignedIn, isLoaded, user } = useUser();
  const { openSignIn } = useClerk();

  const activeRole =
    searchParams.get("role") === "business" ? "business" : "client";
  const copy = LOGIN_COPY[activeRole];

  const userRole = user?.publicMetadata?.role || user?.unsafeMetadata?.role;

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;

    if (!userRole) {
      setError(ROLE_MISSING_ERROR);
    }
  }, [isSignedIn, isLoaded, userRole]);

  const handleLogin = async () => {
    try {
      setError("");
      await openSignIn({
        strategy: "oauth_google",
        forceRedirectUrl: "/dashboard",
        signUpUrl: copy.signUpUrl,
      });
    } catch (err) {
      setError(
        err?.message || "Unable to sign in with Google. Please try again."
      );
    }
  };

  return (
    <RoleAuthCardContent
      role={activeRole}
      badgeLabel={copy.badgeLabel}
      heading={copy.heading}
      subtitle={copy.subtitle}
      onGoogleAction={handleLogin}
      error={error}
      footerLines={copy.footerLines}
    />
  );
}
