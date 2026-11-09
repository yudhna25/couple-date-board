export function Bow() {
  const outline = 'M50 35 10 9 5 46 46 39 25 62 51 42 77 62 56 39 95 46 90 9 53 35Z';
  const folds = 'M13 18 40 35 12 39M87 18 60 35 88 39M46 30h10v12H46z';
  return <svg viewBox="0 0 100 70" aria-hidden="true">
    <path d={outline} fill="none" stroke="var(--water)" strokeWidth="7" opacity=".3" strokeLinejoin="bevel" vectorEffect="non-scaling-stroke" />
    <path d={folds} fill="none" stroke="var(--hot)" strokeWidth="6" opacity=".3" strokeLinejoin="bevel" vectorEffect="non-scaling-stroke" />
    <path d={outline} fill="none" stroke="var(--water)" strokeWidth="3" strokeLinejoin="bevel" vectorEffect="non-scaling-stroke" />
    <path d={folds} fill="none" stroke="var(--hot)" strokeWidth="2" strokeLinejoin="bevel" vectorEffect="non-scaling-stroke" />
  </svg>;
}
