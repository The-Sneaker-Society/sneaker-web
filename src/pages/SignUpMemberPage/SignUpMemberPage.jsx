import React, { useEffect, useState } from "react";
import { useClerk, useUser } from "@clerk/clerk-react";
import {
  ROLE_MISSING_ERROR,
  RoleAuthCardContent,
} from "../../components/RoleAuthShell";

const SignUpMember = () => {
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
        unsafeMetadata: { role: "member" },
        forceRedirectUrl: "/member/generate",
        signInForceRedirectUrl: "/dashboard",
        signInUrl: "/login?role=business",
      });
    } catch (err) {
      setError(
        err?.message || "Unable to sign up with Google. Please try again."
      );
    }
  };

  return (
    <RoleAuthCardContent
      role="business"
      badgeLabel="FOR BUSINESSES"
      heading="Create your business profile"
      subtitle="Join The Sneaker Society to manage your sneaker-service business, organize client work, and connect with the community."
      onGoogleAction={handleGoogleSignUp}
      error={error}
      footerLines={[
        {
          prompt: "Already have an account?",
          linkLabel: "Log in",
          linkTo: "/login?role=business",
        },
      ]}
    />
  );
};

export default SignUpMember;
