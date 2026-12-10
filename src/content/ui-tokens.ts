// DemirTube · YouTube içindeki arayüzlerin ortak token'ları
//
// Dashboard'daki görünüm sistemiyle (styles/12-system.css) aynı dil: Apple
// gruplu yüzeyleri, tek turuncu vurgu, sistem fontu. Fark şu: YouTube'un
// içinde durdukları için YouTube'un kendi temasını izliyorlar. YouTube koyu
// temada <html dark> özniteliği koyuyor; yoksa açık temadadır.
//
// İki biçimi var: Shadow DOM içindeki stiller için :host, sayfaya doğrudan
// enjekte edilenler için html. Değişken adları --dt- önekli, YouTube'un kendi
// değişkenleriyle çakışmaz.

const light = `
  --dt-bg:#ffffff;
  --dt-page:#ffffff;
  --dt-surface:#ffffff;
  --dt-surface-strong:#f2f2f7;
  --dt-fill:rgba(60,40,30,.06);
  --dt-fill-strong:rgba(60,40,30,.11);
  --dt-border:rgba(60,40,30,.12);
  --dt-text:#1d1d1f;
  --dt-muted:rgba(60,60,67,.66);
  --dt-tint:#f05a1a;
  --dt-tint-text:#c2410c;
  --dt-tint-soft:rgba(240,90,26,.11);
  --dt-on-tint:#ffffff;
  --dt-segment:#ffffff;
  --dt-positive:#248a3d;
  --dt-negative:#d70015;
  --dt-shadow:0 10px 30px rgba(0,0,0,.14),0 0 0 .5px rgba(0,0,0,.08);
  --dt-coral:var(--dt-negative);
  --dt-cyan:var(--dt-tint-text);
  --dt-violet:var(--dt-tint);
  --dt-green:var(--dt-positive);
  --dt-amber:var(--dt-tint-text);
  --dt-font:-apple-system,BlinkMacSystemFont,"SF Pro Text",Inter,"Segoe UI Variable Text","Segoe UI",Roboto,system-ui,sans-serif;
  --dt-mono:var(--dt-font);
  color-scheme:light;
`;

const dark = `
  --dt-bg:#1c1c1e;
  --dt-page:#0f0f0f;
  --dt-surface:#1c1c1e;
  --dt-surface-strong:#2c2c2e;
  --dt-fill:rgba(255,244,236,.08);
  --dt-fill-strong:rgba(255,244,236,.14);
  --dt-border:rgba(255,244,236,.12);
  --dt-text:#f5f5f7;
  --dt-muted:rgba(235,235,245,.62);
  --dt-tint:#ff6a2b;
  --dt-tint-text:#ff8f5c;
  --dt-tint-soft:rgba(255,106,43,.16);
  --dt-segment:#636366;
  --dt-positive:#30d158;
  --dt-negative:#ff453a;
  --dt-shadow:0 12px 36px rgba(0,0,0,.5),0 0 0 .5px rgba(255,255,255,.1);
  color-scheme:dark;
`;

/** Shadow DOM içindeki stillerin başına eklenir. */
export const shadowTokens = `:host{${light}}:host-context(html[dark]){${dark}}`;

/** Sayfaya doğrudan enjekte edilen stillerin başına eklenir. */
export const pageTokens = `html{${light}}html[dark]{${dark}}`;
