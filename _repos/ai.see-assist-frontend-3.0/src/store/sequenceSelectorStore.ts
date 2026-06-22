import { create } from 'zustand';

interface SequenceSelectorState {
  isSequenceSelectorOpen: boolean;
  setIsSequenceSelectorOpen: (isOpen: boolean) => void;
}

export const useSequenceSelectorStore = create<SequenceSelectorState>(set => ({
  isSequenceSelectorOpen: false,
  setIsSequenceSelectorOpen: (isOpen: boolean) =>
    set({ isSequenceSelectorOpen: isOpen }),
}));
