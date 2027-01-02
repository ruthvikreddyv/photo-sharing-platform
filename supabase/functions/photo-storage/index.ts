const storageToken = Deno.env.get("PHOTO_STORAGE_TOKEN");
const encoder = new TextEncoder();
const tokenDigest = storageToken && storageToken.length >= 32
  ? crypto.subtle.digest("SHA-256", encoder.encode(storageToken))
  : null;
const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const bucket = "event-photos";

Deno.serve(async (req) => {
  if (!tokenDigest) return new Response(null, { status: 503 });
  const credential = req.headers.get("authorization");
  if (!credential?.startsWith("Bearer ")) return new Response(null, { status: 401 });
  const expected = new Uint8Array(await tokenDigest);
  const actual = new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(credential.slice(7))));
  let difference = 0;
  for (let i = 0; i < expected.length; i++) difference |= expected[i] ^ actual[i];
  if (difference !== 0) return new Response(null, { status: 401 });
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
  if (req.method === "DELETE") {
    return fetch(base + "/object/" + bucket, {
      method: "DELETE", headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ prefixes: [key] }),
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
