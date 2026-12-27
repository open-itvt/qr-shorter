// Link previews and crawlers often imitate a phone or a computer. CUBOT is a phone brand.
const AUTOMATED = /(?<!cu)bot\b|crawler|spider|facebookexternalhit|whatsapp\/|preview|headless/i;

export function isAutomated(userAgent: string): boolean {
  return AUTOMATED.test(userAgent);
}
