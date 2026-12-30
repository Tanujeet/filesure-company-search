const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "1997-07-24" -> "24 Jul 1997" */
export function formatDate(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  return `${day} ${MONTHS[month - 1]} ${year}`;
}

/** 4900000 -> "₹49 lakh", 14200000 -> "₹1.42 crore" */
export function formatRupees(amount: number): string {
  if (amount >= 1e7) return `₹${+(amount / 1e7).toFixed(2)} crore`;
  if (amount >= 1e5) return `₹${+(amount / 1e5).toFixed(2)} lakh`;
  return `₹${amount.toLocaleString("en-IN")}`;
}
