import type { IconifyIcon } from "@iconify/types";
import { cn } from "../lib/utils";
import { Icon } from "./Icon";

export interface MeterProps {
  value: number;
  max: number;
  icon: IconifyIcon;
  iconClassName?: string;
  emptyClassName?: string;
}

export function Meter({
  value,
  max,
  icon,
  iconClassName,
  emptyClassName = "opacity-30",
}: MeterProps) {
  return (
    <div className="flex items-center gap-0.5">
      {Array.from({ length: max }, (_, i) => (
        <Icon key={i} icon={icon} className={cn(iconClassName, i >= value && emptyClassName)} />
      ))}
    </div>
  );
}
