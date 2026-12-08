"use client";

import { useRef, useState } from "react";
import { categoryById, documentById, getSampleGraph, sectionById } from "./sampleGraph";
import "./knowledge-map.css";

const overview = { categoryId: null, documentId: null };

function SourceExcerpt({ section }) {
  return (
    <figure className="km-excerpt">
      <figcaption>
        <strong>{section.label}</strong>
        <span>{documentById.get(section.documentId).label} &middot; p. {section.page}</span>
      </figcaption>
      <blockquote>{section.excerpt}</blockquote>
    </figure>
  );
}

export default function KnowledgeMap() {
  const [view, setView] = useState(overview);
  const [selection, setSelection] = useState(null);
  const graphHeading = useRef(null);
  const category = categoryById.get(view.categoryId);
  const doc = documentById.get(view.documentId);
  const { nodes, relationships } = getSampleGraph(view);
  const rows = Math.max(1, Math.ceil(nodes.length / 2));
  const positions = new Map(nodes.map((node, index) => [node.id, {
    x: index % 2 === 0 ? 25 : 75,
    y: ((Math.floor(index / 2) + 0.5) * 100) / rows,
  }]));
  const title = doc ? "Matching sections" : category ? "Document connections" : "Category overview";
  const description = doc
    ? "Select a section to read it, or select a connection to compare the source excerpts."
    : category
      ? "Choose a document to explore its sections. Outlined cards are related documents from other categories."
      : "Choose a Knowledge Agent category to explore its documents and their connections.";
  const selectedEdge = selection?.kind === "edge"
    ? relationships.find(({ id }) => id === selection.id)
    : null;
  const selectedSection = selection?.kind === "section" ? sectionById.get(selection.id) : null;
  const labels = new Map(nodes.map(({ id, label }) => [id, label]));
  const edgeLabel = ({ source, target }) => `${labels.get(source)} ↔ ${labels.get(target)}`;

  function changeView(nextView) {
    setView(nextView);
    setSelection(null);
    graphHeading.current?.focus();
  }

  function openNode(node) {
    if (doc) {
      setSelection({ kind: "section", id: node.id });
    } else if (category) {
      changeView({ categoryId: node.categoryId, documentId: node.id });
    } else {
      changeView({ categoryId: node.id, documentId: null });
    }
  }

  function selectEdge(id) {
    setSelection({ kind: "edge", id });
  }

  return (
    <div className="km-map">
      <header className="km-header">
        <div>
          <h1>Knowledge Map</h1>
          <p>Explore how categories, documents, and individual sections are connected.</p>
        </div>
        <span className="km-badge">Sample data</span>
      </header>

      <nav className="km-breadcrumb" aria-label="Knowledge Map breadcrumb">
        {!category ? <span aria-current="page">All categories</span> : (
          <>
            <button type="button" onClick={() => changeView(overview)}>All categories</button>
            <span aria-hidden="true">/</span>
            {doc ? (
              <>
                <button type="button" onClick={() => changeView({ categoryId: category.id, documentId: null })}>
                  {category.label}
                </button>
                <span aria-hidden="true">/</span>
                <span aria-current="page">{doc.label}</span>
              </>
            ) : <span aria-current="page">{category.label}</span>}
          </>
        )}
      </nav>

      <div className="km-workspace">
        <section className="km-panel" aria-labelledby="graph-title">
          <h2 id="graph-title" tabIndex={-1} ref={graphHeading}>{title}</h2>
          <p className="km-hint">{description}</p>

          <div className="km-graph" style={{ minHeight: Math.max(300, rows * 124) }}>
            <svg className="km-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              {relationships.map((edge) => {
                const { x: x1, y: y1 } = positions.get(edge.source);
                const { x: x2, y: y2 } = positions.get(edge.target);
                const coordinates = { x1, y1, x2, y2, vectorEffect: "non-scaling-stroke" };
                return (
                  <g key={edge.id} className="km-edge" data-selected={selectedEdge?.id === edge.id}>
                    <line {...coordinates} className="km-dotted" />
                    <line {...coordinates} className="km-hit-area" onClick={() => selectEdge(edge.id)} />
                  </g>
                );
              })}
            </svg>

            {nodes.map((node) => {
              const { x, y } = positions.get(node.id);
              return (
                <button
                  key={node.id}
                  type="button"
                  className="km-node"
                  style={{ left: `${x}%`, top: `${y}%` }}
                  data-related={node.related}
                  aria-pressed={doc ? selectedSection?.id === node.id : undefined}
                  onClick={() => openNode(node)}
                >
                  <strong>{node.label}</strong>{" "}
                  <span>{node.caption}</span>
                </button>
              );
            })}
          </div>
          <p className="km-legend"><span aria-hidden="true" /> Dotted line: sample semantic match</p>
        </section>

        <aside className="km-panel" aria-labelledby="details-title">
          <h2 id="details-title">Connection details</h2>
          <div className="km-details" aria-live="polite">
            {selectedEdge ? (
              <>
                <h3>{edgeLabel(selectedEdge)}</h3>
                <p className="km-hint">
                  Strongest sample similarity: {selectedEdge.matches[0].score.toFixed(2)}
                </p>
                {selectedEdge.matches.map((match) => (
                  <div className="km-match" key={`${match.source}:${match.target}`}>
                    <p className="km-match-label">Matching sections &middot; {match.score.toFixed(2)}</p>
                    <SourceExcerpt section={sectionById.get(match.source)} />
                    <SourceExcerpt section={sectionById.get(match.target)} />
                  </div>
                ))}
              </>
            ) : selectedSection ? (
              <SourceExcerpt section={selectedSection} />
            ) : (
              <p className="km-hint">Select a dotted line or a connection below to see what the sources have in common.</p>
            )}
          </div>
          <ul className="km-connections" aria-label="Visible connections">
            {relationships.map((edge) => (
              <li key={edge.id}>
                <button type="button" onClick={() => selectEdge(edge.id)} aria-pressed={selectedEdge?.id === edge.id}>
                  {edgeLabel(edge)}
                </button>
              </li>
            ))}
          </ul>
          {relationships.length === 0 && <p className="km-hint">No sample connections in this view.</p>}
        </aside>
      </div>
    </div>
  );
}
