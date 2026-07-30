import { EmailMessage } from "cloudflare:email";
import { createMimeMessage } from "mimetext";

function corsHeaders(origin, env) {
  return {
    "Access-Control-Allow-Origin": origin === env.ALLOWED_ORIGIN ? origin : "",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  };
}

export default {
  async fetch(request, env) {

    const origin = request.headers.get("Origin") || "";

    // preflight
    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders(origin, env) });
    }

    if (request.method !== "POST") {
      return new Response("Method Not Allowed", {
        status: 405,
        headers: corsHeaders(origin, env)
      });
    }

    const form = await request.formData();
    const token = form.get("cf-turnstile-response");
    const ip = request.headers.get("CF-Connecting-IP");

    // verify cloudflare turnstile
    const verifyRes = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          secret: env.TURNSTILE_SECRET_KEY,
          response: token,
          remoteip: ip,
        }),
      }
    );
    const verifyData = await verifyRes.json();
    if (!verifyData.success) {
      return new Response(JSON.stringify({ error: "Captcha failed" }), {
        status: 403,
        headers: { "Content-Type": "application/json", ...corsHeaders(origin, env) },
      });
    }

    // honeypot check
    if (form.get("mood")) {
      return new Response(JSON.stringify({ error: "Invalid request" }), {
        status: 400,
        headers: { "Content-Type": "application/json", ...corsHeaders(origin, env) },
      });
    }

    // validate required fields
    const name = form.get("name")?.trim();
    const email = form.get("email")?.trim();
    const message = form.get("message")?.trim();

    if (!name || !email || !message) {
      return new Response(JSON.stringify({ error: "Missing required fields" }), {
        status: 400,
        headers: { "Content-Type": "application/json", ...corsHeaders(origin, env) },
      });
    }

    // basic email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return new Response(JSON.stringify({ error: "Invalid email address" }), {
        status: 400,
        headers: { "Content-Type": "application/json", ...corsHeaders(origin, env) },
      });
    }

    // build email
    const msg = createMimeMessage();
    msg.setSender({ addr: `${env.origin_email_address}`, name: "Site Contact Form" });
    msg.setRecipient(`${env.destination_email_address}`);
    msg.setSubject(`New contact form message from ${name}`);
    msg.addMessage({
      contentType: "text/plain",
      data: `From: ${name} <${email}>\n\n${message}`,
    });

    const emailMessage = new EmailMessage(
      `${env.origin_email_address}`,
      `${env.destination_email_address}`,
      msg.asRaw()
    );

    // send email
    try {
      await env.SEND_EMAIL.send(emailMessage);
    } catch (e) {
      return new Response(JSON.stringify({ error: e.message }), { status: 500, ...corsHeaders(origin, env) });
    }

    return new Response(JSON.stringify({ ok: true }), {
      headers: { "Content-Type": "application/json", ...corsHeaders(origin, env) },
    });
  },
};
