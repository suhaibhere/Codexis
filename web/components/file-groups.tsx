import type { FileGroup } from "../lib/file-groups";

type Props = {
  group: FileGroup;
  selected: string;
  expanded: boolean;
  onSelect: (file: string) => void;
};

export function FileGroups({ group, selected, expanded, onSelect }: Props) {
  return (
    <>
      {group.folders.map((folder) => (
        <details className="folder-group" key={folder.path + ":" + expanded} open={expanded || selected.startsWith(folder.path + "/")}>
          <summary>{folder.name}/</summary>
          <div className="folder-content">
            <FileGroups group={folder} selected={selected} expanded={expanded} onSelect={onSelect} />
          </div>
        </details>
      ))}
      <ul className="plain-list">
        {group.files.map((file) => (
          <li key={file}>
            <button className="file-button" aria-pressed={selected === file} onClick={() => onSelect(file)}>
              {file.split("/").pop()}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
