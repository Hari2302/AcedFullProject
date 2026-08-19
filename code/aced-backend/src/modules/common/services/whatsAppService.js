const https = require("https");
const { URL } = require("url");

const normalizeMobile = (value) => String(value || "").replace(/\D/g, "");
const sanitizeSecret = (value) =>
  String(value || "")
    .trim()
    .replace(/^['"]|['"]$/g, "");

const getConfiguredWhatsAppProvider = () =>
  String(process.env.WHATSAPP_PROVIDER || "DISABLED")
    .trim()
    .toUpperCase();

const httpRequestJson = ({ url, method, headers, body }) =>
  new Promise((resolve, reject) => {
    const target = new URL(url);
    const payload = body ? JSON.stringify(body) : "";
    const request = https.request(
      {
        method: method || "POST",
        hostname: target.hostname,
        port: target.port || 443,
        path: `${target.pathname}${target.search}`,
        headers: {
          "Content-Type": "application/json",
          ...(headers || {}),
          ...(payload ? { "Content-Length": Buffer.byteLength(payload) } : {}),
        },
      },
      (response) => {
        const chunks = [];
        response.on("data", (chunk) => chunks.push(chunk));
        response.on("end", () => {
          const text = Buffer.concat(chunks).toString("utf8");
          const ok = response.statusCode >= 200 && response.statusCode < 300;
          if (!ok) {
            const err = new Error(
              `WhatsApp gateway failed with status ${response.statusCode}`,
            );
            err.statusCode = 502;
            err.details = text;
            return reject(err);
          }
          return resolve({
            statusCode: response.statusCode,
            body: text,
          });
        });
      },
    );

    request.on("error", reject);
    if (payload) request.write(payload);
    request.end();
  });

const sendMetaWhatsApp = async ({ to, message }) => {
  const accessToken = sanitizeSecret(process.env.WHATSAPP_ACCESS_TOKEN);
  const phoneNumberId = sanitizeSecret(process.env.WHATSAPP_PHONE_NUMBER_ID);

  if (!accessToken || !phoneNumberId) {
    const err = new Error(
      "WHATSAPP_ACCESS_TOKEN or WHATSAPP_PHONE_NUMBER_ID is not configured",
    );
    err.statusCode = 500;
    throw err;
  }

  const result = await httpRequestJson({
    url: `https://graph.facebook.com/v20.0/${phoneNumberId}/messages`,
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    body: {
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: normalizeMobile(to),
      type: "text",
      text: {
        preview_url: false,
        body: String(message || ""),
      },
    },
  });

  let parsed = null;
  try {
    parsed = result.body ? JSON.parse(result.body) : null;
  } catch (_err) {
    parsed = null;
  }

  if (parsed?.error) {
    const err = new Error(
      `META_WHATSAPP error: ${parsed.error.message || "Unknown error"}`,
    );
    err.statusCode = 502;
    err.details = result.body;
    throw err;
  }

  return {
    provider: "META",
    accepted: true,
    raw: parsed || result.body,
  };
};

const sendWhatsAppMessage = async ({ to, message }) => {
  const mobile = normalizeMobile(to);
  if (mobile.length < 10 || mobile.length > 15) {
    const err = new Error("Invalid mobile number");
    err.statusCode = 400;
    throw err;
  }

  const content = String(message || "").trim();
  if (!content) {
    const err = new Error("WhatsApp message is required");
    err.statusCode = 400;
    throw err;
  }

  const provider = getConfiguredWhatsAppProvider();
  if (provider === "META") {
    return sendMetaWhatsApp({ to: mobile, message: content });
  }

  return {
    provider: provider || "DISABLED",
    accepted: false,
    reason: "WhatsApp provider is not configured",
  };
};

module.exports = {
  getConfiguredWhatsAppProvider,
  sendWhatsAppMessage,
};
