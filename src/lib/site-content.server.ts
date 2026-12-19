import { createClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";

import { defaultContent, siteContentSchema, type SiteContent } from "./site-content";

// Reads the public site content as a signed-out visitor would.
export async function readSiteContent(): Promise<SiteContent> {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) return defaultContent;

  const supabasePublic = createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      // Opaque sb_ keys aren't JWTs; send only apikey, not the default Authorization bearer.
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) {
          headers.delete("Authorization");
        }
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });

  const { data, error } = await supabasePublic.from("site_content").select("content").maybeSingle();
  if (error) {
    console.error("Could not read site content", error.message);
    return defaultContent;
  }
  const parsed = siteContentSchema.safeParse(data?.content);
  return parsed.success ? parsed.data : defaultContent;
}
