import { create } from 'zustand';
import { uid } from '@/lib/utils';

export interface Toast {
  id: string;
  title: string;
  tone: 'default' | 'success' | 'warn' | 'risk';
}

interface UIState {
  paletteOpen: boolean;
  setPalette: (v: boolean) => void;

  aiReady: boolean;
  setAiReady: (v: boolean) => void;

  toasts: Toast[];
  toast: (title: string, tone?: Toast['tone']) => void;
  dismiss: (id: string) => void;
}

export const useStore = create<UIState>((set, get) => ({
  paletteOpen: false,
  setPalette: (v) => set({ paletteOpen: v }),

  aiReady: false,
  setAiReady: (v) => set({ aiReady: v }),

  toasts: [],
  toast: (title, tone = 'default') => {
    const id = uid('t_');
    set({ toasts: [...get().toasts, { id, title, tone }] });
    setTimeout(() => get().dismiss(id), 3600);
  },
  dismiss: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
}));
