import { useState, useEffect } from "react";
import { Box, List, Drawer } from "@mui/material";
import {
  GroupsOutlined,
  ChatBubbleOutline,
  SettingsOutlined,
  DashboardOutlined,
  DirectionsRunOutlined,
  GavelOutlined,
  ReceiptLongOutlined,
  LogoutOutlined,
  HelpOutlineOutlined,
} from "@mui/icons-material";
import { useNavigate, useLocation } from "react-router-dom";
import { gql, useQuery } from "@apollo/client";
import { useColors } from "../theme/colors";
import LogoutConfirmModal from "./LogoutConfirmModal";
import SidebarItem from "./SidebarItem";
import LogoBlack from "../assets/ss-logo-black.svg";
import LogoWhite from "../assets/ss-logo.svg";

const GET_SIDEBAR_CHATS = gql`
  query GetSidebarChats {
    currentMember {
      id
      chats {
        id
        messages {
          id
          createdAt
          senderType
        }
      }
    }
  }
`;

const Sidebar = ({
  mobileOnly = false,
  mobileDrawerOpen = false,
  onMobileDrawerClose = () => {},
}) => {
  const colors = useColors();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  // Layout is shared across sections — derive the section from the URL so
  // users never see member routes (every one 401s on role guards).
  const isUserSection = pathname.startsWith("/user");
  const isAdminSection = pathname.startsWith("/admin");
  const showLogout =
    pathname === "/member" || pathname.startsWith("/member/") || isAdminSection;
  const [, setReadVersion] = useState(0);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);

  const handleOpenLogout = () => {
    setLogoutModalOpen(true);

    if (mobileOnly) {
      onMobileDrawerClose();
    }
  };

  const handleCloseLogout = () => {
    setLogoutModalOpen(false);
  };

  // Poll chats periodically for members to keep unread badges fresh
  const { data: chatData } = useQuery(GET_SIDEBAR_CHATS, {
    skip: isUserSection || isAdminSection,
    fetchPolicy: "cache-and-network",
    pollInterval: 15000,
  });

  const activeChatId = pathname.startsWith("/member/chats/")
    ? pathname.replace("/member/chats/", "").split("/")[0]
    : null;

  // Mark current chat as read immediately when viewing it
  useEffect(() => {
    if (activeChatId) {
      try {
        localStorage.setItem(
          `last_read_chat_${activeChatId}`,
          String(Date.now()),
        );
        setReadVersion((v) => v + 1);
      } catch (e) {
        // ignore
      }
    }
  }, [activeChatId]);

  // Listen for read events dispatched when chats are opened or updated
  useEffect(() => {
    const handleChatRead = () => setReadVersion((v) => v + 1);
    window.addEventListener("chat_read", handleChatRead);
    window.addEventListener("storage", handleChatRead);
    return () => {
      window.removeEventListener("chat_read", handleChatRead);
      window.removeEventListener("storage", handleChatRead);
    };
  }, []);

  const chats = chatData?.currentMember?.chats || [];
  const unreadChatCount = chats.reduce((count, chat) => {
    if (!chat || !chat.id || !chat.messages || chat.messages.length === 0) {
      return count;
    }
    if (activeChatId && String(chat.id) === String(activeChatId)) {
      return count;
    }
    const sorted = [...chat.messages].sort(
      (a, b) => Number(a.createdAt) - Number(b.createdAt),
    );
    const lastMsg = sorted[sorted.length - 1];
    if (!lastMsg || lastMsg.senderType !== "USER") {
      return count;
    }
    try {
      const lastSeen = localStorage.getItem(`last_read_chat_${chat.id}`);
      if (lastSeen) {
        const lastSeenTime = Number(lastSeen);
        const msgTime = Number(lastMsg.createdAt);
        if (
          !isNaN(lastSeenTime) &&
          !isNaN(msgTime) &&
          lastSeenTime >= msgTime
        ) {
          return count;
        }
      }
    } catch (e) {
      // ignore
    }
    return count + 1;
  }, 0);

  const navItems = isAdminSection ? (
    <>
      <SidebarItem text="Disputes" icon={<GavelOutlined />} onClick={() => navigate("/admin/disputes")} />
      <SidebarItem text="Contracts & P&L" icon={<ReceiptLongOutlined />} onClick={() => navigate("/admin/contracts")} />
    </>
  ) : isUserSection ? (
    <>
      <SidebarItem
        text="Dashboard"
        icon={<DashboardOutlined />}
        onClick={() => navigate("/user/dashboard")}
      />
      <SidebarItem
        text="My Society"
        icon={<GroupsOutlined />}
        onClick={() => navigate("/mysociety")}
      />
    </>
  ) : (
    <>
      <SidebarItem
        text="Dashboard"
        icon={<DirectionsRunOutlined />}
        onClick={() => navigate("/member/dashboard")}
      />
      <SidebarItem
        text="Groups"
        icon={<GroupsOutlined />}
        onClick={() => navigate("/member/groups")}
      />
      <SidebarItem
        text="Messages"
        icon={<ChatBubbleOutline />}
        notification={unreadChatCount}
        onClick={() => navigate("/member/messages")}
      />
      <SidebarItem
        text="FAQ"
        icon={<HelpOutlineOutlined />}
        onClick={() => navigate("/member/faq")}
      />
    </>
  );

  const settingsItem = isAdminSection ? null : (
    <Box sx={{ padding: 2, borderTop: `1px solid ${colors.border}` }}>
      <SidebarItem
        text="Settings"
        icon={<SettingsOutlined />}
        onClick={() =>
          navigate(isUserSection ? "/user/settings" : "/member/settings")
        }
      />
    </Box>
  );

  const logoutItem = showLogout ? (
    <Box
      sx={
        isAdminSection
          ? { padding: 2, borderTop: `1px solid ${colors.border}` }
          : undefined
      }
    >
      <SidebarItem
        text="Log out"
        icon={<LogoutOutlined />}
        onClick={handleOpenLogout}
      />
    </Box>
  ) : null;

  const logoutModal = showLogout ? (
    <LogoutConfirmModal open={logoutModalOpen} onClose={handleCloseLogout} />
  ) : null;

  const logoBox = (
    <Box sx={{ padding: 2, textAlign: "center" }}>
      <Box
        component="img"
        src={colors.isDark ? LogoBlack : LogoWhite}
        alt="Logo"
        sx={{
          width: "80%",
          maxWidth: "300px",
          height: "auto",
          my: 4,
          cursor: "pointer",
        }}
        onClick={() =>
          navigate(
            isAdminSection
              ? "/admin/disputes"
              : isUserSection
                ? "/user/dashboard"
                : "/member/dashboard",
          )
        }
      />
    </Box>
  );

  const drawerContent = (
    <Box
      sx={{
        width: 250,
        height: "100vh",
        backgroundColor: colors.sidebarBg,
        display: "flex",
        flexDirection: "column",
      }}
      role="presentation"
      onClick={onMobileDrawerClose}
    >
      {logoBox}
      <List component="nav" aria-label="sidebar nav" sx={{ flexGrow: 1 }}>
        {navItems}
      </List>
      {settingsItem}
      {logoutItem}
    </Box>
  );

  // ── Mobile-only mode: just the controlled drawer, no hamburger ─────────────
  if (mobileOnly) {
    return (
      <>
        <Drawer
          anchor="left"
          open={mobileDrawerOpen}
          onClose={onMobileDrawerClose}
        >
          {drawerContent}
        </Drawer>

        {logoutModal}
      </>
    );
  }

  // ── Desktop mode: full sidebar column ──────────────────────────────────────
  return (
    <>
      <Box
        sx={{
          width: 250,
          height: "100vh",
          backgroundColor: colors.sidebarBg,
          display: "flex",
          flexDirection: "column",
        }}
      >
        {logoBox}

        <List component="nav" aria-label="sidebar nav" sx={{ flexGrow: 1 }}>
          {navItems}
        </List>

        {settingsItem}
        {logoutItem}
      </Box>

      {logoutModal}
    </>
  );
};

export default Sidebar;
