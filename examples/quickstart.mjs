import { createDefaultNodeExpander } from "specimen-locality-expander/node";
const engine = createDefaultNodeExpander();
for (const verbatimLocality of ["CA, Yosemite Valley", "US: CA, Yosemite Valley"]) {
  const result = engine.expand({ verbatimLocality });
  console.log(result.status, result.candidates.map(c => c.expandedText).join(" | "));
}
