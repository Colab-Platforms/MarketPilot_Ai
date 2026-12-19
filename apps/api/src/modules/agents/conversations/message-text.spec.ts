import type { UiBlock } from '@marketpilot/contracts';
import { toModelTexts } from './message-text';

const image: UiBlock = {
  type: 'selected_image',
  imageId: '0193a000-0000-7000-8000-000000000001',
  url: 'https://x.test/a.png',
  label: 'Wafer bar on a gym bag',
  details: '<selected_image>headline: Fuel</selected_image>',
};

describe('toModelTexts', () => {
  it('keeps the image details on later turns, written once on the latest message', () => {
    const texts = toModelTexts([
      { content: 'make it darker', blocks: [image] },
      { content: 'now remove the labels', blocks: [image] },
    ]);
    expect(texts[0]).toBe('(about the attached image 0193a000-0000-7000-8000-000000000001: Wafer bar on a gym bag)\nmake it darker');
    expect(texts[1]).toBe('<selected_image>headline: Fuel</selected_image>\nnow remove the labels');
  });

  it('notes images the copilot started, even with no words', () => {
    const [text] = toModelTexts([
      { content: '', blocks: [{ type: 'image_generation', generationId: image.imageId, format: 'story', variants: 2 }] },
    ]);
    expect(text).toBe('(started creating 2 story images)');
  });

  it('excludes run_cost blocks so billing telemetry is never fed back to the model', () => {
    const [text] = toModelTexts([
      {
        content: 'Here is your answer.',
        blocks: [
          {
            type: 'run_cost',
            runId: 'r1',
            promptTokens: 100,
            completionTokens: 20,
            costUsd: 0.001,
            costInr: 0.100225,
            models: [],
          },
        ],
      },
    ]);
    expect(text).toBe('Here is your answer.');
  });
});
