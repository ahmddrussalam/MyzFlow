import { ChartSkeleton, LoadingLabel, PageHeaderSkeleton, StatGridSkeleton } from "@/components/skeleton";

export default function DashboardLoading() {
  return (
    <div>
      <LoadingLabel text="Memuat dashboard…" />
      <PageHeaderSkeleton />
      <StatGridSkeleton count={4} />
      <StatGridSkeleton count={5} className="mt-3 sm:grid-cols-3 xl:grid-cols-5" />
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ChartSkeleton />
        <ChartSkeleton />
      </div>
    </div>
  );
}
