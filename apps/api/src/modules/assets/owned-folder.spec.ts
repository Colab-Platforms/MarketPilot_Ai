import { ownedFolderOf } from './owned-folder';

const WORKSPACE = '11111111-2222-4333-8444-555555555555';
const OTHER = '66666666-7777-4888-8999-aaaaaaaaaaaa';
const base = 'https://res.cloudinary.com/demo/image/upload';

describe('ownedFolderOf', () => {
  it('returns the Library folder for a picture uploaded to the Library', () => {
    expect(ownedFolderOf(`${base}/v1700000000/marketpilot_library/${WORKSPACE}/pic.png`, WORKSPACE)).toBe(
      `marketpilot_library/${WORKSPACE}`,
    );
  });

  it('returns the generated folder for a picture made by the studio', () => {
    expect(ownedFolderOf(`${base}/v1700000000/marketpilot_generated/${WORKSPACE}/pic.png`, WORKSPACE)).toBe(
      `marketpilot_generated/${WORKSPACE}`,
    );
  });

  it('ignores transformations before the version segment', () => {
    expect(ownedFolderOf(`${base}/w_800,q_auto/v1700000000/marketpilot_generated/${WORKSPACE}/pic.png`, WORKSPACE)).toBe(
      `marketpilot_generated/${WORKSPACE}`,
    );
  });

  it('returns null for another workspace folder, so the download is still refused', () => {
    expect(ownedFolderOf(`${base}/v1700000000/marketpilot_generated/${OTHER}/pic.png`, WORKSPACE)).toBeNull();
  });

  it('returns null when no workspace folder is in the path', () => {
    expect(ownedFolderOf(`${base}/v1700000000/random/pic.png`, WORKSPACE)).toBeNull();
  });
});
