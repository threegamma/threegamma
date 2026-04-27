import { componentDetectors } from "./components";
import { inputDetectors } from "./input";
import { interactionDetectors } from "./interactions";
import { serviceDetectors } from "./services";
import { structureDetectors } from "./structure";

export const detectors = [
  ...componentDetectors,
  ...interactionDetectors,
  ...inputDetectors,
  ...serviceDetectors,
  ...structureDetectors,
];
