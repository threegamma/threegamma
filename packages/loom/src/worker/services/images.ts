import type { ImageService, PhotoOptions } from "../../sdk/core/services/ImageService";
import type { MethodRegistry } from "./types";

export const imagesMethods: MethodRegistry<ImageService> = {
  getPhoto: (args, svc) => svc.getPhoto(args[0] as PhotoOptions | undefined),
};
