import type { Dependency, Graph } from "../lib/graph";

type Props = {
  graph: Graph | null;
  selected: string;
  onSelect: (file: string) => void;
};

function LinkList({ links, outgoing, onSelect }: {
  links: Dependency[];
  outgoing: boolean;
  onSelect: (file: string) => void;
}) {
  if (!links.length) return <p className="quiet">None found.</p>;
  return (
    <ul className="evidence-list">
      {links.map((link) => {
        const file = outgoing ? link.target : link.source;
        const lines = [link.line, ...link.additional_lines];
        const texts = [link.import_text, ...link.additional_import_texts];
        return (
          <li key={link.source + ":" + link.target}>
            <button className="detail-link" onClick={() => onSelect(file)}>{file}</button>
            {link.type_checking && <span className="evidence-tag">Type only</span>}
            {link.inferred && <span className="evidence-tag">Inferred</span>}
            {lines.map((line, index) => (
              <div className="evidence-line" key={line + ":" + index}>
                <span>{link.source}:{line}</span>
                {texts[index] && <code>{texts[index]}</code>}
              </div>
            ))}
          </li>
        );
      })}
    </ul>
  );
}

export function FileDetails({ graph, selected, onSelect }: Props) {
  const links = graph?.dependencies ?? [];
  return (
    <>
      <div className="section-heading"><h2>File details</h2></div>
      {!selected ? (
        <div className="details-empty">
          <span className="file-outline" aria-hidden="true" />
          <strong>No file selected</strong>
          <p>Select a node or file to inspect it.</p>
        </div>
      ) : (
        <>
          <p className="selected-path">{selected}</p>
          <section className="detail-section">
            <h3>Imports</h3>
            <LinkList links={links.filter((link) => link.source === selected)} outgoing onSelect={onSelect} />
          </section>
          <section className="detail-section">
            <h3>Imported by</h3>
            <LinkList links={links.filter((link) => link.target === selected)} outgoing={false} onSelect={onSelect} />
          </section>
        </>
      )}
    </>
  );
}
