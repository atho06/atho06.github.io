import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json } from "@/integrations/supabase/types";

import { siteContentSchema } from "./site-content";
import { readSiteContent } from "./site-content.server";

export const getSiteContent = createServerFn({ method: "GET" }).handler(async () =>
  readSiteContent(),
);

// Tells the edit screen whether the signed-in account is the site owner.
export const getEditorAccess = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    return { isAdmin: data === true };
  });

export const saveSiteContent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => siteContentSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (isAdmin !== true) {
      throw new Error("Only the site owner can edit this site.");
    }

    const { data: rows, error } = await context.supabase
      .from("site_content")
      .update({ content: data as NonNullable<Json>, updated_at: new Date().toISOString() })
      .eq("id", true)
      .select("id");
    if (error || !rows || rows.length === 0) {
      console.error("Could not save site content", error?.message);
      throw new Error("Your changes could not be saved.");
    }
    return { ok: true };
  });
