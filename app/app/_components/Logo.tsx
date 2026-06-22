// Euphoria logo. The mark is a single small-format HEXAGON tile, the shape the factory
// actually makes, with one gold edge that reads as light catching the glaze ("euphoria"),
// and a clean geometric "E" inside. It is drawn as outline plus one gold stroke so it works as
// a blind-deboss on a real tile and stays crisp from a 16px favicon to a storefront sign.
//
// `tone` lets the same mark sit on either background:
//   "ink"   = navy lines (for light surfaces: login card, printed invoices)  [default]
//   "paper" = white lines (for the dark navy sidebar / reverse / hero)
// The single gold "light edge" is constant in both, because gold IS the brand's point of light.

type Tone = "ink" | "paper";

export function LogoMark({ size = 44, tone = "ink" }: { size?: number; tone?: Tone }) {
  const line = tone === "paper" ? "#ffffff" : "#10172e";
  const gold = "#c9a24b";
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-label="Euphoria">
      {/* hexagon tile, drawn as five edges so the sixth (upper-left) can be the gold glint */}
      <polyline
        points="32,6 54.5,19 54.5,45 32,58 9.5,45 9.5,19"
        fill="none"
        stroke={line}
        strokeWidth="3.2"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {/* the glint: one tile edge catching light */}
      <line x1="9.5" y1="19" x2="32" y2="6" stroke={gold} strokeWidth="3.2" strokeLinecap="round" />

      {/* clean geometric E */}
      <g fill={line}>
        <rect x="24" y="20" width="4.6" height="24" rx="1" />
        <rect x="24" y="20" width="16" height="4.6" rx="1" />
        <rect x="24" y="29.7" width="12" height="4.6" rx="1" />
        <rect x="24" y="39.4" width="16" height="4.6" rx="1" />
      </g>
    </svg>
  );
}

// Firouzeh hero variant: a glazed Persian-turquoise tile with a gold rim. For packaging,
// showroom hero pieces and splash art, used sparingly so it stays special.
export function LogoMarkHero({ size = 56 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-label="Euphoria">
      <polygon points="32,6 54.5,19 54.5,45 32,58 9.5,45 9.5,19" fill="#1f8f86" stroke="#c9a24b" strokeWidth="3" strokeLinejoin="round" />
      <line x1="14" y1="20" x2="22" y2="15" stroke="#7fd8cd" strokeWidth="2.6" strokeLinecap="round" />
      <g fill="#ffffff">
        <rect x="24" y="20" width="4.6" height="24" rx="1" />
        <rect x="24" y="20" width="16" height="4.6" rx="1" />
        <rect x="24" y="29.7" width="12" height="4.6" rx="1" />
        <rect x="24" y="39.4" width="16" height="4.6" rx="1" />
      </g>
    </svg>
  );
}

// Full lock-up: mark + wordmark, for hero/header use. The wordmark is a calm modern
// grotesque (Vazirmatn) with generous tracking, the restrained, premium register the
// best tile houses use.
export function LogoFull({ tone = "ink" }: { tone?: Tone }) {
  const name = tone === "paper" ? "#f3ead2" : "#15203b";
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
      <LogoMark size={56} tone={tone} />
      <div style={{ lineHeight: 1.1 }}>
        <div style={{ fontFamily: "Vazirmatn, Tahoma, sans-serif", fontSize: 26, fontWeight: 700, letterSpacing: 5, color: name }}>EUPHORIA</div>
        <div style={{ fontSize: 12, letterSpacing: 1, color: "#c9a24b", marginTop: 3 }}>کاشی و سرامیک</div>
      </div>
    </div>
  );
}
