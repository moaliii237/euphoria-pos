// Centered masthead for printed documents (فاکتور / حواله): the glazed hexagon-tile crest, the
// EUPHORIA wordmark, the Persian tagline and a gold rule. Shared by the receipt and delivery note
// so every printout carries the same brand. DocWatermark is the faint letter-E behind the table.

export function DocHead() {
  return (
    <div className="dochead">
      <svg className="crest" width="58" height="58" viewBox="0 0 64 64" fill="none" aria-label="Euphoria">
        <polygon points="32,6 53.5,18.5 53.5,45.5 32,58 10.5,45.5 10.5,18.5" fill="#10172e" stroke="#c9a24b" strokeWidth="2.6" strokeLinejoin="round" />
        <line x1="10.5" y1="18.5" x2="32" y2="6" stroke="#e3c878" strokeWidth="2.8" strokeLinecap="round" />
        <g fill="#f0dca0">
          <rect x="24" y="20" width="4.6" height="24" rx="1" />
          <rect x="24" y="20" width="16" height="4.6" rx="1" />
          <rect x="24" y="29.7" width="12" height="4.6" rx="1" />
          <rect x="24" y="39.4" width="16" height="4.6" rx="1" />
        </g>
      </svg>
      <div className="brandname">EUPHORIA</div>
      <div className="brandtag">کاشی و سرامیک</div>
      <div className="goldrule" />
    </div>
  );
}

export function DocWatermark() {
  return <div className="doc-wm" aria-hidden="true">E</div>;
}
