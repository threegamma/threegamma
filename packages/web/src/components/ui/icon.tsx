import { getIcon, type IconKey } from "@fifth-door/loom";
import { Icon as IconifyIcon } from "@iconify/react";
import type { CSSProperties } from "react";

import { cn } from "@/lib/utils";

interface IconProps {
  /** Icon key from the Icons constant */
  icon: IconKey;
  /** Additional CSS classes */
  className?: string;
  /** Inline styles */
  style?: CSSProperties;
}

/**
 * Renders an icon using Iconify.
 *
 * @example
 * ```tsx
 * <Icon icon="trophy" className="w-8 h-8" />
 * <Icon icon="dice" className="w-12 h-12 text-primary" />
 * ```
 */
export function Icon({ icon, className, style }: IconProps) {
  const iconId = getIcon(icon);
  return <IconifyIcon icon={iconId} className={cn("inline-block", className)} style={style} />;
}
