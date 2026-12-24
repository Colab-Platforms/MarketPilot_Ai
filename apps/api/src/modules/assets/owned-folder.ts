// Library pictures are stored under the folder of the feature that made them: uploads under marketpilot_library and
// studio images under marketpilot_generated. Both are per workspace. This returns the folder of a picture only when it
// belongs to the given workspace, so the download check still refuses any other workspace's files.
const WORKSPACE_FOLDER_ROOTS = ['marketpilot_library', 'marketpilot_generated'] as const;

export function ownedFolderOf(url: string, workspaceId: string): string | null {
  const segments = pathSegments(url);
  for (let index = 0; index < segments.length - 1; index += 1) {
    const root = segments[index] ?? '';
    if (segments[index + 1] !== workspaceId) continue;
    if ((WORKSPACE_FOLDER_ROOTS as readonly string[]).includes(root)) return `${root}/${workspaceId}`;
  }
  return null;
}

function pathSegments(url: string): string[] {
  try {
    return new URL(url).pathname.split('/').filter((segment) => segment.length > 0);
  } catch {
    return [];
  }
}
