// Shared quote/public-order tax math so the client (app/page.js) and server
// (app/api/quotes/route.js) never drift apart. Travel fee is taxable — it's
// included in the taxable amount, not added on top after tax.
export const QUOTE_TAX_RATE = 0.0775;

export function computeQuoteTax(taxableAmount) {
  return Math.round(taxableAmount * QUOTE_TAX_RATE * 100) / 100;
}
