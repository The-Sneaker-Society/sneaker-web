import React from "react";
import { Box, Typography, Card, CardMedia, IconButton, Accordion, AccordionSummary, AccordionDetails } from "@mui/material";
import { FiZoomIn, FiChevronDown } from "react-icons/fi";

const INTAKE_SECTION_LABELS = {
  sizeTag: "Size Tag",
  boxLabel: "Box Label",
  leftSide: "Left Side",
  rightSide: "Right Side",
  topView: "Top View",
  bottomView: "Bottom View",
  frontView: "Front View",
  backView: "Back View",
  inside: "Inside of Shoe",
  tongue: "Tongue",
  box: "Box Condition",
  other: "Other Areas",
};

/**
 * Shared evidence strip — renders the SAME timeline-ordered sections on both
 * parties' contract views with no role filtering (plan-escrow-dispute §5):
 * intake → packaging → unboxing → completion.
 */
export default function EvidenceStrip({ contract, onPreview }) {
  const intakePhotos = React.useMemo(() => {
    const groups = contract?.shoeDetails?.photos;
    if (!groups || typeof groups !== "object") return [];
    const preferredOrder = Object.keys(INTAKE_SECTION_LABELS);
    const keys = [
      ...preferredOrder.filter((k) => Object.prototype.hasOwnProperty.call(groups, k)),
      ...Object.keys(groups).filter((k) => !preferredOrder.includes(k)),
    ];
    return keys.flatMap((section) => {
      const photos = groups[section];
      return Array.isArray(photos)
        ? photos
            .map((p) => (typeof p === "string" ? p : p?.url))
            .filter(Boolean)
            .map((url) => ({
              url,
              caption: INTAKE_SECTION_LABELS[section] || section,
            }))
        : [];
    });
  }, [contract]);

  const toItems = (urls) => (urls ?? []).filter(Boolean).map((url) => ({ url, caption: null }));

  const sections = [
    { label: "Intake (pre-ship condition)", photos: intakePhotos },
    { label: "Packaging (as shipped)", photos: toItems(contract?.packagingPhotos) },
    { label: "Unboxing (as arrived)", photos: toItems(contract?.unboxingPhotos) },
    { label: "Return packing (as returned)", photos: toItems(contract?.returnPackagingPhotos) },
    { label: "Finished work", photos: toItems(contract?.completionPhotos) },
  ].filter((s) => s.photos?.length > 0);

  if (sections.length === 0) return null;

  return (
    <Accordion variant="outlined" sx={{ mb: 2 }} defaultExpanded>
      <AccordionSummary expandIcon={<FiChevronDown />}>
        <Typography variant="h6" fontWeight={600}>
          Shared evidence
        </Typography>
      </AccordionSummary>
      <AccordionDetails>
        {sections.map(({ label, photos }) => (
          <Box key={label} sx={{ mb: 1.5, "&:last-child": { mb: 0 } }}>
            <Typography variant="body1" color="text.secondary" fontWeight={600} sx={{ mb: 1 }}>
              {label}
            </Typography>
            <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mt: 0.5 }}>
              {photos.map(({ url, caption }, idx) => (
                <Card key={`${label}-${idx}`} sx={{ width: 160, position: "relative" }}>
                  <CardMedia
                    component="img"
                    height="120"
                    image={url}
                    alt={caption ? `${caption} ${idx + 1}` : `${label} ${idx + 1}`}
                    sx={{ objectFit: "cover" }}
                  />
                  {caption && (
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      fontWeight={600}
                      sx={{ display: "block", px: 1, py: 0.5 }}
                      noWrap
                    >
                      {caption}
                    </Typography>
                  )}
                  {onPreview && (
                    <IconButton
                      onClick={() => onPreview(url)}
                      size="small"
                      sx={{
                        position: "absolute",
                        top: 4,
                        left: 4,
                        bgcolor: "rgba(0,0,0,0.45)",
                        color: "common.white",
                      }}
                    >
                      <FiZoomIn size={14} />
                    </IconButton>
                  )}
                </Card>
              ))}
            </Box>
          </Box>
        ))}
      </AccordionDetails>
    </Accordion>
  );
}
