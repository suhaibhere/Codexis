export function matchingFiles(files: string[], query: string): string[] {
  const term = query.trim().toLowerCase();
  return files.filter((file) => file.toLowerCase().includes(term));
}
