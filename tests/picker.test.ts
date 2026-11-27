import { describe, expect, it } from "vitest";
import { computeDomainWeights, pickWeightedDomain } from "@/lib/coach/picker";

describe("phenomenon domain picker", () => {
  it("excludes familiar domains from candidate weights", () => {
    const weights = computeDomainWeights({
      familiarDomains: ["economics", "business"],
      recentDomains: [],
    });
    const keys = weights.map((w) => w.domain);
    expect(keys).not.toContain("economics");
    expect(keys).not.toContain("business");
    expect(keys).toHaveLength(6);
  });

  it("falls back to all domains if user marked every domain as familiar", () => {
    const weights = computeDomainWeights({
      familiarDomains: [
        "economics",
        "psychology",
        "sociology",
        "biology",
        "art",
        "history",
        "business",
        "manufacturing",
      ],
      recentDomains: [],
    });
    expect(weights).toHaveLength(8);
  });

  it("heavily down-weights domains used in the last 3 sessions", () => {
    const weights = computeDomainWeights({
      familiarDomains: [],
      recentDomains: ["biology", "art", "history"],
    });
    const bio = weights.find((w) => w.domain === "biology")!;
    const art = weights.find((w) => w.domain === "art")!;
    const hist = weights.find((w) => w.domain === "history")!;
    const mfg = weights.find((w) => w.domain === "manufacturing")!;

    expect(bio.weight).toBeLessThan(art.weight);
    expect(art.weight).toBeLessThan(hist.weight);
    expect(hist.weight).toBeLessThan(mfg.weight);
  });

  it("picks valid domain deterministically with custom RNG", () => {
    const weights = computeDomainWeights({
      familiarDomains: ["economics"],
      recentDomains: [],
    });
    const picked = pickWeightedDomain(weights, () => 0.01);
    expect(picked).toBe(weights[0].domain);
  });
});
