import { MAX_IDS, parseCommand, buildIds, chunk, isTooOld } from "./logic.js";

const TTL = 3600; // pending state expires after one hour

export default {
  async fetch(request, env, ctx) {
    if (request.method !== "POST") return new Response("ok");
    if (request.headers.get("X-Telegram-Bot-Api-Secret-Token") !== env.WEBHOOK_SECRET)
      return new Response("forbidden", { status: 403 });

    const post = (await request.json()).channel_post;
    const cmd = parseCommand(post?.text);
    if (cmd) ctx.waitUntil(handle(cmd, post, env));
    return new Response("ok");
  },
};

async function api(env, method, body) {
  const r = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = await r.json();
  console.log(method, JSON.stringify(body), "->", JSON.stringify(json));
  return json;
}

const say = (env, chat_id, text, replyTo) =>
  api(env, "sendMessage", {
    chat_id,
    text,
    ...(replyTo && {
      reply_parameters: { message_id: replyTo, allow_sending_without_reply: true },
    }),
  });

async function handle(cmd, post, env) {
  const chat_id = post.chat.id;
  const cmdId = post.message_id;
  const reply = post.reply_to_message?.message_id;
  const key = `s:${chat_id}`;
  const st = await env.STATE.get(key, "json");
  const save = (v) => env.STATE.put(key, JSON.stringify(v), { expirationTtl: TTL });

  if (cmd === "del") {
    if (!reply) return say(env, chat_id, "❌ Reply to the starting message with /del.", cmdId);
    const startDate = post.reply_to_message.date;
    if (isTooOld(startDate, post.date))
      return say(env, chat_id, "❌ That message is older than one week. Only messages from the last 7 days can be deleted.", cmdId);
    await save({ start: reply, startDate, ex: [] });
    return say(
      env, chat_id,
      "✅ Start point saved.\nTo keep a message: reply to it with /except\nWhen done: /confirm or /cancel",
      cmdId
    );
  }

  if (cmd === "except") {
    if (!st) return say(env, chat_id, "❌ Start with /del first.", cmdId);
    if (!reply) return say(env, chat_id, "❌ Reply to the message you want to keep with /except.", cmdId);
    if (reply < st.start) return say(env, chat_id, "⚠️ That message is before the start point, so it won't be deleted anyway.", cmdId);
    if (!st.ex.includes(reply)) st.ex.push(reply);
    await save(st);
    return say(env, chat_id, `✅ Exception saved (total: ${st.ex.length})`, cmdId);
  }

  if (cmd === "cancel") {
    await env.STATE.delete(key);
    return say(env, chat_id, "🚫 Cancelled.", cmdId);
  }

  if (cmd === "confirm") {
    if (!st) return say(env, chat_id, "❌ Nothing to confirm. Start with /del first.", cmdId);
    if (isTooOld(st.startDate, post.date)) {
      await env.STATE.delete(key);
      return say(env, chat_id, "❌ The start point is now older than one week. Start again with /del.", cmdId);
    }
    if (cmdId - st.start > MAX_IDS)
      return say(env, chat_id, `❌ Range too large (max ${MAX_IDS} messages at a time). Send /cancel and start from a closer message.`, cmdId);

    for (const part of chunk(buildIds(st.start, cmdId, st.ex)))
      await api(env, "deleteMessages", { chat_id, message_ids: part });

    await env.STATE.delete(key);
    const last = st.ex.length ? Math.max(...st.ex) : undefined;
    return say(env, chat_id, "done", last);
  }
}
