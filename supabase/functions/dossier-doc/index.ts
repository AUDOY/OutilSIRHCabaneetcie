// Téléchargement par le salarié (espace téléphone) d'un document qui le concerne :
// - documents de son dossier (contrat, bulletins de salaire, etc.) visibles par lui ;
// - justificatifs d'absence liés à ses demandes, à ses absences ou à ses demandes de modification.
// Le jeton de session salarié est vérifié à chaque appel ; le lien fourni expire au bout de 2 minutes.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const { token, path, bucket } = await req.json();
    if (typeof token !== "string" || typeof path !== "string" || path.includes("..")) return json({ error: "bad_request" }, 400);
    const { data: eid, error } = await sb.rpc("emp_from_token_srv", { p_token: token });
    if (error || !eid) return json({ error: "session" }, 401);
    if (bucket === "justificatifs") {
      const { data: ok } = await sb.rpc("emp_justif_ok", { p_emp: eid, p_path: path });
      if (!ok) return json({ error: "forbidden" }, 403);
      const { data: s, error: e2 } = await sb.storage.from("justificatifs").createSignedUrl(path, 120);
      if (e2) return json({ error: "storage" }, 500);
      return json({ url: s.signedUrl });
    }
    if (!path.startsWith(eid + "/")) return json({ error: "forbidden" }, 403);
    const { data: d } = await sb.from("dossiers").select("data").eq("emp_id", eid).maybeSingle();
    const docs = ((d?.data?.docs) ?? []) as { path: string; salarie?: boolean }[];
    const doc = docs.find((x) => x.path === path);
    if (!doc || doc.salarie === false) return json({ error: "forbidden" }, 403);
    const { data: s, error: e2 } = await sb.storage.from("dossiers").createSignedUrl(path, 120);
    if (e2) return json({ error: "storage" }, 500);
    return json({ url: s.signedUrl });
  } catch (_e) { return json({ error: "server" }, 500); }
});
