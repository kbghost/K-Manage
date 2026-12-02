import { describe, expect, it } from "vitest";
import { reportQuerySchema } from "../src/modules/reports/routes.js";

describe("filtre de dates des rapports", () => {
  it("accepte une période personnalisée valide et la granularité choisie", () => {
    expect(reportQuerySchema.parse({
      from: "2026-01-01",
      to: "2026-12-02",
      group: "month",
    })).toMatchObject({
      from: "2026-01-01",
      to: "2026-12-02",
      group: "month",
    });
  });

  it("rejette les dates impossibles et les intervalles inversés", () => {
    expect(reportQuerySchema.safeParse({ from: "2026-02-30", to: "2026-03-01" }).success).toBe(false);
    expect(reportQuerySchema.safeParse({ from: "2026-03-02", to: "2026-03-01" }).success).toBe(false);
  });
});
