"use client";

/**
 * An inline script that runs while the browser parses the server's HTML (Next.js's "Preventing flash
 * before hydration" guide). When React renders it on the client (an error page re-rendering the root
 * layout, for example), it becomes `text/plain`: React warns about client-rendered `<script>` tags, and
 * they never run anyway. `suppressHydrationWarning` covers the `type` difference.
 */
export function InlineScript({ html }: { html: string }) {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
