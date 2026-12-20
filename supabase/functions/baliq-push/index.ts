// Sends a push to every reception phone when a customer orders, and repeats it until the order is accepted;
// also when it is time to start cooking an order for a later hour (the database repeats that one every minute).
// Called only by the database (see push.sql), which proves itself with the hook secret.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import webpush from "npm:web-push@3.6.7";

declare const EdgeRuntime: { waitUntil(p: Promise<unknown>): void };
const LANGS = ["uzc", "uzl", "ru", "en"];
const NEW = ["Янги буюртма № ", "Yangi buyurtma № ", "Новый заказ № ", "New order No. "];
const BY = ["{h} га", "{h} ga", "к {h}", "for {h}"];
const DUE = ["Тайёрлаш вақти келди: № ", "Tayyorlash vaqti keldi: № ", "Пора готовить: № ", "Time to cook: No. "];
const KG = ["кг", "kg", "кг", "kg"], PCS = ["дона", "dona", "шт", "pcs"], SUM = ["сўм", "so‘m", "сум", "soum"];
const LTR = ["л", "l", "л", "l"];
const LOW = ["Омборда тугаяпти", "Omborda tugayapti", "Заканчивается на складе", "Running low in stock"];
const LEFT = ["қолди", "qoldi", "осталось", "left"], OUT = ["тугади", "tugadi", "закончилось", "sold out"];
const CT: Record<string, string[]> = {
  acc: ["№ {n} буюртмангиз қабул қилинди", "№ {n} buyurtmangiz qabul qilindi", "Ваш заказ № {n} принят", "Your order No. {n} is accepted"],
  time: ["№ {n} буюртма: тайёр бўлиш вақти", "№ {n} buyurtma: tayyor bo‘lish vaqti", "Заказ № {n}: время готовности", "Order No. {n}: ready time"],
  del: ["№ {n} буюртмангиз бекор қилинди", "№ {n} buyurtmangiz bekor qilindi", "Ваш заказ № {n} отменён", "Your order No. {n} was cancelled"],
};
const AT = ["Тахминан {h} да тайёр", "Taxminan {h} da tayyor", "Готов примерно в {h}", "Ready at about {h}"];
const TEST = [
  ["Сигнал ишлаяпти", "Янги буюртмалар ҳақида шундай хабар келади"],
  ["Signal ishlayapti", "Yangi buyurtmalar haqida shunday xabar keladi"],
  ["Сигнал работает", "Так будут приходить новые заказы"],
  ["The signal works", "New orders will arrive like this"],
];
const REPEATS = 3, PAUSE = 45_000;

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

// deno-lint-ignore no-explicit-any
async function load(hook: string, id: string | null): Promise<any> {
  const { data, error } = await db.rpc("baliq_push_data", { p_hook: hook, p_id: id });
  if (error) throw error;
  return data;
}

// deno-lint-ignore no-explicit-any
async function send(hook: string, d: any, subs: any[], text: (l: number) => { title: string; body: string }, tag: string, TTL = 900) {
  const vapidDetails = { subject: "https://zairxon.github.io/baliq/", publicKey: d.pub, privateKey: d.priv };
  await Promise.all(subs.map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys }, JSON.stringify({ ...text(LANGS.indexOf(s.lang)), tag }),
        { vapidDetails, TTL, urgency: "high", topic: tag });
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await db.rpc("baliq_push_gone", { p_hook: hook, p_endpoint: s.endpoint });
      else console.error("push failed", code, (e as Error).message);
    }
  }));
}

// deno-lint-ignore no-explicit-any
function total(lines: any[], l: number) {
  if (lines.some((x) => typeof x.p !== "number")) return "";
  return " = " + String(lines.reduce((s, x) => s + Math.round(x.p * x.kg), 0)).replace(/\B(?=(\d{3})+$)/g, " ") + " " + SUM[l];
}

// deno-lint-ignore no-explicit-any
function goods(d: any, l: number) {
  // deno-lint-ignore no-explicit-any
  const item = (f: string) => d.fish.find((y: any) => y.id === f);
  // deno-lint-ignore no-explicit-any
  return d.order.lines.map((x: any) => {
    const f = item(x.f), name = f ? (typeof f.n === "string" ? f.n : f.n[l]) : "—";
    return `${name} ${l === 3 ? x.kg : String(x.kg).replace(".", ",")} ${(f?.x ? PCS : KG)[l]}`;
  }).join(", ");
}
const hm = (ms: number) => new Date(ms).toLocaleTimeString("en-GB", { timeZone: "Asia/Tashkent", hour: "2-digit", minute: "2-digit" });
const by = (ms: number | null, l: number) => ms ? ", " + BY[l].replace("{h}", hm(ms)) : "";

async function due(hook: string, id: string) {
  const d = await load(hook, id), o = d?.order;
  if (!o?.due) return;
  await send(hook, d, d.subs, (l) => ({ title: DUE[l] + o.no + by(o.want, l), body: goods(d, l) + "\n" + [o.phone, o.name].filter(Boolean).join(" · ") }), o.id);
}

async function ring(hook: string, id: string) {
  for (let i = 0; i < REPEATS; i++) {
    if (i) await new Promise((r) => setTimeout(r, PAUSE));
    const d = await load(hook, id), o = d?.order;
    if (!o || o.st !== "new") return;
    await send(hook, d, d.subs, (l) => ({
      title: NEW[l] + o.no + by(o.want, l),
      body: goods(d, l) + total(o.lines, l) + "\n" + [o.phone, o.name].filter(Boolean).join(" · "),
    }), o.id);
  }
}

/* k is what happened; the text shows the order as it is now */
async function client(hook: string, id: string, k: string) {
  const d = await load(hook, id), o = d?.order;
  if (!o || !CT[k] || !d.csubs.length || (k === "del") !== (o.st === "del")) return;
  const h = o.rdy && k !== "del" ? hm(o.rdy) : "";
  await send(hook, d, d.csubs, (l) => ({ title: CT[k][l].replace("{n}", o.no), body: h ? AT[l].replace("{h}", h) : "Qumabad Baliq" }), o.id, 3600);
}

async function low(hook: string, ids: unknown[]) {
  const d = await load(hook, null);
  // deno-lint-ignore no-explicit-any
  const items = d.fish.filter((f: any) => ids.includes(f.id) && d.stock?.[f.id]?.s > 0);
  if (!items.length) return;
  await send(hook, d, d.subs, (l) => ({
    title: LOW[l],
    // deno-lint-ignore no-explicit-any
    body: items.map((f: any) => {
      const s = d.stock[f.id], name = typeof f.n === "string" ? f.n : f.n[l];
      const left = String(Math.round(s.l * 1000) / 1000).replace(".", l === 3 ? "." : ",");
      return `${name}: ` + (s.n <= 0 ? OUT[l] : `${LEFT[l]} ${left} ${(f.v ? LTR : f.x ? PCS : KG)[l]}`);
    }).join("\n"),
  }), "low");
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response(null, { status: 405 });
  const b = await req.json().catch(() => null);
  if (typeof b?.hook !== "string") return new Response(null, { status: 403 });
  const d = await load(b.hook, null);
  if (!d) return new Response(null, { status: 403 });
  if (typeof b.test === "string") {
    // deno-lint-ignore no-explicit-any
    await send(b.hook, d, d.subs.filter((s: any) => s.endpoint === b.test), (l) => ({ title: TEST[l][0], body: TEST[l][1] }), "test");
  } else if (Array.isArray(b.low)) EdgeRuntime.waitUntil(low(b.hook, b.low).catch((e) => console.error(e)));
  else if (typeof b.client === "string") EdgeRuntime.waitUntil(client(b.hook, b.client, String(b.k)).catch((e) => console.error(e)));
  else if (typeof b.due === "string") EdgeRuntime.waitUntil(due(b.hook, b.due).catch((e) => console.error(e)));
  else if (typeof b.id === "string") EdgeRuntime.waitUntil(ring(b.hook, b.id).catch((e) => console.error(e)));
  return new Response("ok");
});
