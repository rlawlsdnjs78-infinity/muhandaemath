import { InfinityLogo } from "@/components/InfinityLogo";

export default function Loading() {
  return (
    <div role="status" className="flex flex-col items-center justify-center gap-3 py-24 text-slate-500">
      <InfinityLogo className="h-14 w-28" gradientId="logo-loading" />
      <p className="font-bold">불러오는 중…</p>
    </div>
  );
}
