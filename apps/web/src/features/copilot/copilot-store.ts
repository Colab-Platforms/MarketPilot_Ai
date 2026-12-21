import { create } from 'zustand';

// A generated image the chat is about. Its details are loaded on the server from the id.
export interface SelectedImage {
  id: string;
  url: string;
  label: string;
  // A generated image is the studio's own id. A library picture (from the calendar) is resolved on the server.
  kind?: 'generated_image' | 'library_asset';
}

// A finished copilot answer, tagged with the editor session it was sent in.
export interface EditorReply {
  text: string;
  session: string;
}

interface CopilotPanelState {
  image: SelectedImage | null;
  editImage(image: SelectedImage): void;
  clearImage(): void;
  // One id per open of the editor for a saved post. Replies are only offered while it is the active one.
  editorSession: string | null;
  startEditorSession(id: string): void;
  // Ends the session only if it is still the active one.
  endEditorSession(id: string): void;
  // The latest finished answer that belongs to the active editor session.
  lastReply: EditorReply | null;
  setLastReply(reply: EditorReply | null): void;
  // The caption in the open editor, as it is now. Sent with each message so the copilot reads what the owner sees.
  editorCaption: string | null;
  setEditorCaption(caption: string | null): void;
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
  editorSession: null,
  lastReply: null,
  editorCaption: null,
  editImage: (image) => set({ image, open: true }),
  clearImage: () => set({ image: null }),
  startEditorSession: (editorSession) => set({ editorSession, lastReply: null }),
  endEditorSession: (id) =>
    set((state) => (state.editorSession === id ? { editorSession: null, lastReply: null, editorCaption: null } : {})),
  setLastReply: (lastReply) => set({ lastReply }),
  setEditorCaption: (editorCaption) => set({ editorCaption }),
  setOpen: (open) => set({ open }),
  toggle: () => set((state) => ({ open: !state.open })),
  setConversation: (conversationId) => set({ conversationId }),
  reset: () =>
    set({
      open: false,
      conversationId: null,
      image: null,
      editorSession: null,
      lastReply: null,
      editorCaption: null,
    }),
}));
