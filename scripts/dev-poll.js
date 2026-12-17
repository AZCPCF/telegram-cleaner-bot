const { BOT_TOKEN, WEBHOOK_SECRET } = process.env;
const TARGET = process.env.TARGET || "http://localhost:8787";
const tg = (m, q = "") => fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${m}${q}`);

await tg("deleteWebhook");
console.log("polling...");

let offset = 0;
while (true) {
  try {
    const r = await tg("getUpdates", `?timeout=30&offset=${offset}&allowed_updates=${encodeURIComponent('["channel_post"]')}`);
    const { result = [] } = await r.json();
    for (const u of result) {
      offset = u.update_id + 1;
      const res = await fetch(TARGET, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Telegram-Bot-Api-Secret-Token": WEBHOOK_SECRET },
        body: JSON.stringify(u),
      });
      console.log("forwarded", u.channel_post?.text ?? "(non-text)", "->", res.status);
    }
  } catch (e) {
    console.error(e.message);
    await new Promise((r) => setTimeout(r, 3000));
  }
}
