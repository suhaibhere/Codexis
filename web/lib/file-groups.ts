export type FileGroup = {
  name: string;
  path: string;
  files: string[];
  folders: FileGroup[];
};

export function groupFiles(files: string[]): FileGroup {
  const root: FileGroup = { name: "", path: "", files: [], folders: [] };
  const groups = new Map<string, FileGroup>([["", root]]);
  for (const file of files) {
    const parts = file.split("/");
    let parent = root;
    let path = "";
    for (const name of parts.slice(0, -1)) {
      path = path ? path + "/" + name : name;
      let folder = groups.get(path);
      if (!folder) {
        folder = { name, path, files: [], folders: [] };
        groups.set(path, folder);
        parent.folders.push(folder);
      }
      parent = folder;
    }
    parent.files.push(file);
  }
  return root;
}
