import React, { useEffect, useState } from "react";
import { useClerk, useUser } from "@clerk/clerk-react";
import {
  ROLE_MISSING_ERROR,
  RoleAuthCardContent,
} from "../../components/RoleAuthShell";

const SignUpUser = () => {
  const [error, setError] = useState("");
  const { isLoaded, isSignedIn, user } = useUser();
  const { openSignUp } = useClerk();

  const role = user?.publicMetadata?.role || user?.unsafeMetadata?.role;

  useEffect(() => {
    if (isLoaded && isSignedIn && !role) {
      setError(ROLE_MISSING_ERROR);
    }
  }, [isLoaded, isSignedIn, role]);

  const handleGoogleSignUp = async () => {
    try {
      setError("");

      // NOTE: only unsafeMetadata is accepted by the browser SDK —
      // publicMetadata must be set server-side (Clerk Backend API).
      // Role precedence (public ?? unsafe) is resolved in chicago auth.js.
      await openSignUp({
        strategy: "oauth_google",
        unsafeMetadata: { role: "client" },
        forceRedirectUrl: "/user/signup-info",
        signInForceRedirectUrl: "/user/dashboard",
        signInUrl: "/login?role=client",
      });
    } catch (err) {
      setError(
        err?.message || "Unable to sign up with Google. Please try again."
      );
    }
  };

  return (
    <RoleAuthCardContent
      role="client"
      badgeLabel="FOR CLIENTS"
      heading="Find the right sneaker service"
      subtitle="Create a client account to discover sneaker-service professionals, submit service inquiries, and keep track of your service relationships."
      onGoogleAction={handleGoogleSignUp}
      error={error}
      footerLines={[
        {
          prompt: "Are you a sneaker-service professional?",
          linkLabel: "Create a business profile",
          linkTo: "/member/signup",
        },
        {
          prompt: "Already have an account?",
          linkLabel: "Log in",
          linkTo: "/login?role=client",
        },
      ]}
    />
  );
};

export default SignUpUser;
