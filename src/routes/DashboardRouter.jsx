import React, { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useUser } from "@clerk/clerk-react";

const DashboardRouter = () => {
  const { user } = useUser();
  const navigate = useNavigate();

  useEffect(() => {
    if (user) {
      // Never trust client-writable unsafeMetadata for the "admin" role.
      const unsafeRole = user.unsafeMetadata?.role;
      const role = user.publicMetadata?.role ?? (unsafeRole === "admin" ? null : unsafeRole);
      if (role === "member") {
        navigate("/member/dashboard");
      } else if (role === "client") {
        navigate("/user/dashboard");
      } else if (role === "admin") {
        navigate("/admin/disputes");
      } else {
        navigate("/error"); 
      }
    }
  }, [user, navigate]);

  return null;
};

export default DashboardRouter;
