import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BuildProgress } from "./BuildProgress";

describe("BuildProgress", () => {
  describe("initial build stages", () => {
    it("shows all stages faded when stage is null", () => {
      const { container } = render(<BuildProgress stage={null} />);
      expect(screen.getByText("Exploring ideas")).toBeInTheDocument();
      expect(screen.getByText("Building your game")).toBeInTheDocument();
      expect(screen.getByText("Play testing")).toBeInTheDocument();
      expect(screen.getByText("Ready to play!")).toBeInTheDocument();
      // All rows should be faded (text-muted-foreground/30), none highlighted or complete
      const rows = container.querySelectorAll(".space-y-1\\.5 > div");
      for (const row of rows) {
        expect(row).not.toHaveClass("text-foreground");
        expect(row).not.toHaveClass("text-primary");
      }
    });

    it("highlights first stage when stage is researching", () => {
      const { container } = render(<BuildProgress stage="researching" />);
      // First stage row should have text-foreground (current), others text-muted-foreground/30
      const rows = container.querySelectorAll(".space-y-1\\.5 > div");
      expect(rows[0]).toHaveClass("text-foreground");
      expect(rows[1]).not.toHaveClass("text-foreground");
      expect(rows[1]).not.toHaveClass("text-primary");
    });

    it("checks first stage and highlights second when stage is building", () => {
      const { container } = render(<BuildProgress stage="building" />);
      const rows = container.querySelectorAll(".space-y-1\\.5 > div");
      // First row (researching) should be complete → text-primary
      expect(rows[0]).toHaveClass("text-primary");
      // Second row (building) should be current → text-foreground
      expect(rows[1]).toHaveClass("text-foreground");
    });

    it("checks first two stages and highlights third when stage is testing", () => {
      const { container } = render(<BuildProgress stage="testing" />);
      const rows = container.querySelectorAll(".space-y-1\\.5 > div");
      expect(rows[0]).toHaveClass("text-primary");
      expect(rows[1]).toHaveClass("text-primary");
      expect(rows[2]).toHaveClass("text-foreground");
    });

    it("shows all stages complete when completed is true", () => {
      const { container } = render(<BuildProgress stage={null} completed />);
      const rows = container.querySelectorAll(".space-y-1\\.5 > div");
      for (const row of rows) {
        expect(row).toHaveClass("text-primary");
      }
    });

    it("does not render the progress bar when completed", () => {
      const { container } = render(<BuildProgress stage="building" completed />);
      // The progress bar div is only rendered when !completed
      const progressBar = container.querySelector(".h-1\\.5");
      expect(progressBar).not.toBeInTheDocument();
    });
  });

  describe("edit build stages", () => {
    it("shows edit-specific stage labels", () => {
      render(<BuildProgress stage="researching" isEdit />);
      expect(screen.getByText("Reviewing changes")).toBeInTheDocument();
      expect(screen.getByText("Making edits")).toBeInTheDocument();
      expect(screen.getByText("Ready to play!")).toBeInTheDocument();
      // Initial build labels should not appear
      expect(screen.queryByText("Exploring ideas")).not.toBeInTheDocument();
      expect(screen.queryByText("Play testing")).not.toBeInTheDocument();
    });

    it("highlights first edit stage when stage is researching", () => {
      const { container } = render(<BuildProgress stage="researching" isEdit />);
      const rows = container.querySelectorAll(".space-y-1\\.5 > div");
      expect(rows[0]).toHaveClass("text-foreground");
    });

    it("checks first edit stage and highlights second when stage is building", () => {
      const { container } = render(<BuildProgress stage="building" isEdit />);
      const rows = container.querySelectorAll(".space-y-1\\.5 > div");
      expect(rows[0]).toHaveClass("text-primary");
      expect(rows[1]).toHaveClass("text-foreground");
    });
  });

  describe("remix build stages", () => {
    it("shows remix-specific stage labels", () => {
      render(<BuildProgress stage="researching" isRemix />);
      expect(screen.getByText("Looking at existing game")).toBeInTheDocument();
      expect(screen.getByText("Applying edits")).toBeInTheDocument();
      expect(screen.getByText("Play testing")).toBeInTheDocument();
      expect(screen.getByText("Ready to play!")).toBeInTheDocument();
      // Initial build labels should not appear
      expect(screen.queryByText("Exploring ideas")).not.toBeInTheDocument();
      expect(screen.queryByText("Building your game")).not.toBeInTheDocument();
    });

    it("highlights first remix stage when stage is researching", () => {
      const { container } = render(<BuildProgress stage="researching" isRemix />);
      const rows = container.querySelectorAll(".space-y-1\\.5 > div");
      expect(rows[0]).toHaveClass("text-foreground");
    });

    it("checks first remix stage and highlights second when stage is building", () => {
      const { container } = render(<BuildProgress stage="building" isRemix />);
      const rows = container.querySelectorAll(".space-y-1\\.5 > div");
      expect(rows[0]).toHaveClass("text-primary");
      expect(rows[1]).toHaveClass("text-foreground");
    });

    it("isEdit takes precedence over isRemix", () => {
      render(<BuildProgress stage="researching" isEdit isRemix />);
      expect(screen.getByText("Reviewing changes")).toBeInTheDocument();
      expect(screen.queryByText("Looking at existing game")).not.toBeInTheDocument();
    });
  });

  describe("progress bar", () => {
    it("renders progress bar at 0% when no stage is active", () => {
      const { container } = render(<BuildProgress stage={null} />);
      const progressBar = container.querySelector(".h-1\\.5");
      expect(progressBar).toBeInTheDocument();
      // No filled portion when stage is null
      const filled = container.querySelector(".bg-primary");
      expect(filled).not.toBeInTheDocument();
    });

    it("shows partial progress when stage is researching", () => {
      const { container } = render(<BuildProgress stage="researching" />);
      // With 4 stages, researching (index 0) → progressPercent = 0/4 * 100 = 0%, but active segment shows
      const activeSegment = container.querySelector(".bg-primary\\/15");
      expect(activeSegment).toBeInTheDocument();
    });
  });
});
