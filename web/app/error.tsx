"use client";

import { PageError } from "@/components/layout/page-error";

/**
 * A layout failed, for example the sidebar's `GET /auth/me` while the API is down: `(app)/error.tsx`
 * sits below that layout, so this one shows the error without the sidebar.
 */
export default PageError;
