// SHA-256 of the deployment's random, server-only storage credential.
const credentialHash = "78c8c9133bbd5f50897ee81f3efde8fc4764bd989dabe0c2e115d8a5bde79d7c";
const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const bucket = "event-photos";

Deno.serve(async (req) => {
  const credential = req.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(credential));
  const hash = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
  if (hash !== credentialHash) return new Response(null, { status: 401 });
  const headers = { apikey: serviceKey, Authorization: "Bearer " + serviceKey };
  const base = supabaseUrl + "/storage/v1";
  if (req.method === "POST") {
    return fetch(base + "/bucket", {
      method: "POST", headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ id: bucket, name: bucket, public: false, file_size_limit: 4194304, allowed_mime_types: ["image/*"] }),
    });
  }
  const key = new URL(req.url).searchParams.get("key") ?? "";
  if (!/^[a-zA-Z0-9_-]+\/[a-zA-Z0-9_-]+$/.test(key)) return new Response(null, { status: 400 });
  if (req.method === "PUT") {
    return fetch(base + "/object/" + bucket + "/" + key, {
      method: "POST", headers: { ...headers, "Content-Type": req.headers.get("content-type") || "application/octet-stream" },
      body: req.body,
    });
  }
  if (req.method !== "GET") return new Response(null, { status: 405 });
  const signed = await fetch(base + "/object/sign/" + bucket + "/" + key, {
    method: "POST", headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ expiresIn: 900 }),
  });
  if (!signed.ok) return new Response(null, { status: signed.status });
  const { signedURL } = await signed.json();
  return Response.json({ url: base + signedURL }, { headers: { "Cache-Control": "no-store" } });
});
