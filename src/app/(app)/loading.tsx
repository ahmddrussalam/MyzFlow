import { LoadingLabel, PageHeaderSkeleton, TableSkeleton } from "@/components/skeleton";

/** Shown instantly on every navigation inside the app while the page loads. */
export default function Loading() {
  return (
    <div>
      <LoadingLabel />
      <PageHeaderSkeleton />
      <TableSkeleton />
    </div>
  );
}
