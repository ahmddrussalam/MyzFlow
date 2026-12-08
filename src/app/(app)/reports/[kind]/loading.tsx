import { ChartSkeleton, LoadingLabel, PageHeaderSkeleton, StatGridSkeleton } from "@/components/skeleton";

export default function ReportLoading() {
  return (
    <div>
      <LoadingLabel text="Menyusun laporan…" />
      <PageHeaderSkeleton />
      <StatGridSkeleton count={8} />
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ChartSkeleton />
        <ChartSkeleton />
      </div>
    </div>
  );
}
