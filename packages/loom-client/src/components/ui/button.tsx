import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";

import { cn } from "../../lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-all cursor-pointer disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none focus-visible:ring-game-focus/50 focus-visible:ring-[3px]",
  {
    variants: {
      variant: {
        default: "bg-game-button text-game-text-on-primary shadow-xs hover:bg-game-button/90",
        primary: "bg-game-button text-game-text-on-primary shadow-xs hover:bg-game-button/90",
        destructive: "bg-game-error text-game-text-on-primary shadow-xs hover:bg-game-error-active",
        outline:
          "border border-game-interactive bg-game-background shadow-xs hover:bg-game-highlight text-game-text",
        secondary: "bg-game-secondary text-game-text shadow-xs hover:bg-game-secondary/80",
        ghost: "hover:bg-game-secondary text-game-text",
        link: "text-game-interactive underline-offset-4 hover:underline",
      },
      size: {
        default: "h-11 px-5 py-2 has-[>svg]:px-4",
        sm: "h-9 rounded-md gap-1.5 px-4 has-[>svg]:px-3",
        lg: "h-12 rounded-md px-8 has-[>svg]:px-5",
        icon: "size-11",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  }) {
  const Comp = asChild ? Slot : "button";

  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
