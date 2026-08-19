const https = require("https");
const http = require("http");
const { URL } = require("url");

const normalizeMobile = (value) => String(value || "").replace(/\D/g, "");
const sanitizeSecret = (value) =>
  String(value || "")
    .trim()
    .replace(/^['"]|['"]$/g, "");
const getDefaultSmsCountryCode = () =>
  normalizeMobile(process.env.SMS_DEFAULT_COUNTRY_CODE || "91");

const formatInternationalMobile = (value) => {
  const mobile = normalizeMobile(value);
  const defaultCountryCode = getDefaultSmsCountryCode();

  if (mobile.length === 10 && defaultCountryCode) {
    return `+${defaultCountryCode}${mobile}`;
  }

  if (mobile.length > 10 && mobile.length <= 15) {
    return `+${mobile}`;
  }

  return mobile;
};

const renderTemplate = (value, tokens) =>
  String(value || "").replace(/\{([a-zA-Z]+)\}/g, (_match, key) =>
    tokens[key] === undefined ? "" : tokens[key],
  );

const applyTemplatesToObject = (value, tokens) => {
  if (Array.isArray(value))
    return value.map((item) => applyTemplatesToObject(item, tokens));
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        applyTemplatesToObject(item, tokens),
      ]),
    );
  }
  if (typeof value === "string") return renderTemplate(value, tokens);
  return value;
};

const parseJsonConfig = (name) => {
  const raw = process.env[name];
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch (_err) {
    const parseError = new Error(`${name} must be valid JSON`);
    parseError.statusCode = 500;
    throw parseError;
  }
};

const httpRequestJson = ({ url, method, headers, body }) =>
  new Promise((resolve, reject) => {
    const target = new URL(url);
    const transport = target.protocol === "http:" ? http : https;
    const isFormBody = body instanceof URLSearchParams;
    const isRawBody = typeof body === "string";
    const payload = body
      ? isFormBody
        ? body.toString()
        : isRawBody
          ? body
          : JSON.stringify(body)
      : "";
    const request = transport.request(
      {
        method: method || "POST",
        hostname: target.hostname,
        port: target.port || (target.protocol === "http:" ? 80 : 443),
        path: `${target.pathname}${target.search}`,
        headers: {
          "Content-Type": isFormBody
            ? "application/x-www-form-urlencoded"
            : "application/json",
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
              `SMS gateway failed with status ${response.statusCode}`,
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

const sendTextbeltSms = async ({ to, message }) => {
  const apiKey = sanitizeSecret(process.env.TEXTBELT_API_KEY || "textbelt");
  if (!apiKey) {
    const err = new Error("TEXTBELT_API_KEY is not configured");
    err.statusCode = 500;
    throw err;
  }

  const params = new URLSearchParams({
    phone: formatInternationalMobile(to),
    message,
    key: apiKey,
  });

  const result = await httpRequestJson({
    url: "https://textbelt.com/text",
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: params,
  });

  let parsed = null;
  try {
    parsed = result.body ? JSON.parse(result.body) : null;
  } catch (_err) {
    parsed = null;
  }

  if (!parsed?.success) {
    const reason = parsed?.error || "SMS provider rejected the request";
    const err = new Error(`Textbelt error: ${reason}`);
    err.statusCode = 502;
    err.details = result.body;
    throw err;
  }

  return {
    provider: "TEXTBELT",
    accepted: true,
    quotaRemaining: parsed.quotaRemaining,
    raw: parsed,
  };
};

const sendGenericHttpSms = async ({ to, message }) => {
  const rawMobile = normalizeMobile(to);
  const internationalMobile = formatInternationalMobile(to);
  const tokens = {
    mobile: rawMobile,
    mobileInternational: internationalMobile,
    message: String(message || ""),
    messageEncoded: encodeURIComponent(String(message || "")),
  };

  const endpoint = renderTemplate(process.env.SMS_HTTP_URL, tokens);
  if (!endpoint) {
    const err = new Error("SMS_HTTP_URL is not configured");
    err.statusCode = 500;
    throw err;
  }

  const extraHeaders = applyTemplatesToObject(
    parseJsonConfig("SMS_HTTP_HEADERS"),
    tokens,
  );
  const method = String(process.env.SMS_HTTP_METHOD || "POST")
    .trim()
    .toUpperCase();
  let body = null;

  if (method !== "GET") {
    const bodyTemplate = process.env.SMS_HTTP_BODY_TEMPLATE;
    if (bodyTemplate) {
      const renderedBody = renderTemplate(bodyTemplate, tokens);
      const contentType = String(
        extraHeaders["Content-Type"] || extraHeaders["content-type"] || "",
      ).toLowerCase();
      if (contentType.includes("application/json")) {
        try {
          body = JSON.parse(renderedBody);
        } catch (_err) {
          const parseError = new Error(
            "SMS_HTTP_BODY_TEMPLATE must render valid JSON when Content-Type is application/json",
          );
          parseError.statusCode = 500;
          throw parseError;
        }
      } else {
        body = renderedBody;
      }
    } else {
      body = {
        to: rawMobile,
        phone: internationalMobile,
        message: String(message || ""),
      };
    }
  }

  const result = await httpRequestJson({
    url: endpoint,
    method,
    headers: extraHeaders,
    body,
  });

  return {
    provider: "HTTP",
    accepted: true,
    raw: result.body,
  };
};

const getConfiguredSmsProvider = () =>
  String(process.env.SMS_PROVIDER || "MOCK")
    .trim()
    .toUpperCase();

const sendSms = async ({ to, message }) => {
  const mobile = normalizeMobile(to);
  if (mobile.length < 10 || mobile.length > 15) {
    const err = new Error("Invalid mobile number");
    err.statusCode = 400;
    throw err;
  }

  const content = String(message || "").trim();
  if (!content) {
    const err = new Error("SMS message is required");
    err.statusCode = 400;
    throw err;
  }

  const provider = getConfiguredSmsProvider();

  if (provider === "TEXTBELT") {
    return sendTextbeltSms({ to: mobile, message: content });
  }

  if (provider === "HTTP") {
    return sendGenericHttpSms({ to: mobile, message: content });
  }

  return {
    provider: "MOCK",
    accepted: true,
    to: mobile,
    message: content,
  };
};

const buildOtpMessage = ({ otp, purpose }) => {
  const p = String(purpose || "").toUpperCase();
  if (p === "PASSWORD_RESET") {
    return `Kongu Neet Academy: Password reset OTP is ${otp}. Valid for 10 minutes.`;
  }
  return `Kongu Neet Academy: Your login OTP is ${otp}. Valid for 10 minutes.`;
};

module.exports = {
  formatInternationalMobile,
  getConfiguredSmsProvider,
  normalizeMobile,
  sendSms,
  buildOtpMessage,
};
