export function BrandMark() {
  return (
    <span className="sb-brand-mark" aria-hidden="true">
      <svg viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="1.2">
        <circle cx="14" cy="14" r="9.5" opacity=".58" />
        <ellipse cx="14" cy="14" rx="4.5" ry="10.5" transform="rotate(38 14 14)" />
        <path d="M4 14h20M14 11v6m-3-3h6" opacity=".78" />
        <circle cx="22" cy="9.5" r="1.8" fill="currentColor" stroke="none" />
      </svg>
    </span>
  );
}

export function OrbitArt() {
  return (
    <svg className="sb-orbit" viewBox="0 0 560 380" aria-hidden="true" fill="none" stroke="currentColor">
      <g opacity=".25" strokeWidth=".8">
        <path d="M28 190h505M280 26v330M115 59l330 262M115 321L445 59" strokeDasharray="2 6" />
        <ellipse cx="280" cy="190" rx="213" ry="148" />
        <ellipse cx="280" cy="190" rx="177" ry="122" />
        <ellipse cx="280" cy="190" rx="127" ry="150" transform="rotate(-31 280 190)" />
      </g>
      <g strokeWidth="1.1">
        <ellipse cx="280" cy="190" rx="200" ry="65" transform="rotate(-31 280 190)" />
        <ellipse cx="280" cy="190" rx="194" ry="71" transform="rotate(28 280 190)" opacity=".63" />
        <circle cx="280" cy="190" r="70" opacity=".55" />
        <path d="M280 174v32m-16-16h32m-10-6-12 12m0-12 12 12" />
      </g>
      <g fill="currentColor" stroke="none">
        <circle cx="430" cy="88" r="5.5" /><circle cx="147" cy="126" r="4" />
        <circle cx="95" cy="248" r="2" /><circle cx="415" cy="280" r="3" />
        <circle cx="280" cy="190" r="3" />
      </g>
    </svg>
  );
}
