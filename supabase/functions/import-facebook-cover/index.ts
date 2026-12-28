import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

function isAllowedFacebookUrl(value: URL): boolean {
  return value.protocol === "https:" &&
    (value.hostname === "fbcdn.net" || value.hostname.endsWith(".fbcdn.net"));
}

function responseJson(body: Record<string, unknown>, status: number, headers: HeadersInit) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...Object.fromEntries(new Headers(headers)), "Content-Type": "application/json" },
  });
}

function hasExpectedSignature(bytes: Uint8Array, mime: string): boolean {
  if (mime === "image/jpeg") {
    return bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (mime === "image/png") {
    return bytes.length > 8 &&
      bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  }
  if (mime === "image/webp") {
    return bytes.length > 12 &&
      String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
      String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
  }
  return false;
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("Origin") ?? "";
  const allowedOrigins = new Set([
    "https://sauldainaweb.vercel.app",
    "https://sauldainaweb-git-feature-bilingual-story-fields-saul-and-daina.vercel.app",
  ]);
  const previewOrigin = /^https:\/\/sauldainaweb-[a-z0-9-]+-saul-and-daina\.vercel\.app$/.test(origin);
  const corsOrigin = allowedOrigins.has(origin) || previewOrigin ? origin : "https://sauldainaweb.vercel.app";
  const corsHeaders = {
    "Access-Control-Allow-Origin": corsOrigin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };

  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return responseJson({ error: "Method not allowed." }, 405, corsHeaders);
  }
  if (origin && !allowedOrigins.has(origin) && !previewOrigin) {
    return responseJson({ error: "Origin is not allowed." }, 403, corsHeaders);
  }

  try {
    const authorization = req.headers.get("Authorization");
    if (!authorization) {
      return responseJson({ error: "Administrator sign-in is required." }, 401, corsHeaders);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseKey = Deno.env.get("SUPABASE_ANON_KEY") ??
      Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
    if (!supabaseUrl || !supabaseKey) {
      return responseJson({ error: "Supabase function configuration is incomplete." }, 500, corsHeaders);
    }

    const supabase = createClient(supabaseUrl, supabaseKey, {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData.user || userData.user.app_metadata?.role !== "admin") {
      return responseJson({ error: "Administrator access is required." }, 403, corsHeaders);
    }

    const payload = await req.json().catch(() => null);
    if (!payload || typeof payload.source_url !== "string") {
      return responseJson({ error: "A Facebook photo URL is required." }, 400, corsHeaders);
    }

    let currentUrl: URL;
    try {
      currentUrl = new URL(payload.source_url);
    } catch {
      return responseJson({ error: "The photo URL is invalid." }, 400, corsHeaders);
    }
    if (!isAllowedFacebookUrl(currentUrl)) {
      return responseJson({ error: "Only direct Facebook CDN image URLs are accepted." }, 400, corsHeaders);
    }

    let imageResponse: Response | null = null;
    for (let attempt = 0; attempt < 4; attempt++) {
      const fetched = await fetch(currentUrl, {
        redirect: "manual",
        headers: { Accept: "image/jpeg,image/png,image/webp" },
      });
      if ([301, 302, 303, 307, 308].includes(fetched.status)) {
        const location = fetched.headers.get("Location");
        if (!location) {
          return responseJson({ error: "The Facebook image redirect was invalid." }, 502, corsHeaders);
        }
        const nextUrl = new URL(location, currentUrl);
        if (!isAllowedFacebookUrl(nextUrl)) {
          return responseJson({ error: "The image redirected outside the Facebook CDN." }, 400, corsHeaders);
        }
        currentUrl = nextUrl;
        continue;
      }
      imageResponse = fetched;
      break;
    }

    if (!imageResponse || !imageResponse.ok) {
      return responseJson({ error: "Facebook did not return the image. Please refresh the photo link." }, 502, corsHeaders);
    }

    const mimeType = (imageResponse.headers.get("Content-Type") ?? "").split(";")[0].trim().toLowerCase();
    if (!ALLOWED_TYPES.has(mimeType)) {
      return responseJson({ error: "Only JPEG, PNG and WebP image files are accepted." }, 415, corsHeaders);
    }

    const declaredLength = Number(imageResponse.headers.get("Content-Length") ?? "0");
    if (declaredLength > MAX_IMAGE_BYTES) {
      return responseJson({ error: "The image exceeds the 10 MB limit." }, 413, corsHeaders);
    }

    const bytes = new Uint8Array(await imageResponse.arrayBuffer());
    if (!bytes.length || bytes.length > MAX_IMAGE_BYTES) {
      return responseJson({ error: "The image is empty or exceeds the 10 MB limit." }, 413, corsHeaders);
    }
    if (!hasExpectedSignature(bytes, mimeType)) {
      return responseJson({ error: "The downloaded file did not match its image type." }, 415, corsHeaders);
    }

    const extension = mimeType === "image/jpeg" ? "jpg" : mimeType === "image/png" ? "png" : "webp";
    const path = `stories/facebook-${crypto.randomUUID()}.${extension}`;
    const altText = typeof payload.story_title === "string"
      ? payload.story_title.slice(0, 240)
      : "SAUL & D’ai’na story cover";

    const imageBlob = new Blob([bytes], { type: mimeType });
    const { error: uploadError } = await supabase.storage.from("site-media").upload(path, imageBlob, {
      contentType: mimeType,
      cacheControl: "31536000",
      upsert: false,
    });
    if (uploadError) {
      return responseJson({ error: uploadError.message }, 500, corsHeaders);
    }

    const { error: metadataError } = await supabase.from("media_assets").insert({
      storage_path: path,
      alt_text: altText,
      mime_type: mimeType,
      size_bytes: bytes.length,
    });
    if (metadataError) {
      await supabase.storage.from("site-media").remove([path]);
      return responseJson({ error: metadataError.message }, 500, corsHeaders);
    }

    const publicUrl = supabase.storage.from("site-media").getPublicUrl(path).data.publicUrl;
    return responseJson({ path, public_url: publicUrl, size_bytes: bytes.length, mime_type: mimeType }, 200, corsHeaders);
  } catch {
    return responseJson({ error: "The Facebook image could not be imported." }, 500, corsHeaders);
  }
});
