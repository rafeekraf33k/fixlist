import { config } from './config.js';
import { esc } from './views.js';

async function send(o) {
  const link = `${config.baseUrl}/report/${o.token}`;
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    signal: AbortSignal.timeout(15_000),
    headers: { authorization: `Bearer ${config.resendKey}`, 'content-type': 'application/json', 'idempotency-key': `report/${o.token.slice(0, 16)}` },
    body: JSON.stringify({
      from: config.mailFrom, to: [o.email], subject: `Your website report for ${o.host}`,
      ...(config.supportEmail && { reply_to: config.supportEmail }),
      text: `Your report for ${o.host} is ready. It scored ${o.score} out of 100.\n\nOpen it here: ${link}\n\nKeep this email. The link is private to you, and anyone who has it can read the report.`,
      html: `<div style="font:16px/1.5 Arial,sans-serif;color:#17181c;max-width:520px"><h1 style="font-size:24px">Your report is ready</h1><p><b>${esc(o.host)}</b> scored <b>${o.score} out of 100</b>.</p><p><a href="${esc(link)}" style="display:inline-block;background:#17181c;color:#fff;padding:14px 22px;text-decoration:none;border-radius:6px">Open my report</a></p><p>Keep this email. The link is private to you, and anyone who has it can read the report.</p></div>`,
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
