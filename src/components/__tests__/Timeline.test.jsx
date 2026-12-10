import React from "react";
import { render, screen } from "@testing-library/react";
import { createTheme, ThemeProvider } from "@mui/material/styles";
import { describe, expect, it } from "vitest";
import Timeline from "../Timeline";

const renderTimeline = (events) =>
  render(
    <ThemeProvider theme={createTheme({ palette: { mode: "light" } })}>
      <Timeline events={events} />
    </ThemeProvider>
  );

describe("Timeline deferred return-label events", () => {
  it("shows readable labels and failure reasons for outbound label events", () => {
    renderTimeline([
      {
        event: "OUTBOUND_LABEL_FAILED",
        date: "2026-12-04T12:00:00.000Z",
        actor: "system",
        reason: "Shippo carrier down",
      },
      {
        event: "OUTBOUND_SERVICE_FALLBACK",
        date: "2026-12-04T12:01:00.000Z",
        actor: "system",
        reason: "Requested usps_priority; used usps_ground_advantage",
      },
      {
        event: "RETURN_ADDRESS_UPDATED",
        date: "2026-12-04T12:02:00.000Z",
        actor: "admin:1",
      },
    ]);

    expect(screen.getByText("Return Label Delayed")).toBeInTheDocument();
    expect(screen.getByText("Shippo carrier down")).toBeInTheDocument();
    expect(screen.getByText("Return Shipping Service Changed")).toBeInTheDocument();
    expect(screen.getByText("Return Address Updated")).toBeInTheDocument();
    expect(screen.getAllByText("ADMIN").length).toBeGreaterThan(0);
  });

  it("keeps the empty state", () => {
    renderTimeline([]);
    expect(screen.getByText("No updates yet.")).toBeInTheDocument();
  });
});
