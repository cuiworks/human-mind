import type { AppDatabase } from "./client";
import { phenomena } from "./schema";
import { SEED_PHENOMENA } from "@/data/seed-phenomena";

export function seedPhenomena(db: AppDatabase): void {
  const existing = db.select({ id: phenomena.id }).from(phenomena).all();
  const existingIds = new Set(existing.map((r) => r.id));

  const now = Date.now();
  const toInsert = SEED_PHENOMENA.filter((p) => !existingIds.has(p.id));
  if (toInsert.length === 0) return;

  for (const item of toInsert) {
    db.insert(phenomena)
      .values({
        id: item.id,
        domain: item.domain,
        title: item.title,
        background: item.background,
        hiddenJson: JSON.stringify(item.hidden),
        verifyHintsJson: JSON.stringify(item.verifyHints),
        source: "seed",
        usedAt: null,
        createdAt: now,
      })
      .onConflictDoNothing()
      .run();
  }
}
