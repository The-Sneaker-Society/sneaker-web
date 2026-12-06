import React, { useState, useRef, useEffect } from "react";
import {
  Box,
  TextField,
  Avatar,
  Paper,
  Typography,
  IconButton,
  CircularProgress,
  Button,
  Collapse,
  Tooltip,
  Alert,
} from "@mui/material";
import { FiSend, FiArrowLeft, FiDollarSign, FiX, FiPlusCircle } from "react-icons/fi";
import { format } from "date-fns";
import { useNavigate } from "react-router-dom";
import PriceProposalBubble from "./PriceProposalBubble";
import PricePreviewModal from "./PricePreviewModal";
import ChangeOrderProposalBubble from "./ChangeOrderProposalBubble";
import ProposeChangeOrderModal from "../../components/ProposeChangeOrderModal";
import { isLivePendingChangeOrder } from "../../components/ChangeOrdersSummaryCard";

const Chat = ({
  messages,
  sendMessage,
  proposePrice,
  proposeChangeOrder,
  declineChangeOrder,
  cancelChangeOrder,
  isSending,
  setIsSending,
  isProposing,
  isProposingChangeOrder,
  currentUser,
  otherUserName,
  contractId,
  contract,
  canCheckout,
  canPropose,
  contractOrderRef,
}) => {
  const navigate = useNavigate();
  const [newMessage, setNewMessage] = useState("");
  const [showPriceInput, setShowPriceInput] = useState(false);
  const [priceAmount, setPriceAmount] = useState("");
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [showChangeOrderModal, setShowChangeOrderModal] = useState(false);
  const [pendingPrice, setPendingPrice] = useState(null);
  const messageEndRef = useRef(null);
  const inputRef = useRef(null);
  const priceInputRef = useRef(null);

  const scrollToBottom = () => {
    messageEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.focus();
    }
  }, [isSending]);

  useEffect(() => {
    if (showPriceInput && priceInputRef.current) {
      priceInputRef.current.focus();
    }
  }, [showPriceInput]);

  const handleSend = async () => {
    if (newMessage.trim()) {
      setIsSending(true);
      try {
        await sendMessage(newMessage.trim());
        setNewMessage("");
        inputRef.current?.focus();
      } catch (error) {
        console.error("Failed to send message:", error);
      } finally {
        setIsSending(false);
      }
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleProposePrice = async () => {
    const amount = parseFloat(priceAmount);
    if (!amount || amount <= 0) return;
    setPendingPrice(amount);
    setShowPreviewModal(true);
  };

  const handleConfirmPrice = async () => {
    if (!pendingPrice) return;
    try {
      await proposePrice(pendingPrice);
      setShowPreviewModal(false);
      setShowPriceInput(false);
      setPriceAmount("");
      setPendingPrice(null);
    } catch (err) {
      console.error("Failed to propose price:", err);
    }
  };

  const hasPendingProposal = messages.some(
    (m) => m.type === "PRICE_PROPOSAL" && m.metadata?.status === "pending"
  );

  const isCanceled = contract?.status === "CANCELED";

  const canProposeChangeOrder = Boolean(
    !isCanceled &&
      canPropose &&
      proposeChangeOrder &&
      contract &&
      ["ARRIVED_AT_MEMBER", "WORK_IN_PROGRESS"].includes(contract.status)
  );

  const hasPendingChangeOrder = (contract?.changeOrders || []).some(isLivePendingChangeOrder);

  const initials = otherUserName
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  return (
    <Box sx={{ height: "100%", display: "flex", flexDirection: "column", bgcolor: "background.default" }}>
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 1.5,
          px: 2.5,
          py: 1.5,
          borderBottom: 1,
          borderColor: "divider",
          bgcolor: "background.paper",
        }}
      >
        <IconButton size="small" onClick={() => navigate(-1)}>
          <FiArrowLeft size={20} />
        </IconButton>
        <Avatar sx={{ width: 36, height: 36, bgcolor: "#D4AC0D", fontSize: "0.8rem", fontWeight: 700 }}>
          {initials || "?"}
        </Avatar>
        <Box sx={{ flex: 1 }}>
          <Typography variant="subtitle2" fontWeight={700} lineHeight={1.2}>
            {otherUserName}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Chat
          </Typography>
        </Box>
      </Box>

      {isCanceled && (
        <Box sx={{ px: 2.5, pt: 2 }}>
          <Alert severity="info" sx={{ borderRadius: 2 }}>
            This order has been canceled. Messaging is closed — please reach out to
            support@thesneakersociety.com if you have any questions.
          </Alert>
        </Box>
      )}

      <Box sx={{ flex: 1, overflowY: "auto", px: 2.5, py: 2, display: "flex", flexDirection: "column", gap: 1.25 }}>
        {messages.map((message) => {
          const isMine = message.senderId === currentUser;
          const isPriceProposal = message.type === "PRICE_PROPOSAL";
          const isChangeOrderProposal = message.type === "CHANGE_ORDER_PROPOSAL";

          if (isChangeOrderProposal) {
            return (
              <Box
                key={message.id}
                sx={{
                  display: "flex",
                  alignItems: "flex-end",
                  gap: 1,
                  flexDirection: isMine ? "row-reverse" : "row",
                }}
              >
                <Avatar
                  sx={{
                    width: 28,
                    height: 28,
                    bgcolor: isMine ? "#D4AC0D" : "grey.500",
                    fontSize: "0.65rem",
                    fontWeight: 700,
                    flexShrink: 0,
                  }}
                >
                  {isMine ? "M" : initials || "?"}
                </Avatar>
                <ChangeOrderProposalBubble
                  metadata={message.metadata}
                  isMine={isMine}
                  canCheckout={canCheckout && !isCanceled}
                  canPropose={canPropose && !isCanceled}
                  onDeclineChangeOrder={declineChangeOrder}
                  onCancelChangeOrder={cancelChangeOrder}
                />
              </Box>
            );
          }

          if (isPriceProposal) {
            return (
              <Box
                key={message.id}
                sx={{
                  display: "flex",
                  alignItems: "flex-end",
                  gap: 1,
                  flexDirection: isMine ? "row-reverse" : "row",
                }}
              >
                <Avatar
                  sx={{
                    width: 28,
                    height: 28,
                    bgcolor: isMine ? "#D4AC0D" : "grey.500",
                    fontSize: "0.65rem",
                    fontWeight: 700,
                    flexShrink: 0,
                  }}
                >
                  {isMine ? "M" : initials || "?"}
                </Avatar>
                <PriceProposalBubble
                  metadata={message.metadata}
                  isMine={isMine}
                  contractId={contractId}
                  contractOrderRef={contractOrderRef}
                  canCheckout={canCheckout && !isCanceled}
                />
              </Box>
            );
          }

          return (
            <Box
              key={message.id}
              sx={{
                display: "flex",
                alignItems: "flex-end",
                gap: 1,
                flexDirection: isMine ? "row-reverse" : "row",
              }}
            >
              <Avatar
                sx={{
                  width: 28,
                  height: 28,
                  bgcolor: isMine ? "#D4AC0D" : "grey.500",
                  fontSize: "0.65rem",
                  fontWeight: 700,
                  flexShrink: 0,
                }}
              >
                {isMine ? "M" : initials || "?"}
              </Avatar>
              <Box sx={{ maxWidth: "70%", minWidth: 80 }}>
                <Paper
                  elevation={0}
                  sx={{
                    px: 2,
                    py: 1.25,
                    bgcolor: isMine ? "#D4AC0D" : "background.paper",
                    color: isMine ? "#000" : "text.primary",
                    borderRadius: isMine ? "16px 16px 4px 16px" : "16px 16px 16px 4px",
                  }}
                >
                  <Typography variant="body2">{message.content}</Typography>
                </Paper>
                <Typography
                  variant="caption"
                  color="text.disabled"
                  sx={{ display: "block", mt: 0.25, textAlign: isMine ? "right" : "left", px: 0.5 }}
                >
                  {message.createdAt ? format(new Date(Number(message.createdAt)), "h:mm a") : ""}
                </Typography>
              </Box>
            </Box>
          );
        })}
        <div ref={messageEndRef} />
      </Box>

      {isCanceled ? (
        <Box sx={{ px: 2.5, py: 2, borderTop: 1, borderColor: "divider", bgcolor: "background.paper" }}>
          <Typography variant="body2" color="text.secondary">
            Messaging is closed for this order.
          </Typography>
        </Box>
      ) : (
      <Box sx={{ px: 2.5, py: 2, borderTop: 1, borderColor: "divider", bgcolor: "background.paper" }}>
        {canProposeChangeOrder && (
          <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1.25, flexWrap: "wrap" }}>
            <Tooltip
              title={
                hasPendingChangeOrder
                  ? "A change order is already pending payment. Wait for customer response or cancel it first."
                  : "Propose a scope expansion or optional add-on for this order"
              }
            >
              <span>
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<FiPlusCircle size={15} />}
                  disabled={hasPendingChangeOrder}
                  onClick={() => setShowChangeOrderModal(true)}
                  sx={{
                    textTransform: "none",
                    fontWeight: 700,
                    borderRadius: 2,
                    borderColor: hasPendingChangeOrder ? "divider" : "#D4AC0D",
                    color: hasPendingChangeOrder ? "text.disabled" : "text.primary",
                    "&:hover": {
                      borderColor: "#FFD100",
                      bgcolor: "rgba(255, 209, 0, 0.1)",
                    },
                  }}
                >
                  Add Service
                </Button>
              </span>
            </Tooltip>
            {hasPendingChangeOrder && (
              <Typography variant="caption" color="text.secondary">
                A change order is already pending customer response.
              </Typography>
            )}
          </Box>
        )}

        {canPropose && (
        <Collapse in={showPriceInput}>
          <Box sx={{ display: "flex", gap: 1, mb: 1.5, alignItems: "center" }}>
            <TextField
              inputRef={priceInputRef}
              size="small"
              type="number"
              value={priceAmount}
              onChange={(e) => setPriceAmount(e.target.value)}
              placeholder="Enter amount..."
              InputProps={{
                startAdornment: (
                  <Typography sx={{ mr: 0.5, fontWeight: 600, color: "text.secondary" }}>$</Typography>
                ),
              }}
              sx={{
                flex: 1,
                "& .MuiOutlinedInput-root": { borderRadius: 3 },
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleProposePrice();
              }}
            />
            <Button
              onClick={handleProposePrice}
              disabled={!priceAmount || parseFloat(priceAmount) <= 0 || isProposing}
              sx={{
                bgcolor: "#FFD100",
                color: "#000",
                fontWeight: 700,
                textTransform: "none",
                borderRadius: 2,
                px: 2,
                minWidth: 80,
                "&:hover": { bgcolor: "#E6BC00" },
                "&:disabled": { bgcolor: "action.disabledBackground", color: "action.disabled" },
              }}
            >
              {isProposing ? <CircularProgress size={18} sx={{ color: "#000" }} /> : "Send"}
            </Button>
            <IconButton size="small" onClick={() => { setShowPriceInput(false); setPriceAmount(""); }}>
              <FiX size={18} />
            </IconButton>
          </Box>
        </Collapse>
        )}

        <Box sx={{ display: "flex", gap: 1, alignItems: "flex-end" }}>
          <TextField
            inputRef={inputRef}
            fullWidth
            multiline
            maxRows={4}
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            onKeyDown={handleKeyPress}
            placeholder="Type a message..."
            variant="outlined"
            size="small"
            disabled={isSending}
            sx={{
              "& .MuiOutlinedInput-root": {
                borderRadius: 3,
              },
            }}
          />
          {canPropose && (
          <Button
            onClick={() => setShowPriceInput((v) => !v)}
            sx={{
              minWidth: 44,
              height: 44,
              bgcolor: showPriceInput ? "#FFD100" : "transparent",
              color: showPriceInput ? "#000" : "text.secondary",
              borderRadius: 2,
              border: "1px solid",
              borderColor: showPriceInput ? "#FFD100" : "divider",
              "&:hover": { bgcolor: showPriceInput ? "#E6BC00" : "action.hover" },
            }}
          >
            <FiDollarSign size={18} />
          </Button>
          )}
          <IconButton
            aria-label="Send message"
            onClick={handleSend}
            disabled={!newMessage.trim() || isSending}
            sx={{
              bgcolor: "#FFD100",
              color: "#000",
              borderRadius: 2,
              width: 44,
              height: 44,
              "&:hover": { bgcolor: "#E6BC00" },
              "&:disabled": { bgcolor: "action.disabledBackground", color: "action.disabled" },
            }}
          >
            {isSending ? <CircularProgress size={20} sx={{ color: "#000" }} /> : <FiSend size={18} />}
          </IconButton>
        </Box>
      </Box>
      )}

      {canPropose && !isCanceled && (
      <PricePreviewModal
        open={showPreviewModal}
        price={pendingPrice}
        onConfirm={handleConfirmPrice}
        onClose={() => { setShowPreviewModal(false); setPendingPrice(null); }}
        isProposing={isProposing}
        hasPendingProposal={hasPendingProposal}
      />
      )}

      {canProposeChangeOrder && (
        <ProposeChangeOrderModal
          open={showChangeOrderModal}
          onClose={() => setShowChangeOrderModal(false)}
          contract={{ ...contract, id: contract?.id || contractId }}
          onSubmit={proposeChangeOrder}
          isSubmitting={isProposingChangeOrder}
        />
      )}
    </Box>
  );
};

export default Chat;
