import { config } from './config.js';
import { esc } from './views.js';

async function send(o) {
  const link = `${config.baseUrl}/report/${o.token}`;
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    signal: AbortSignal.timeout(15_000),
    headers: { authorization: `Bearer ${config.resendKey}`, 'content-type': 'application/json', 'idempotency-key': `report/${o.token.slice(0, 16)}` },
    body: JSON.stringify({
      from: config.mailFrom, to: [o.email], subject: `Your fix list for ${o.host}`,
      ...(config.supportEmail && { reply_to: config.supportEmail }),
      text: `Your fix list for ${o.host} is ready. It scored ${o.score} out of 100.\n\nOpen it here: ${link}\n\nKeep this email. Anyone who has the link can read the list, so only send it to people who help with your website.`,
      html: `<div style="font:17px/1.5 Arial,sans-serif;color:#000;max-width:520px"><p style="margin:0;padding:16px 18px;background:#fbbd2e;font-size:24px;font-weight:bold;word-break:break-word">${esc(o.host)}</p><p>Your fix list is ready. Your website scored <b>${o.score} out of 100</b>.</p><p><a href="${esc(link)}" style="display:inline-block;background:#000;color:#fff;padding:15px 24px;text-decoration:none;font-weight:bold">Open the list</a></p><p>Keep this email. Anyone who has the link can read the list, so only send it to people who help with your website.</p></div>`,
    }),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 200)}`);
}

let busy = false;
export async function deliverDue(store) {
  if (busy || !config.resendKey || !config.mailFrom) return;
  busy = true;
  try {
    for (const o of store.dueEmails()) {
      try {
        await send(o);
        store.emailSent(o.session_id);
      } catch (e) {
        console.error('Email not sent, will retry:', e.message);
        store.emailFailed(o, e.message);
      }
    }
  } finally {
    busy = false;
  }
}
