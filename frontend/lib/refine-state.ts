import { create } from "zustand";

/** Há uma gaveta "Refinar" aberta? A barra de passos usa isso para marcar o passo atual. */
export const useRefineState = create<{ open: boolean; setOpen: (open: boolean) => void }>((set) => ({
  open: false,
  setOpen: (open) => set({ open }),
}));
