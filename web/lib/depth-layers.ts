type Link = { source: string; target: string; type_checking: boolean };

// Collapse strongly connected components, then find longest paths in the DAG.
export function depthLayers(files: string[], links: Link[]): Map<string, number> {
  const outgoing = new Map(files.map((file) => [file, [] as string[]]));
  const incoming = new Map(files.map((file) => [file, [] as string[]]));
  for (const link of links) {
    if (link.type_checking || !outgoing.has(link.source) || !incoming.has(link.target)) continue;
    outgoing.get(link.source)!.push(link.target);
    incoming.get(link.target)!.push(link.source);
  }

  const seen = new Set<string>();
  const finished: string[] = [];
  for (const file of outgoing.keys()) {
    if (seen.has(file)) continue;
    seen.add(file);
    const stack = [{ file, next: 0 }];
    while (stack.length) {
      const frame = stack[stack.length - 1];
      const neighbours = outgoing.get(frame.file)!;
      if (frame.next < neighbours.length) {
        const next = neighbours[frame.next++];
        if (!seen.has(next)) {
          seen.add(next);
          stack.push({ file: next, next: 0 });
        }
      } else {
        finished.push(frame.file);
        stack.pop();
      }
    }
  }

  const component = new Map<string, number>();
  let count = 0;
  for (const file of finished.reverse()) {
    if (component.has(file)) continue;
    const stack = [file];
    component.set(file, count);
    while (stack.length) {
      const current = stack.pop()!;
      for (const previous of incoming.get(current)!) {
        if (!component.has(previous)) {
          component.set(previous, count);
          stack.push(previous);
        }
      }
    }
    count++;
  }

  const children = Array.from({ length: count }, () => new Set<number>());
  const indegree = Array<number>(count).fill(0);
  for (const [source, targets] of outgoing) {
    const from = component.get(source)!;
    for (const target of targets) {
      const to = component.get(target)!;
      if (from !== to && !children[from].has(to)) {
        children[from].add(to);
        indegree[to]++;
      }
    }
  }
  const depth = Array<number>(count).fill(0);
  const ready = indegree.flatMap((degree, index) => degree === 0 ? [index] : []);
  for (let i = 0; i < ready.length; i++) {
    const from = ready[i];
    for (const to of children[from]) {
      depth[to] = Math.max(depth[to], depth[from] + 1);
      if (--indegree[to] === 0) ready.push(to);
    }
  }
  return new Map(files.map((file) => [file, depth[component.get(file)!]]));
}
