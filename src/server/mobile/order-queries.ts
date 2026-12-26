export const mobileOrderInclude = {
  items: {
    select: {
      id: true,
      productName: true,
      weightLabel: true,
      unitPrice: true,
      quantity: true,
      lineTotal: true,
    },
  },
  statusHistory: {
    select: { status: true, note: true, createdAt: true },
    orderBy: { createdAt: "asc" as const },
  },
  payment: { select: { provider: true, status: true, amount: true } },
} as const;
