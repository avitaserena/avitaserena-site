// Cloudflare Pages Function : reçoit le formulaire "Professionnels de santé"
// et l'envoie à Sabrina via l'API Brevo (e-mail transactionnel).
// Variable secrète à créer dans Cloudflare Pages : BREVO_API_KEY
const TO = "sabrina@avitaserena.com";

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { "Content-Type": "application/json" } });
const clean = (v, max) => String(v || "").replace(/[\u0000-\u001f]+/g, " ").trim().slice(0, max);
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export async function onRequestPost({ request, env }) {
  let d;
  try { d = await request.json(); } catch { return json({ ok: false }, 400); }

  if (d.website) return json({ ok: true }); // champ piège anti-robot

  const nom = clean(d.nom, 120);
  const profession = clean(d.profession, 120);
  const email = clean(d.email, 160);
  const message = String(d.message || "").trim().slice(0, 4000);

  if (!nom || !profession || !message || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return json({ ok: false, error: "invalid" }, 400);
  }
  if (!env.BREVO_API_KEY) return json({ ok: false, error: "config" }, 500);

  const html =
    `<p><strong>${esc(nom)}</strong> — ${esc(profession)}<br>${esc(email)}</p>` +
    `<p style="white-space:pre-wrap">${esc(message)}</p>` +
    `<p style="color:#6B6560;font-size:13px">Message reçu via avitaserena.com/professionnels-de-sante. Répondez directement à cet e-mail.</p>`;

  const r = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": env.BREVO_API_KEY, "Content-Type": "application/json", accept: "application/json" },
    body: JSON.stringify({
      sender: { name: "A VITA SERENA — site", email: TO },
      to: [{ email: TO }],
      replyTo: { email, name: nom },
      subject: `Professionnel de santé : ${nom} (${profession})`,
      htmlContent: html,
    }),
  });
  return r.ok ? json({ ok: true }) : json({ ok: false, error: "send" }, 502);
}
