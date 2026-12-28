import { sendProtonMail } from "./smtp.js";

const SERVICES = new Set([
  "general",
  "full-ai-integration",
  "one-on-one-sessions",
  "team-training",
  "setup-and-custom-tooling",
  "ai-agent-intervention",
  "second-opinion"
]);

const SERVICE_LABEL = {
  general: "Not sure yet / General inquiry",
  "full-ai-integration": "Full AI integration",
  "one-on-one-sessions": "One-on-one sessions",
  "team-training": "Team training",
  "setup-and-custom-tooling": "Setup and custom tooling",
  "ai-agent-intervention": "AI agent intervention",
  "second-opinion": "Second opinion"
};

function corsHeaders(origin, allowed) {
  const headers = {
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Accept"
  };
  const allowedOrigins = new Set([allowed, "https://consulting.ezralabsai.dev", "https://services.ezralabsai.dev"]);
  if (allowedOrigins.has(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
  }
  return headers;
}

function wantsJson(request) {
  const accept = request.headers.get("Accept") || "";
  const type = request.headers.get("Content-Type") || "";
  return accept.includes("application/json") || type.includes("application/json");
}

function clean(value, max) {
  return String(value || "").trim().slice(0, max);
}

function validEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

async function readFields(request) {
  const type = request.headers.get("Content-Type") || "";
  if (type.includes("application/json")) {
    const body = await request.json();
    return {
      name: body.name,
      email: body.email,
      phone: body.phone,
      service: body.service,
      message: body.message,
      company_website: body.company_website
    };
  }
  const form = await request.formData();
  return {
    name: form.get("name"),
    email: form.get("email"),
    phone: form.get("phone"),
    service: form.get("service"),
    message: form.get("message"),
    company_website: form.get("company_website")
  };
}

function redirect(site, query) {
  return Response.redirect(site + "/contact?" + query, 303);
}

function json(data, status, headers) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...headers }
  });
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const site = env.SITE_ORIGIN || "https://services.ezralabsai.dev";
    const cors = corsHeaders(origin, site);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors });
    }

    if (request.method !== "POST") {
      return new Response("POST a contact form to this address.", {
        status: 405,
        headers: { Allow: "POST, OPTIONS", ...cors }
      });
    }

    let fields;
    try {
      fields = await readFields(request);
    } catch (error) {
      console.log(JSON.stringify({ event: "contact_bad_body", error: String(error) }));
      if (wantsJson(request)) return json({ ok: false }, 400, cors);
      return redirect(site, "error=1");
    }

    if (clean(fields.company_website, 200)) {
      console.log(JSON.stringify({ event: "contact_honeypot" }));
      if (wantsJson(request)) return json({ ok: true }, 200, cors);
      return redirect(site, "sent=1");
    }

    const name = clean(fields.name, 120);
    const email = clean(fields.email, 200);
    const phone = clean(fields.phone, 40);
    const service = SERVICES.has(clean(fields.service, 40))
      ? clean(fields.service, 40)
      : "general";
    const message = clean(fields.message, 4000);

    if (!name || !validEmail(email) || !message) {
      if (wantsJson(request)) return json({ ok: false }, 400, cors);
      return redirect(site, "error=1");
    }

    const id = crypto.randomUUID();
    const created = new Date().toISOString();

    try {
      await env.DB.prepare(
        "INSERT INTO submissions (id, created_at, name, email, phone, service, message) VALUES (?, ?, ?, ?, ?, ?, ?)"
      )
        .bind(id, created, name, email, phone, service, message)
        .run();
    } catch (error) {
      console.log(JSON.stringify({ event: "contact_d1_failed", error: String(error) }));
      if (wantsJson(request)) return json({ ok: false }, 500, cors);
      return redirect(site, "error=1");
    }

    const user = env.PROTON_SMTP_USER;
    const token = env.PROTON_SMTP_TOKEN;
    const to = env.CONTACT_TO || "contact@ezralabsai.dev";

    if (!user || !token) {
      console.log(JSON.stringify({ event: "contact_saved_mail_waiting", id }));
      if (wantsJson(request)) return json({ ok: true, mailed: false }, 200, cors);
      return redirect(site, "sent=1");
    }

    try {
      await sendProtonMail({
        user,
        token,
        to,
        replyTo: email,
        subject: "Consulting form: " + (SERVICE_LABEL[service] || service),
        text: [
          "Name: " + name,
          "Email: " + email,
          "Phone: " + (phone || "(none)"),
          "Service: " + (SERVICE_LABEL[service] || service),
          "",
          message
        ].join("\n")
      });
      console.log(JSON.stringify({ event: "contact_mailed", id }));
    } catch (error) {
      console.log(JSON.stringify({ event: "contact_mail_failed", id, error: String(error) }));
    }

    if (wantsJson(request)) return json({ ok: true }, 200, cors);
    return redirect(site, "sent=1");
  }
};
