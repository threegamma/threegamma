import { Link } from "@tanstack/react-router";
import { BarChart3, BookOpen, LayoutGrid, Palette, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const ADMIN_LINKS = [
  {
    to: "/admin/stats",
    label: "Admin Dashboard",
    icon: BarChart3,
  },
  {
    to: "/gallery",
    label: "Gallery",
    icon: LayoutGrid,
  },
  {
    to: "/examples",
    label: "Examples",
    icon: BookOpen,
  },
  {
    to: "/icons",
    label: "Icons",
    icon: Palette,
  },
] as const;

export function AdminPanelDropdown() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-auto gap-2 rounded-full p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          <Shield className="h-5 w-5" />
          <span className="sr-only">Open admin panel</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        {ADMIN_LINKS.map((link) => {
          const Icon = link.icon;

          return (
            <DropdownMenuItem key={link.to} asChild className="cursor-pointer">
              <Link to={link.to}>
                <Icon className="mr-2 h-4 w-4" />
                <span>{link.label}</span>
              </Link>
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
