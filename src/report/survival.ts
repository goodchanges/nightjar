export const oddsExplanation = 'Survival odds use (1-p)^n with p at the lower Wilson 95% bound of the old failure rate. '
  + 'This assumes independent runs; it is not the probability that the fix is correct.';

const concise = new Intl.NumberFormat('en-US', { maximumSignificantDigits: 2 });

/** Work in log space so even a long clean run has a meaningful order of magnitude. */
export function shortOdds(lower95: number | undefined, runs: number) {
  if (!runs || lower95 === undefined) return 'unknown';
  const exponent = -runs * Math.log1p(-lower95) / Math.LN10;
  let chance: string;
  if (lower95 === 1) chance = 'zero';
  else if (exponent >= 3) chance = `1 in 10^${Math.round(exponent)}`;
  else if (exponent >= Math.log10(2)) chance = `1 in ${Math.round(10 ** exponent)}`;
  else chance = `${concise.format(100 * 10 ** -exponent)}%`;
  return `about ${chance}`;
}

export function survival(lower95: number | undefined, runs: number) {
  if (!runs || lower95 === undefined) return 'unknown';
  const count = runs === 1 ? 'the one run' : `all ${runs} runs`;
  return `If the test were still broken at its lowest plausible old failure rate (${concise.format(100 * lower95)}%), `
    + `the chance of passing ${count} would be ${shortOdds(lower95, runs)}.`;
}
