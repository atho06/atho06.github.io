import { queryOptions } from "@tanstack/react-query";

import { getEditorAccess, getSiteContent } from "./site-content.functions";

export const siteContentQuery = queryOptions({
  queryKey: ["site-content"],
  queryFn: () => getSiteContent(),
});

export const editorAccessQuery = queryOptions({
  queryKey: ["editor-access"],
  queryFn: () => getEditorAccess(),
});
