const categories = [
  { id: "enabled", label: "Enabled Services" },
  { id: "trace", label: "Trace" },
  { id: "digital", label: "Digital Prime Meta" },
  { id: "udc", label: "UDC" },
];

const documents = [
  { id: "collector", categoryId: "enabled", label: "Telemetry collector.pdf" },
  { id: "onboarding", categoryId: "enabled", label: "Integration checklist.pdf" },
  { id: "tracing", categoryId: "trace", label: "Trace pipeline.pdf" },
  { id: "metadata", categoryId: "digital", label: "Metadata catalog.pdf" },
  { id: "events", categoryId: "udc", label: "Event ingestion.pdf" },
];

const sections = [
  {
    id: "trace-context", documentId: "collector", label: "Correlation fields", page: 3,
    excerpt: "The collector forwards the trace ID with each telemetry event so downstream records can be grouped by request.",
  },
  {
    id: "collector-schema", documentId: "collector", label: "Event validation", page: 6,
    excerpt: "The collector checks each event against its declared schema version before forwarding it for ingestion.",
  },
  {
    id: "integration-schema", documentId: "onboarding", label: "Schema review", page: 2,
    excerpt: "Before onboarding a producer, verify that its event payload matches the registered schema version.",
  },
  {
    id: "trace-grouping", documentId: "tracing", label: "Request grouping", page: 4,
    excerpt: "The trace pipeline groups spans and telemetry records by their shared trace ID to reconstruct a request.",
  },
  {
    id: "schema-registry", documentId: "metadata", label: "Schema catalog", page: 5,
    excerpt: "The catalog lists event schemas by version so consumers can look up the fields expected in each payload.",
  },
  {
    id: "ingestion-validation", documentId: "events", label: "Payload validation", page: 7,
    excerpt: "The ingestion service resolves the declared schema version and checks the payload before accepting an event.",
  },
];

const documentById = new Map(documents.map((item) => [item.id, item]));
const categoryById = new Map(categories.map((item) => [item.id, item]));
const sectionById = new Map(sections.map((item) => [item.id, item]));

const matches = [
  { source: "trace-context", target: "trace-grouping", score: 0.91 },
  { source: "collector-schema", target: "ingestion-validation", score: 0.86 },
  { source: "integration-schema", target: "ingestion-validation", score: 0.83 },
  { source: "schema-registry", target: "ingestion-validation", score: 0.88 },
];

function getRelationships(resolveNode, focusIds = null) {
  const relationships = new Map();

  for (const match of matches) {
    const source = resolveNode(sectionById.get(match.source));
    const target = resolveNode(sectionById.get(match.target));
    if (source === target || (focusIds && !focusIds.has(source) && !focusIds.has(target))) {
      continue;
    }

    // Sort endpoints to group matches in either direction into one dotted edge.
    const id = [source, target].sort().join(":");
    const relationship = relationships.get(id) ?? { id, source, target, matches: [] };
    relationship.matches.push(match);
    relationships.set(id, relationship);
  }

  return [...relationships.values()].map((relationship) => ({
    ...relationship,
    matches: relationship.matches.sort((first, second) => second.score - first.score),
  }));
}

function expandNeighbors(items, relationships, lookup) {
  const ids = new Set(items.map((item) => item.id));
  for (const { source, target } of relationships) {
    ids.add(source);
    ids.add(target);
  }
  return [...ids].map((id) => lookup.get(id));
}

export function getSampleGraph(view) {
  if (!view.categoryId) {
    return {
      nodes: categories.map((category) => {
        const count = documents.filter((doc) => doc.categoryId === category.id).length;
        return { ...category, caption: `${count} ${count === 1 ? "document" : "documents"}` };
      }),
      relationships: getRelationships((section) => documentById.get(section.documentId).categoryId),
    };
  }

  if (!view.documentId) {
    const items = documents.filter((doc) => doc.categoryId === view.categoryId);
    const relationships = getRelationships((section) => section.documentId, new Set(items.map(({ id }) => id)));
    return {
      nodes: expandNeighbors(items, relationships, documentById).map((doc) => ({
        ...doc,
        caption: categoryById.get(doc.categoryId).label,
        related: doc.categoryId !== view.categoryId,
      })),
      relationships,
    };
  }

  const items = sections.filter((section) => section.documentId === view.documentId);
  const relationships = getRelationships((section) => section.id, new Set(items.map(({ id }) => id)));
  return {
    nodes: expandNeighbors(items, relationships, sectionById).map((section) => ({
      ...section,
      caption: documentById.get(section.documentId).label,
      related: section.documentId !== view.documentId,
    })),
    relationships,
  };
}

export { categoryById, documentById, sectionById };
