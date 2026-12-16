import { PageContent } from "@/components/layout/page-content";
import { LoadingSkeleton } from "@/components/ui/loading-skeleton";
import { card } from "@/lib/ui";

/** While a page's data loads (the sidebar stays): a card of placeholder lines. */
export default function Loading() {
  return (
    <PageContent narrow>
      <div className={card()}>
        <LoadingSkeleton />
      </div>
    </PageContent>
  );
}
