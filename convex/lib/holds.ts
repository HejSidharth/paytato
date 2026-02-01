export async function releaseHold(
  ctx: any,
  holdId: string,
  resolvedAt = Date.now(),
) {
  const hold = await ctx.db.get(holdId);
  if (!hold || hold.status !== "active") {
    return null;
  }

  const budget = await ctx.db.get(hold.budgetId);
  if (budget) {
    await ctx.db.patch(budget._id, {
      holdAmountCents: Math.max(0, budget.holdAmountCents - hold.amountCents),
      updatedAt: Date.now(),
    });
  }

  await ctx.db.patch(hold._id, {
    status: "released",
    resolvedAt,
  });

  return hold;
}

export async function convertHoldToSpend(
  ctx: any,
  holdId: string,
  resolvedAt = Date.now(),
) {
  const hold = await ctx.db.get(holdId);
  if (!hold || hold.status !== "active") {
    return null;
  }

  const budget = await ctx.db.get(hold.budgetId);
  if (!budget) {
    return null;
  }

  // Atomically: remove from hold, add to spent
  await ctx.db.patch(budget._id, {
    holdAmountCents: Math.max(0, budget.holdAmountCents - hold.amountCents),
    spentAmountCents: budget.spentAmountCents + hold.amountCents,
    updatedAt: Date.now(),
  });

  await ctx.db.patch(hold._id, {
    status: "converted",
    resolvedAt,
  });

  return hold;
}
