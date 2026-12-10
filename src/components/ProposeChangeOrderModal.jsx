import React, { useState, useEffect } from "react";
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Box,
  Typography,
  Button,
  TextField,
  Alert,
  Divider,
  CircularProgress,
  IconButton,
  Paper,
} from "@mui/material";
import { FiUpload, FiX, FiTool, FiPlusCircle, FiInfo } from "react-icons/fi";
import { useImageUploader } from "../hooks/useImageUploader";
import ImagePreviewDialog from "./ImagePreviewDialog";

const PLATFORM_FEE_RATE = 0.15;
const MIN_CHANGE_ORDER_AMOUNT = 5;
const MAX_EVIDENCE_PHOTOS = 8;

const ProposeChangeOrderModal = ({
  open,
  onClose,
  contract,
  onSubmit,
  isSubmitting = false,
}) => {
  const [type, setType] = useState("SCOPE_EXPANSION");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [amountInput, setAmountInput] = useState("");
  const [evidencePhotos, setEvidencePhotos] = useState([]);
  const [uploadError, setUploadError] = useState(null);
  const [submitError, setSubmitError] = useState(null);
  const [localSubmitting, setLocalSubmitting] = useState(false);
  const [previewUrl, setPreviewUrl] = useState(null);

  const { upload, loading: uploading } = useImageUploader();

  useEffect(() => {
    if (open) {
      setSubmitError(null);
      setUploadError(null);
    }
  }, [open]);

  const unboxingCount = contract?.unboxingPhotos?.length || 0;
  const needsUnboxing =
    contract?.status === "ARRIVED_AT_MEMBER" && unboxingCount < 3;

  const parsedAmount = parseFloat(amountInput);
  const validAmount = Number.isFinite(parsedAmount) && parsedAmount >= MIN_CHANGE_ORDER_AMOUNT;
  const gross = Number.isFinite(parsedAmount) && parsedAmount > 0 ? parsedAmount : 0;
  const platformFee = Math.round(gross * PLATFORM_FEE_RATE * 100) / 100;
  const payoutAmount = Math.round((gross - platformFee) * 100) / 100;

  const isScopeExpansion = type === "SCOPE_EXPANSION";
  const busy = uploading || isSubmitting || localSubmitting;

  const clientValidationError = (() => {
    if (isScopeExpansion && needsUnboxing) {
      return `Upload at least 3 unboxing photos before proposing a scope expansion (${unboxingCount}/3 uploaded).`;
    }
    if (!title.trim()) return null; // checked on submit or disabled state
    if (amountInput !== "" && !validAmount) {
      return `Minimum change order amount is $${MIN_CHANGE_ORDER_AMOUNT.toFixed(2)}.`;
    }
    return null;
  })();

  const canSubmit =
    !busy &&
    Boolean(title.trim()) &&
    validAmount &&
    (!isScopeExpansion || (!needsUnboxing && Boolean(description.trim()) && evidencePhotos.length >= 1));

  const resetForm = () => {
    setType("SCOPE_EXPANSION");
    setTitle("");
    setDescription("");
    setAmountInput("");
    setEvidencePhotos([]);
    setUploadError(null);
    setSubmitError(null);
  };

  const handleClose = () => {
    if (busy) return;
    onClose?.();
  };

  const handlePhotoSelect = async (e) => {
    const files = Array.from(e.target.files ?? []).slice(
      0,
      Math.max(0, MAX_EVIDENCE_PHOTOS - evidencePhotos.length)
    );
    e.target.value = "";
    if (files.length === 0) return;

    setUploadError(null);
    try {
      const uploadedUrls = [];
      for (const file of files) {
        const confirmed = await upload(file);
        if (confirmed?.url) uploadedUrls.push(confirmed.url);
        else if (confirmed?.key) uploadedUrls.push(confirmed.key);
      }
      if (uploadedUrls.length > 0) {
        setEvidencePhotos((prev) => [...prev, ...uploadedUrls]);
      }
    } catch (err) {
      setUploadError(err?.message || "Photo upload failed. Please try again.");
    }
  };

  const handleRemovePhoto = (indexToRemove) => {
    setEvidencePhotos((prev) => prev.filter((_, idx) => idx !== indexToRemove));
  };

  const handleSubmit = async () => {
    setSubmitError(null);

    if (!title.trim()) {
      setSubmitError("Please enter a short title for this change order.");
      return;
    }
    if (!validAmount) {
      setSubmitError(`Amount must be at least $${MIN_CHANGE_ORDER_AMOUNT.toFixed(2)}.`);
      return;
    }
    if (isScopeExpansion && needsUnboxing) {
      setSubmitError(
        `Please upload at least 3 unboxing photos on the contract page before proposing a scope expansion (${unboxingCount}/3 uploaded).`
      );
      return;
    }
    if (isScopeExpansion && !description.trim()) {
      setSubmitError("Scope expansions require a description explaining the additional work discovered.");
      return;
    }
    if (isScopeExpansion && evidencePhotos.length < 1) {
      setSubmitError("Scope expansions require at least 1 evidence photo.");
      return;
    }

    const input = {
      contractId: contract?.id,
      type,
      title: title.trim(),
      description: description.trim() || null,
      amount: Math.round(parsedAmount * 100) / 100,
      evidencePhotos,
    };

    setLocalSubmitting(true);
    try {
      await onSubmit(input);
      resetForm();
      onClose?.();
    } catch (err) {
      setSubmitError(err?.message || "Failed to propose change order. Please try again.");
    } finally {
      setLocalSubmitting(false);
    }
  };

  return (
    <>
      <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 800, pb: 1 }}>
          Propose Change Order / Add-On
        </DialogTitle>

        <DialogContent dividers>
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2.25 }}>
            {/* Type Selector */}
            <Box>
              <Typography variant="caption" fontWeight={700} color="text.secondary" sx={{ display: "block", mb: 1 }}>
                CHANGE ORDER TYPE
              </Typography>
              <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 1.25 }}>
                <Paper
                  variant="outlined"
                  onClick={() => !busy && setType("SCOPE_EXPANSION")}
                  sx={{
                    p: 1.5,
                    borderRadius: 2,
                    cursor: busy ? "default" : "pointer",
                    borderWidth: type === "SCOPE_EXPANSION" ? 2 : 1,
                    borderColor: type === "SCOPE_EXPANSION" ? "#EA580C" : "divider",
                    bgcolor: type === "SCOPE_EXPANSION" ? "rgba(234, 88, 12, 0.06)" : "background.paper",
                  }}
                >
                  <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 0.5 }}>
                    <FiTool size={16} color="#EA580C" />
                    <Typography variant="subtitle2" fontWeight={800}>
                      Scope Expansion
                    </Typography>
                  </Box>
                  <Typography variant="caption" color="text.secondary" sx={{ display: "block", lineHeight: 1.35 }}>
                    Hidden damage or extra repair discovered after arrival. Requires description &amp; photo(s).
                  </Typography>
                </Paper>

                <Paper
                  variant="outlined"
                  onClick={() => !busy && setType("UPSELL")}
                  sx={{
                    p: 1.5,
                    borderRadius: 2,
                    cursor: busy ? "default" : "pointer",
                    borderWidth: type === "UPSELL" ? 2 : 1,
                    borderColor: type === "UPSELL" ? "#2563EB" : "divider",
                    bgcolor: type === "UPSELL" ? "rgba(37, 99, 235, 0.06)" : "background.paper",
                  }}
                >
                  <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 0.5 }}>
                    <FiPlusCircle size={16} color="#2563EB" />
                    <Typography variant="subtitle2" fontWeight={800}>
                      Optional Add-On
                    </Typography>
                  </Box>
                  <Typography variant="caption" color="text.secondary" sx={{ display: "block", lineHeight: 1.35 }}>
                    Optional extras like laces, waterproofing, or stain guard. Zero friction if declined.
                  </Typography>
                </Paper>
              </Box>
            </Box>

            {/* Unboxing Gate Warning */}
            {needsUnboxing && (
              <Alert severity="warning" sx={{ borderRadius: 2 }}>
                <strong>Unboxing photos required for Scope Expansion:</strong> This order is in{" "}
                <strong>Arrived at Restorer</strong> with {unboxingCount}/3 unboxing photos uploaded.
                Upload at least 3 unboxing photos on the contract page before proposing a Scope Expansion
                (Optional Add-Ons are still allowed).
              </Alert>
            )}

            {/* Title */}
            <TextField
              label="Title"
              placeholder={
                isScopeExpansion
                  ? "e.g. Midsole reglue & hidden heel separation"
                  : "e.g. Replacement waxed laces + waterproof coat"
              }
              fullWidth
              size="small"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={busy}
            />

            {/* Description */}
            <TextField
              label={isScopeExpansion ? "Description (required)" : "Description (optional)"}
              placeholder={
                isScopeExpansion
                  ? "Explain what you found upon inspection and what additional work is included..."
                  : "Describe the optional add-on..."
              }
              fullWidth
              multiline
              rows={3}
              size="small"
              required={isScopeExpansion}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={busy}
            />

            {/* Amount */}
            <TextField
              label="Supplemental Amount ($)"
              type="number"
              size="small"
              required
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              disabled={busy}
              inputProps={{ min: MIN_CHANGE_ORDER_AMOUNT, step: "0.01" }}
              InputProps={{
                startAdornment: (
                  <Typography sx={{ mr: 0.5, fontWeight: 700, color: "text.secondary" }}>$</Typography>
                ),
              }}
              helperText={`Minimum $${MIN_CHANGE_ORDER_AMOUNT.toFixed(2)}`}
              error={amountInput !== "" && !validAmount}
            />

            {/* Live Payout Breakdown */}
            <Paper variant="outlined" sx={{ p: 2, borderRadius: 2, bgcolor: "action.hover" }}>
              <Typography variant="caption" fontWeight={800} color="text.secondary" sx={{ display: "block", mb: 1 }}>
                PAYOUT SUMMARY
              </Typography>
              <Box sx={{ display: "flex", justifyContent: "space-between", mb: 0.5 }}>
                <Typography variant="body2" color="text.secondary">Added service</Typography>
                <Typography variant="body2" fontWeight={700}>${gross.toFixed(2)}</Typography>
              </Box>
              <Box sx={{ display: "flex", justifyContent: "space-between", mb: 0.75 }}>
                <Typography variant="body2" color="text.secondary">Platform fee</Typography>
                <Typography variant="body2" color="text.secondary" fontWeight={500}>
                  −${platformFee.toFixed(2)}
                </Typography>
              </Box>
              <Divider sx={{ my: 0.75 }} />
              <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <Typography variant="body2" fontWeight={800}>Estimated Additional Payout</Typography>
                <Typography variant="subtitle1" fontWeight={800} color="success.main">
                  ${payoutAmount.toFixed(2)}
                </Typography>
              </Box>
              <Box sx={{ display: "flex", alignItems: "flex-start", gap: 0.75, mt: 1 }}>
                <FiInfo size={13} style={{ flexShrink: 0, marginTop: 2 }} />
                <Typography variant="caption" color="text.secondary">
                  Added to your payout when the order completes. No extra shipping or insurance charged.
                </Typography>
              </Box>
            </Paper>

            {/* Evidence Photo Uploader */}
            <Box>
              <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mb: 1 }}>
                <Typography variant="caption" fontWeight={700} color="text.secondary">
                  EVIDENCE PHOTOS {isScopeExpansion ? "(REQUIRED — AT LEAST 1)" : "(OPTIONAL)"}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {evidencePhotos.length}/{MAX_EVIDENCE_PHOTOS}
                </Typography>
              </Box>

              {evidencePhotos.length > 0 && (
                <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mb: 1.25 }}>
                  {evidencePhotos.map((url, idx) => (
                    <Box key={`${url}-${idx}`} sx={{ position: "relative", width: 84, height: 84 }}>
                      <Box
                        component="img"
                        src={url}
                        alt={`Evidence ${idx + 1}`}
                        onClick={() => setPreviewUrl(url)}
                        sx={{
                          width: "100%",
                          height: "100%",
                          objectFit: "cover",
                          borderRadius: 1.5,
                          cursor: "pointer",
                          border: "1px solid",
                          borderColor: "divider",
                        }}
                      />
                      <IconButton
                        size="small"
                        disabled={busy}
                        onClick={() => handleRemovePhoto(idx)}
                        sx={{
                          position: "absolute",
                          top: -6,
                          right: -6,
                          bgcolor: "error.main",
                          color: "#fff",
                          width: 22,
                          height: 22,
                          "&:hover": { bgcolor: "error.dark" },
                        }}
                      >
                        <FiX size={12} />
                      </IconButton>
                    </Box>
                  ))}
                </Box>
              )}

              {evidencePhotos.length < MAX_EVIDENCE_PHOTOS && (
                <Button
                  variant="outlined"
                  size="small"
                  component="label"
                  disabled={busy}
                  startIcon={uploading ? <CircularProgress size={14} /> : <FiUpload size={14} />}
                  sx={{ textTransform: "none", fontWeight: 700, borderRadius: 2 }}
                >
                  {uploading ? "Uploading..." : evidencePhotos.length === 0 ? "Upload Photos" : "Add More Photos"}
                  <input type="file" accept="image/*" multiple hidden onChange={handlePhotoSelect} />
                </Button>
              )}

              {uploadError && (
                <Alert severity="error" sx={{ mt: 1, borderRadius: 2 }}>
                  {uploadError}
                </Alert>
              )}
            </Box>

            {clientValidationError && !needsUnboxing && !submitError && (
              <Alert severity="warning" sx={{ borderRadius: 2 }}>
                {clientValidationError}
              </Alert>
            )}

            {submitError && (
              <Alert severity="error" sx={{ borderRadius: 2 }}>
                {submitError}
              </Alert>
            )}
          </Box>
        </DialogContent>

        <DialogActions sx={{ px: 3, py: 2, gap: 1 }}>
          <Button onClick={handleClose} disabled={busy} sx={{ textTransform: "none", fontWeight: 600 }}>
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={handleSubmit}
            disabled={!canSubmit}
            startIcon={isSubmitting || localSubmitting ? <CircularProgress size={16} color="inherit" /> : null}
            sx={{
              bgcolor: "#FFD100",
              color: "#000",
              fontWeight: 800,
              textTransform: "none",
              borderRadius: 2,
              px: 3,
              "&:hover": { bgcolor: "#E6BC00" },
              "&:disabled": { bgcolor: "action.disabledBackground", color: "action.disabled" },
            }}
          >
            {isSubmitting || localSubmitting ? "Sending Proposal..." : "Send Proposal"}
          </Button>
        </DialogActions>
      </Dialog>

      <ImagePreviewDialog
        open={Boolean(previewUrl)}
        url={previewUrl}
        onClose={() => setPreviewUrl(null)}
      />
    </>
  );
};

export default ProposeChangeOrderModal;
