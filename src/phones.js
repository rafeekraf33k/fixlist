// Finds phone numbers in text and links, and tells whether two of them are the same.
// It would rather miss a number than call a date, a price or a tax number a phone.
// Numbers with letters in them (1-800-555-APEX) and rows of zeros are left alone.
const digits = (s) => s.replace(/\D/g, '');
// Written any way at all, the same number ends the same: +971 52 281 1900, 052 281 1900, 00971-522811900.
const key = (s) => digits(s).replace(/^0+/, '');
export const same = (a, b) => {
  const x = key(a), y = key(b), n = Math.min(8, x.length, y.length);
  return n >= 7 && x.slice(-n) === y.slice(-n);
};

const WORDS = /(?:t[eé]l|phone|call|mob|cell|whats\s?app|contact|hotline|dial|ring|book|☎|📞|📱|هاتف|اتصل|جوال|موبايل|واتس|تلفون)[^\d]{0,40}$/i;
// An optional country code, an optional part in brackets, then the rest.
const CANDIDATE = /(?<![\w+#/.,:-])(?:\(?(?:\+|00)\s?\d{0,3}\)?[\s.-]{0,2})?(?:\(\d{1,5}\)[\s.-]{0,2})?\d[\d\s.–-]{4,18}\d(?!\w|-\w)(?![\s.-]?\d+\b)/g;
// The most digits a number can have after its country code, where we know it.
const LONGEST = { 971: 9, 966: 9, 974: 8, 973: 8, 965: 8, 968: 8, 91: 10, 92: 10, 880: 10, 977: 10, 94: 9, 63: 10, 20: 10, 44: 10, 1: 10 };
const longest = (raw) => {
  // Some people in the UAE write 0971 for +971, and many keep the 0 that a local number starts with: +971 052 281 1900.
  const intl = raw.match(/^\(?(?:\+|00|0(?=971))\s?(\d[\d\s().–-]*)/)?.[1];
  if (!intl) return 12;
  const n = digits(intl), code = Object.keys(LONGEST).sort((a, b) => b.length - a.length).find((c) => n.startsWith(c));
  return digits(raw).length - n.length + (code ? code.length + LONGEST[code] + (n[code.length] === '0' ? 1 : 0) : 15);
};

// [{ raw, said }], where `said` means that words like "call" or "tel" come just before it.
export function phonesIn(text) {
  const out = [];
  for (const m of text.matchAll(CANDIDATE)) {
    let raw = m[0].trim();
    // "66045 24/7": digits after the end of the number belong to the next words.
    while (digits(raw).length > longest(raw) && /[\s.–-]+\d+$/.test(raw)) raw = raw.replace(/[\s.–-]+\d+$/, '');
    const d = digits(raw), before = text.slice(Math.max(0, m.index - 48), m.index);
    if (/fax[^\d]{0,12}$/i.test(before) || /^(\d)\1*$/.test(key(raw).slice(-7)) || key(raw).length < 7 || d.length > longest(raw)) continue;
    if (/\d\d\.\d\d\s?[–-]\s?\d\d\.\d\d/.test(raw)) continue; // 09.00 – 19.00
    const said = WORDS.test(before), pairs = /^\d\d(\D\d\d)+$/.test(raw);
    const looksRight = /^\(?\+/.test(raw) ? d.length >= 9 // +971 52 281 1900
      : /^\(?00/.test(raw) ? /^\(?00\s?[1-9]/.test(raw) && d.length >= 11 // 00971 52 281 1900
        : /^\(?0/.test(raw) ? d.length >= 9 && (said || !pairs) // 04 396 8987
          : /^\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}$/.test(raw) || (said && /^\d{3,}([\s.-]\d{3,})*$/.test(raw) && !/^(19|20)\d\d\D/.test(raw)); // (555) 010-0199, call 800 1234
    if (looksRight && !out.some((p) => same(p.raw, raw))) out.push({ raw, said });
  }
  return out;
}

// The number a tel: or WhatsApp link goes to, or null.
export function linkedNumber(href = '') {
  let h = href.trim();
  try { h = decodeURIComponent(h); } catch { /* leave it as it is */ }
  const n = h.match(/^tel:\/*([^;,?]+)/i)?.[1]
    ?? h.match(/^(?:https?:)?\/\/(?:www\.)?wa\.me\/(\+?[\d\s().-]+)/i)?.[1]
    ?? h.match(/^(?:https?:\/\/(?:api|web)\.whatsapp\.com\/send|whatsapp:\/\/send)\/?\?(?:.*&)?phone=(\+?[\d\s().-]+)/i)?.[1];
  const d = n ? digits(n) : '';
  return d.length >= 7 && d.length <= 15 && !/^(\d)\1*$/.test(d.slice(-7)) ? n.replace(/[^\d+]/g, '') : null;
}

// True when the number is written somewhere in the text, however it is spaced.
export const isWritten = (n, text) => new RegExp(key(n).slice(-8).split('').join('[\\s().–-]{0,3}') + '(?!\\d)').test(text);

const uae = (n) => {
  const k = key(n), local = k.startsWith('971') ? k.slice(3).replace(/^0/, '') : /^0[^0]/.test(n.replace(/^\(/, '')) ? k : '';
  return /^5\d{8}$/.test(local) ? { mobile: true, local } : /^[2-9]\d{7}$/.test(local) ? { mobile: false, local } : null;
};
// A landline on the page and a mobile behind the button is normal. We can only tell them apart in the UAE.
export const differentKinds = (a, b) => { const x = uae(a), y = uae(b); return !!x && !!y && x.mobile !== y.mobile; };
export const pretty = (n) => {
  const u = uae(n);
  return u ? `+971 ${u.local.slice(0, -7)} ${u.local.slice(-7, -4)} ${u.local.slice(-4)}` : n;
};
