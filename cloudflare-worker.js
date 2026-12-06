// Опциональный бесплатный Cloudflare Worker для скрытия токена Telegram-бота на сервере
// Инструкция: https://dash.cloudflare.com -> Workers & Pages -> Create Worker -> вставьте этот код ->
// Settings -> Variables -> добавьте секреты TG_TOKEN и TG_CHAT_ID -> скопируйте URL воркера в teacher.html.

export default {
  async fetch(request, env) {
    const corsHeaders = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    if (request.method !== "POST") {
      return new Response("Method Not Allowed", { status: 405, headers: corsHeaders });
    }

    try {
      const body = await request.json();
      const text = String(body.text || "").slice(0, 4000);
      if (!text) {
        return new Response(JSON.stringify({ ok: false, error: "Empty text" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const tgResp = await fetch(`https://api.telegram.org/bot${env.TG_TOKEN}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: env.TG_CHAT_ID,
          text,
          parse_mode: "HTML",
          disable_web_page_preview: true,
        }),
      });

      const data = await tgResp.json();
      return new Response(JSON.stringify({ ok: Boolean(data.ok) }), {
        status: tgResp.ok ? 200 : 502,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    } catch (err) {
      return new Response(JSON.stringify({ ok: false, error: String(err) }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
  },
};
