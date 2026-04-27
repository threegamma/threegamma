import { Icon as IconifyIcon } from "@iconify/react";
import type { IconifyIcon as IconifyIconData } from "@iconify/types";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "../lib/utils";

/** Bundled icon data object from @iconify-icons/* packages. */
export type { IconifyIcon as IconifyIconData } from "@iconify/types";

const iconVariants = cva("inline-block", {
  variants: {
    size: {
      sm: "size-4",
      md: "size-5",
      lg: "size-6",
      xl: "size-8",
    },
  },
});

type BaseIconProps = VariantProps<typeof iconVariants> & {
  className?: string;
};

export type IconProps =
  | (BaseIconProps & { icon: IconifyIconData; name?: never })
  | (BaseIconProps & { name: IconifyIconData; icon?: never });

/**
 * Renders an icon from bundled Iconify icon data.
 *
 * Accepts icon data objects imported from @iconify-icons/* packages.
 * This ensures icons are bundled at compile time with zero runtime network requests.
 */
export function Icon({ icon, name, size, className }: IconProps) {
  const iconData = icon ?? name;
  return <IconifyIcon icon={iconData} className={cn(iconVariants({ size }), className)} />;
}
