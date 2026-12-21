// Dépôt d'un justificatif d'absence par le salarié depuis son téléphone (adresse de dépôt signée, usage unique).
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const OK = /^(image\/(jpeg|png|webp|gif)|application\/pdf)$/;
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const { token, name, type, size } = await req.json();
    if (typeof token !== "string") return json({ error: "bad_request" }, 400);
    if (!OK.test(String(type || ""))) return json({ error: "type" }, 400);
    if (+size > 20 * 1024 * 1024) return json({ error: "size" }, 400);
    const { data: eid, error } = await sb.rpc("emp_from_token_srv", { p_token: token });
    if (error || !eid) return json({ error: "session" }, 401);
    const safe = String(name || "justificatif").normalize("NFD").replace(/[^\w.\-]+/g, "_").slice(-80);
    const path = `${eid}/${crypto.randomUUID()}-${safe}`;
    const { data, error: e2 } = await sb.storage.from("justificatifs").createSignedUploadUrl(path);
    if (e2) return json({ error: "storage" }, 500);
    return json({ path, token: data.token });
  } catch (_e) { return json({ error: "server" }, 500); }
});
