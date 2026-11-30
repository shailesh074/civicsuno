import { Construction, Droplets, Lightbulb, Trash2, Waves, type LucideIcon } from "lucide-react";
import type { Category } from "@/types/complaint";

export const CATEGORY_ICON: Record<Category, LucideIcon> = {
  road_damage: Construction,
  garbage: Trash2,
  streetlight: Lightbulb,
  water_leakage: Droplets,
  drainage: Waves,
};

export const CATEGORY_TINT: Record<Category, string> = {
  road_damage: "bg-amber-50 text-amber-600",
  garbage: "bg-emerald-50 text-emerald-600",
  streetlight: "bg-yellow-50 text-yellow-600",
  water_leakage: "bg-sky-50 text-sky-600",
  drainage: "bg-cyan-50 text-cyan-700",
};

export function CategoryBadge({ category, className = "h-11 w-11" }: { category: Category | null; className?: string }) {
  const Icon = category ? CATEGORY_ICON[category] : Construction;
  const tint = category ? CATEGORY_TINT[category] : "bg-slate-100 text-slate-600";
  return (
    <span className={`grid shrink-0 place-items-center rounded-2xl ${tint} ${className}`}>
      <Icon className="h-5 w-5" />
    </span>
  );
}
