import { STATUS_LABEL, STATUS_STYLE } from "@/lib/ui";

export default function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLE[status] ?? "bg-neutral-100 text-neutral-700"}`}
    >
      {STATUS_LABEL[status] ?? status}
    </span>
  );
}
