import { create } from 'zustand';

// A generated image the chat is about. Its details are loaded on the server from the id.
export interface SelectedImage {
  id: string;
  url: string;
  label: string;
}

interface CopilotPanelState {
  image: SelectedImage | null;
  editImage(image: SelectedImage): void;
  clearImage(): void;
  open: boolean;
  // Null until the first message of a new chat creates one.
  conversationId: string | null;
  setOpen(open: boolean): void;
  toggle(): void;
  setConversation(id: string | null): void;
  reset(): void;
}

export const useCopilotStore = create<CopilotPanelState>((set) => ({
  open: false,
  conversationId: null,
  image: null,
  editImage: (image) => set({ image, open: true }),
  clearImage: () => set({ image: null }),
  setOpen: (open) => set({ open }),
  toggle: () => set((state) => ({ open: !state.open })),
  setConversation: (conversationId) => set({ conversationId }),
  reset: () => set({ open: false, conversationId: null, image: null }),
}));
