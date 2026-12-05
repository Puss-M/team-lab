/**
 * School-name normalisation for the destinations page.
 *
 * "UMD", "University of Maryland" and "马里兰大学" are one institution; listing
 * them as three rows made the page look like three different destinations.
 * Only names we are confident about are mapped — anything else is left alone
 * rather than guessed at.
 */
const schoolAliases: Record<string, string> = {
  umd: "University of Maryland",
  "university of maryland college park": "University of Maryland",
  马里兰大学: "University of Maryland",
  cmu: "Carnegie Mellon University",
  "carnegie mellon": "Carnegie Mellon University",
  卡内基梅隆: "Carnegie Mellon University",
  nyu: "New York University",
  纽约大学: "New York University",
  uchicago: "University of Chicago",
  "university of chicago": "University of Chicago",
  芝加哥大学: "University of Chicago",
  columbia: "Columbia University",
  "columbia university": "Columbia University",
  哥伦比亚大学: "Columbia University",
  imperial: "Imperial College London",
  "imperial college": "Imperial College London",
  帝国理工: "Imperial College London",
  eth: "ETH Zurich",
  "eth zürich": "ETH Zurich",
  ethz: "ETH Zurich",
  nus: "National University of Singapore",
  新加坡国立大学: "National University of Singapore",
  swufe: "西南财经大学",
  西财: "西南财经大学",
  西南財経大学: "西南财经大学",
};

export function canonicalSchool(name?: string): string | undefined {
  const raw = name?.trim();
  if (!raw) return undefined;
  const key = raw.toLowerCase().replace(/\s+/g, " ");
  return schoolAliases[key] ?? raw;
}
