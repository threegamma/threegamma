import { create } from "zustand";

interface BoxerStore {
  _placeholder?: never;
}

export const useBoxerStore = create<BoxerStore>()(() => ({}));
