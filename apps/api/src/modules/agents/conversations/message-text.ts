import type { UiBlock } from '@marketpilot/contracts';

interface StoredMessage {
  content: string;
  blocks: UiBlock[];
}

// Notes for what a message carried besides its words.
function note(block: UiBlock, fullImages: boolean): string | null {
  switch (block.type) {
    case 'selected_image':
      return fullImages ? block.details : `(about the attached image ${block.imageId}: ${block.label})`;
    case 'image_generation':
      return `(started creating ${block.variants} ${block.format} image${block.variants === 1 ? '' : 's'})`;
    case 'approval':
      return `(asked the owner to approve "${block.title}": ${block.status})`;
    case 'sources':
    case 'run_cost':
      return null;
  }
}

// Messages as the model and the summary read them. An attached image's details are written out
// once, on the latest message that carried it; earlier ones only name it.
export function toModelTexts(messages: readonly StoredMessage[]): string[] {
  const written = new Set<string>();
  const texts = new Array<string>(messages.length);
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const { content, blocks } = messages[i] as StoredMessage;
    const notes = blocks.flatMap((block) => {
      const first = block.type === 'selected_image' && !written.has(block.imageId);
      if (block.type === 'selected_image') written.add(block.imageId);
      return note(block, first) ?? [];
    });
    texts[i] = [...notes, content].filter(Boolean).join('\n');
  }
  return texts;
}
