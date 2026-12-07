// Zero-Trust Cloudflare Worker (100% бесплатный, 100 000 запросов/день):
// Полностью прячет TG_TOKEN и TG_CHAT_ID на сервере + генерирует и проверяет одноразовые логины/пароли (OTP) НА СЕРВЕРЕ!
// Даже через F12 / DevTools / Network ученик или нейросеть НЕ смогут перехватить логин, пароль или токен бота.
//
// Настройка (2 минуты):
// 1. https://dash.cloudflare.com -> Workers & Pages -> Create Worker -> вставьте этот код -> Deploy
// 2. Settings -> Variables and Secrets -> добавьте 3 секрета (тип Secret):
//    - TG_TOKEN    = ваш токен от @BotFather
//    - TG_CHAT_ID  = ваш цифровой Chat ID
//    - HMAC_SECRET = любая длинная случайная строка (например 32 символа)
// 3. Скопируйте URL воркера (https://....workers.dev) и вставьте его в teacher.html!

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

function jsonResp(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });
}

function randomStr(len, alphabet) {
  const buf = new Uint32Array(len);
  crypto.getRandomValues(buf);
  let out = "";
  for (let i = 0; i < len; i++) out += alphabet[buf[i] % alphabet.length];
  return out;
}

async function hmacHex(secret, message) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function sendTelegram(env, htmlText) {
  const r = await fetch(`https://api.telegram.org/bot${env.TG_TOKEN}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: env.TG_CHAT_ID,
      text: htmlText,
      parse_mode: "HTML",
      disable_web_page_preview: true,
    }),
  });
  const d = await r.json();
  return Boolean(r.ok && d && d.ok);
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    if (request.method !== "POST") return jsonResp({ ok: false, error: "Method Not Allowed" }, 405);

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "");
    const secret = env.HMAC_SECRET || env.TG_TOKEN;

    try {
      const body = await request.json().catch(() => ({}));

      // 1. Server-side OTP generation — login & password NEVER enter the browser!
      if (path === "/otp/request") {
        const letters = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
        const digits = "23456789";
        const login = randomStr(3, letters) + "-" + randomStr(4, letters + digits);
        const pass = randomStr(10, letters + digits + "!@#$%");
        const exp = Date.now() + 3 * 60 * 1000;
        const nonce = randomStr(12, letters + digits);
        const sig = await hmacHex(secret, `OTP|${login.toLowerCase()}|${pass}|${exp}|${nonce}`);

        const msg = [
          `🔐 <b>Одноразовый вход (серверная защита)</b>`,
          `👤 <b>Логин:</b> <code>${login}</code>`,
          `🔑 <b>Пароль:</b> <code>${pass}</code>`,
          `⏳ Действует <b>3 минуты</b> (нажмите, чтобы скопировать).`,
        ].join("\n");

        const sent = await sendTelegram(env, msg);
        if (!sent) return jsonResp({ ok: false, error: "Telegram delivery failed" }, 502);

        // Return ONLY opaque signed challenge (contains NO login & NO password!)
        return jsonResp({ ok: true, challenge: `${exp}.${nonce}.${sig}` });
      }

      // 2. Server-side OTP verification
      if (path === "/otp/verify") {
        const login = String(body.login || "").trim().toLowerCase();
        const pass = String(body.pass || "");
        const challenge = String(body.challenge || "");
        const parts = challenge.split(".");
        if (parts.length !== 3) return jsonResp({ ok: false, error: "Invalid challenge" }, 400);

        const [expStr, nonce, sig] = parts;
        const exp = Number(expStr);
        if (!exp || Date.now() > exp) return jsonResp({ ok: false, error: "Expired" }, 401);

        const expectedSig = await hmacHex(secret, `OTP|${login}|${pass}|${exp}|${nonce}`);
        if (expectedSig !== sig) return jsonResp({ ok: false, error: "Wrong credentials" }, 401);

        return jsonResp({ ok: true });
      }

      // 3. Submit student test result (default "/" or "/submit")
      const text = String(body.text || "").slice(0, 4000);
      if (!text) return jsonResp({ ok: false, error: "Empty text" }, 400);
      const sent = await sendTelegram(env, text);
      return jsonResp({ ok: sent }, sent ? 200 : 502);
    } catch (err) {
      return jsonResp({ ok: false, error: String(err) }, 500);
    }
  },
};
