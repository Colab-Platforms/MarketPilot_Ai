import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const STORYBOARD_GUIDES = [
  'SKILL.md',
  'roles/producer.md',
  'roles/writer.md',
  'roles/director.md',
  'roles/cinematographer.md',
  'roles/continuity.md',
  'reference/shots-and-moves.md',
  'reference/dialogue-timing.md',
  'styles/ugc.md',
] as const;

export function loadStoryboardDirectorGuidance(): string {
  const directory = join(__dirname, 'video-director');
  return STORYBOARD_GUIDES.map((file) => {
    const markdown = readFileSync(join(directory, file), 'utf8');
    // The skill's YAML header describes when to load it. The body guides the model.
    return markdown.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '').trim();
  }).join('\n\n');
}
