// Contact form worker: validates the form, checks Cloudflare Turnstile,
// and emails the message to the inbox. No storage, no logging of content.
import { EmailMessage } from "cloudflare:email";

const LIMITS = { name: 100, email: 200, message: 5000 };

export default {
  async fetch(request, env) {
    const cors = {
      "Access-Control-Allow-Origin": env.ALLOWED_ORIGIN,
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Vary": "Origin",
    };
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (request.method !== "POST") return reply({ ok: false, error: "method" }, 405, cors);
    if (request.headers.get("Origin") !== env.ALLOWED_ORIGIN) return reply({ ok: false, error: "origin" }, 403, cors);

    let form;
    try {
      form = await request.formData();
    } catch {
      return reply({ ok: false, error: "form" }, 400, cors);
    }

    // Honeypot: real people never fill this hidden field.
    if ((form.get("website") || "").toString().trim() !== "") return reply({ ok: true }, 200, cors);

    const name = clean(form.get("name"), LIMITS.name);
    const email = clean(form.get("email"), LIMITS.email);
    const message = (form.get("message") || "").toString().trim().slice(0, LIMITS.message);
    if (!name || !message || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return reply({ ok: false, error: "fields" }, 400, cors);
    }

    const token = (form.get("cf-turnstile-response") || "").toString();
    if (!(await humanCheck(token, request, env))) return reply({ ok: false, error: "check" }, 400, cors);

    try {
      await env.MAILER.send(new EmailMessage(env.FROM_ADDRESS, env.TO_ADDRESS, mime(env, name, email, message)));
    } catch {
      return reply({ ok: false, error: "send" }, 502, cors);
    }
    return reply({ ok: true }, 200, cors);
  },
};

// One line, no control characters: keeps a name or address from adding email headers.
function clean(value, max) {
  return (value || "").toString().replace(/[\r\n\t\x00-\x1f\x7f]/g, " ").trim().slice(0, max);
}

async function humanCheck(token, request, env) {
  if (!token) return false;
  const body = new FormData();
  body.append("secret", env.TURNSTILE_SECRET);
  body.append("response", token);
  const ip = request.headers.get("CF-Connecting-IP");
  if (ip) body.append("remoteip", ip);
  const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body });
  const data = await res.json().catch(() => ({}));
  return data.success === true;
}

function mime(env, name, email, message) {
  const id = `<${crypto.randomUUID()}@gebhardtechnology.com>`;
  const subject = `Website message from ${name}`;
  const encodedSubject = `=?UTF-8?B?${b64(subject)}?=`;
  const text = `${message}\n\n--\nFrom: ${name} <${email}>\nSent from the contact form on gebhardtechnology.com`;
  return [
    `From: Gebhard Technology website <${env.FROM_ADDRESS}>`,
    `To: <${env.TO_ADDRESS}>`,
    `Reply-To: <${email}>`,
    `Subject: ${encodedSubject}`,
    `Message-ID: ${id}`,
    `Date: ${new Date().toUTCString()}`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    b64(text).replace(/(.{76})/g, "$1\r\n"),
  ].join("\r\n");
}

function b64(s) {
  const bytes = new TextEncoder().encode(s);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

function reply(body, status, headers) {
  return new Response(JSON.stringify(body), { status, headers: { ...headers, "Content-Type": "application/json" } });
}
