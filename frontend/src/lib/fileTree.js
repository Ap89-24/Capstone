/**
 * Converts a flat array of relative file paths into a sorted nested tree
 * (directories first, then files, both alphabetically).
 */
export function buildFileTree(paths) {
  const root = { name: '', path: '', type: 'dir', children: [] };

  for (const rawPath of paths) {
    const normalized = String(rawPath).replace(/\\/g, '/').replace(/^\/+/, '');
    if (!normalized) continue;

    const parts = normalized.split('/');
    let current = root;

    parts.forEach((part, idx) => {
      const isFile = idx === parts.length - 1;
      const nodePath = parts.slice(0, idx + 1).join('/');

      let existing = current.children.find((child) => child.name === part);
      if (!existing) {
        existing = {
          name: part,
          path: nodePath,
          type: isFile ? 'file' : 'dir',
          children: isFile ? undefined : [],
        };
        current.children.push(existing);
      }
      if (!isFile) {
        current = existing;
      }
    });
  }

  const sortNodes = (nodes) => {
    nodes.sort((a, b) => {
      if (a.type !== b.type) {
        return a.type === 'dir' ? -1 : 1;
      }
      return a.name.localeCompare(b.name);
    });
    for (const node of nodes) {
      if (node.children) {
        sortNodes(node.children);
      }
    }
  };

  sortNodes(root.children);
  return root.children;
}
