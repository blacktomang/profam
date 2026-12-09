const rupiah = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

export function formatRupiah(amount: string) {
  return rupiah.format(BigInt(amount));
}

export function summarizeMoney(
  entries: { kind: "income" | "expense"; amount: string }[],
) {
  let income = 0n;
  let expenses = 0n;
  for (const entry of entries) {
    if (entry.kind === "income") income += BigInt(entry.amount);
    else expenses += BigInt(entry.amount);
  }
  return {
    income: String(income),
    expenses: String(expenses),
    net: String(income - expenses),
  };
}
