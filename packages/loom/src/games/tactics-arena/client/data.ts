import { mountain2Line as mountainsIcon } from "@fifth-door/loom-client/icons/mingcute";
import { tidalWave as wavesIcon } from "@fifth-door/loom-client/icons/streamline";
import {
  cyborg2 as robotIcon,
  shield1 as shieldIcon,
} from "@fifth-door/loom-client/icons/streamline-plump";
import type { IconifyIcon } from "@iconify/types";
import bowArrowIcon from "@iconify-icons/mdi/bow-arrow";

export const UNIT_ICONS: Record<"mech" | "archer" | "armor", IconifyIcon> = {
  mech: robotIcon,
  archer: bowArrowIcon,
  armor: shieldIcon,
};

export const TERRAIN_ICONS: Record<string, IconifyIcon> = {
  blocked: mountainsIcon,
  water: wavesIcon,
};
