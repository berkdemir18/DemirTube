import { shadowTokens } from "./ui-tokens";
// DemirTube · YouTube yan panelinin Shadow DOM stilleri.
// Panel host'u sayfadan tamamen izole olduğu için bu stiller dashboard'ın
// global.css katmanlarından bağımsızdır ve yalnızca video-ui paketine girer.
export const panelCss = `${shadowTokens}
  :host {
    all: initial;
    color: var(--dt-text);
    font-family: var(--dt-font);
  }

  * {
    box-sizing: border-box;
    font-family: var(--dt-font);
  }

  button {
    font: inherit;
  }

  .dt-groq-action {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    width: 100%;
    border: 1px solid color-mix(in srgb,var(--dt-tint) 55%,transparent);
    border-radius: 9px;
    padding: 9px 12px;
    color: var(--dt-text);
    background: color-mix(in srgb,var(--dt-tint) 18%,transparent);
    cursor: pointer;
    font-weight: 700;
  }

  .dt-groq-action:disabled { opacity: .65; cursor: wait; }
  .dt-ai-message { color: var(--dt-green); }

  .dt-format-feedback {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(145px, .9fr);
    gap: 10px;
    align-items: center;
    padding: 11px 14px;
    border-top: 1px solid var(--dt-border);
    background: var(--dt-fill);
  }
  .dt-format-feedback span { display: grid; gap: 2px; }
  .dt-format-feedback strong { font-size: 13px; }
  .dt-format-feedback small { color: var(--dt-muted); font-size: 11px; }
  .dt-format-feedback select {
    min-width: 0; border: 1px solid var(--dt-border); border-radius: 8px; padding: 7px 8px;
    background: var(--dt-surface); color: var(--dt-text); font-size: 12px;
  }

  .dt-expectation-card { display: grid; gap: 8px; padding: 11px; border: 1px solid var(--dt-border); border-radius: 10px; background: var(--dt-fill); }
  .dt-expectation-card > div { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
  .dt-expectation-card span { display: grid; gap: 2px; }
  .dt-expectation-card small { color: var(--dt-muted); font-size: 11px; }
  .dt-expectation-card b { font-size: 12px; }
  .dt-expectation-card p { margin: 0; color: var(--dt-muted); font-size: 12px; }
  .dt-moment-list { display: grid; gap: 6px; }
  .dt-moment-list > strong { font-size: 12px; }
  .dt-moment-list button {
    display: grid; grid-template-columns: 40px minmax(0, 1fr); gap: 7px; text-align: left;
    border: 1px solid var(--dt-border); border-radius: 8px; padding: 7px; background: var(--dt-surface); color: var(--dt-text); cursor: pointer;
  }
  .dt-moment-list button b { color: var(--dt-tint-text); font-size: 11px; }
  .dt-moment-list button span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 11px; }
  .dt-attention-list { display:grid; gap:6px; margin-top:4px; }
  .dt-attention-list>strong { font-size: 12px; }
  .dt-attention-list>div { display:grid; grid-template-columns:1fr auto; gap:8px; padding:7px 8px; border-left:0; border-radius:7px; background:var(--dt-fill); }
  .dt-attention-list span,.dt-attention-list b,.dt-attention-list small { display:block; }
  .dt-attention-list span { display:flex; gap:7px; min-width:0; }
  .dt-attention-list b { color:var(--dt-tint-text); font-size: 11px; }
  .dt-attention-list small { overflow:hidden; color:var(--dt-text); text-overflow:ellipsis; white-space:nowrap; font-size: 11px; }
  .dt-attention-list em { color:var(--dt-muted); font-size: 11px; font-style:normal; white-space:nowrap; }
  .dt-attention-izlendi,.dt-attention-tekrar-izlendi { border-left-color:var(--dt-positive)!important; }
  .dt-attention-kısmen-izlendi { border-left-color:var(--dt-tint)!important; }

  .dt-panel {
    --dt-score-color: var(--dt-cyan);
    width: 100%;
    contain: layout paint;
    overflow: hidden;
    border: 1px solid transparent;
    border-radius: 6px;
    background:
      var(--dt-fill);
    box-shadow: none;
    color: var(--dt-text);
    font-size: 15px;
  }

  .dt-panel.dt-tone-high { --dt-score-color: var(--dt-green); }
  .dt-panel.dt-tone-mid { --dt-score-color: var(--dt-amber); }
  .dt-panel.dt-tone-low { --dt-score-color: var(--dt-coral); }

  .dt-header {
    min-height: 64px;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 11px 14px;
    border-bottom: 1px solid var(--dt-border);
    background: var(--dt-bg);
  }
  .dt-live-status { display:flex; align-items:center; gap:9px; margin:10px 14px 0; padding:9px 11px; border:1px solid var(--dt-border); border-radius:10px; background:var(--dt-bg); }
  .dt-live-status>i { flex:0 0 auto; width:8px; height:8px; border-radius:50%; background:var(--dt-surface); box-shadow:0 0 0 4px rgba(169,166,163,.1); }
  .dt-live-status>span,.dt-live-status strong,.dt-live-status small { display:block; }
  .dt-live-status strong { color:var(--dt-text); font-size: 12px; }
  .dt-live-status small { margin-top:1px; color:var(--dt-text); font-size: 11px; }
  .dt-live-counting>i { background:var(--dt-positive); box-shadow:0 0 0 4px var(--dt-positive); animation:dt-pulse 1.5s ease-in-out infinite; }
  .dt-live-buffering>i,.dt-live-seeking>i { background:var(--dt-tint); }
  @keyframes dt-pulse { 50% { transform:scale(.72); opacity:.65; } }

  .dt-brand {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
  }

  .dt-brand strong {
    display: block;
    color: var(--dt-text);
    font-size: 16px;
    font-family: Sora, var(--dt-font);
    letter-spacing: -0.025em;
  }

  .dt-brand-copy { display: grid; gap: 1px; min-width: 0; }
  .dt-brand-copy small { color: var(--dt-text); font-size: 11px; font-weight: 600; }

  .dt-brand .brand-name > span {
    background: var(--dt-fill);
    color: transparent;
  }

  .dt-logo {
    width: 36px;
    height: 36px;
    display: grid;
    place-items: center;
    flex: 0 0 auto;
    border-radius: 11px;
    overflow: hidden;
    background: none;
    box-shadow: none;
  }

  .dt-logo svg { width: 100%; height: 100%; }
  .dt-logo.dt-demir { width: 42px; height: 42px; border-radius: 50%; background: var(--dt-surface); border: 1px solid var(--dt-border); box-shadow: none; padding: 5px 4px 3px; }
  .dt-logo.dt-demir img { width: 100%; height: 100%; object-fit: contain; display: block; }

  .dt-engine,
  .dt-mini-score {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    margin-left: auto;
    color: var(--dt-muted);
    padding: 5px 8px;
    border: 1px solid var(--dt-border);
    border-radius: 999px;
    background: var(--dt-fill);
    font-size: 11px;
    font-weight: 700;
  }

  .dt-mini-score {
    color: var(--dt-green);
    font-size: 16px;
  }

  .dt-icon-button,
  .dt-mini-watch {
    min-width: 34px;
    height: 34px;
    display: grid;
    place-items: center;
    border: 1px solid transparent;
    border-radius: 9px;
    background: transparent;
    color: var(--dt-muted);
    cursor: pointer;
  }

  .dt-icon-button:hover {
    border-color: var(--dt-border);
    background: var(--dt-surface);
    color: var(--dt-text);
  }

  .dt-mini-watch {
    width: auto;
    padding: 0 14px;
    border-color: transparent;
    background: var(--dt-fill);
    color: var(--dt-text);
    font-weight: 600;
  }

  .dt-mini .dt-header {
    border-bottom: 0;
  }

  .dt-mode-picker {
    padding: 13px 14px 0;
  }

  .dt-mode-title {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 6px;
    margin-bottom: 9px;
  }

  .dt-mode-title-copy { display: grid; gap: 2px; }

  .dt-mode-title-copy > strong {
    color: var(--dt-text);
    font-size: 14px;
  }

  .dt-mode-title-copy > small {
    color: var(--dt-text);
    font-size: 11px;
    line-height: 1.35;
  }

  .dt-mode-title > .dt-info > div {
    right: 0;
    left: auto;
  }

  .dt-mode-options {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px;
  }

  .dt-mode-options button {
    position: relative;
    min-width: 0;
    min-height: 54px;
    display: grid;
    grid-template-columns: 30px minmax(0, 1fr);
    align-items: center;
    gap: 8px;
    padding: 7px 22px 7px 8px;
    border: 1px solid var(--dt-border);
    border-radius: 11px;
    background: var(--dt-surface);
    color: var(--dt-muted);
    cursor: pointer;
    text-align: left;
  }

  .dt-mode-icon {
    width: 30px;
    height: 30px;
    display: grid;
    place-items: center;
    border-radius: 9px;
    background: var(--dt-fill);
    color: var(--dt-text);
  }

  .dt-mode-option-copy {
    display: grid;
    gap: 2px;
    min-width: 0;
  }

  .dt-mode-option-copy strong {
    overflow: hidden;
    color: var(--dt-text);
    font-size: 11px;
    line-height: 1.2;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .dt-mode-option-copy small {
    color: var(--dt-text);
    font-size: 11px;
    line-height: 1.2;
  }

  .dt-mode-options button[aria-pressed="true"] {
    border-color: color-mix(in srgb,var(--dt-tint) 50%,transparent);
    background: var(--dt-tint-soft);
    color: var(--dt-tint-text);
    box-shadow: inset 0 0 0 1px color-mix(in srgb,var(--dt-tint-text) 16%,transparent), 0 5px 13px rgba(0, 0, 0, .18);
  }

  .dt-mode-options button[aria-pressed="true"]::after {
    content: "";
    position: absolute;
    top: 8px;
    right: 8px;
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--dt-tint-text);
    box-shadow: none;
  }

  .dt-mode-options button[aria-pressed="true"] .dt-mode-icon {
    background: color-mix(in srgb,var(--dt-tint) 13%,transparent);
    color: var(--dt-tint-text);
  }

  .dt-mode-options button[aria-pressed="true"] .dt-mode-option-copy strong { color: var(--dt-text); }
  .dt-mode-options button:hover { border-color: transparent; background: var(--dt-fill-strong); }

  .dt-summary {
    display: grid;
    grid-template-columns: 108px minmax(0, 1fr);
    gap: 14px;
    align-items: center;
    margin: 12px 14px 0;
    padding: 16px;
    border: 1px solid var(--dt-border);
    border-radius: 6px;
    background: linear-gradient(135deg, var(--dt-surface-strong), var(--dt-surface));
  }

  .dt-score-column {
    display: grid;
    align-content: center;
    min-width: 0;
  }

  .dt-score-label {
    display: flex;
    align-items: center;
    gap: 5px;
    width: max-content;
    max-width: 100%;
    color: var(--dt-muted);
  }

  .dt-score-label > small {
    color: var(--dt-muted);
    font-size: 11px;
  }

  .dt-info {
    position: relative;
    display: inline-flex;
    flex: 0 0 auto;
  }

  .dt-info > summary {
    width: 21px;
    height: 21px;
    display: grid;
    place-items: center;
    border: 1px solid transparent;
    border-radius: 50%;
    background: var(--dt-fill);
    color: var(--dt-tint-text);
    cursor: pointer;
    list-style: none;
  }

  .dt-info > summary::-webkit-details-marker { display: none; }
  .dt-info > summary:hover { border-color: transparent; background: var(--dt-fill-strong); }

  .dt-info > div {
    position: absolute;
    top: calc(100% + 7px);
    left: 0;
    z-index: 40;
    width: min(250px, calc(100vw - 52px));
    padding: 11px 12px;
    border: 1px solid transparent;
    border-radius: 10px;
    background: var(--dt-surface-strong);
    box-shadow: 0 14px 30px rgba(0,0,0,.4);
    color: var(--dt-text);
    font-size: 12px;
    line-height: 1.5;
  }

  .dt-info > div strong { display: block; margin-bottom: 4px; color: var(--dt-text); font-size: 13px; }
  .dt-info > div p { margin: 0; }

  .dt-score {
    display: flex;
    align-items: baseline;
    gap: 7px;
    margin: 6px 0 5px;
    color: var(--dt-green);
    font-size: clamp(54px, 16vw, 76px);
    line-height: 0.95;
    letter-spacing: -0.07em;
    font-variant-numeric: tabular-nums;
  }

  .dt-score > small {
    color: var(--dt-text);
    font-size: 18px;
    font-weight: 600;
    letter-spacing: -.02em;
  }

  .dt-score.dt-score-empty {
    color: var(--dt-muted);
    font-size: 22px;
    letter-spacing: -0.025em;
    line-height: 1.15;
  }

  .dt-tone-mid .dt-score { color: var(--dt-tint); }
  .dt-tone-low .dt-score { color: var(--dt-coral); }

  .dt-score-ring {
    width: 76px;
    height: 76px;
    display: grid;
    place-items: center;
    margin: 6px 0;
    border-radius: 50%;
    position: relative;
    box-shadow: inset 0 0 0 1px rgba(255,255,255,.07);
  }

  .dt-score-ring::before {
    content: "";
    position: absolute;
    inset: 7px;
    border-radius: inherit;
    background: var(--dt-bg);
    box-shadow: inset 0 0 0 1px rgba(255,255,255,.06);
  }

  .dt-score-ring > span {
    position: relative;
    z-index: 1;
    display: grid;
    place-items: center;
  }

  .dt-score-ring strong {
    color: var(--dt-text);
    font-size: 28px;
    line-height: 1;
    letter-spacing: -.055em;
    font-variant-numeric: tabular-nums;
  }

  .dt-score-ring small {
    margin-top: 3px;
    color: var(--dt-muted);
    font-size: 11px;
    font-weight: 600;
  }

  .dt-score-ring.dt-score-empty { background: var(--dt-surface-strong); }

  .dt-confidence {
    width: 100%;
    color: var(--dt-muted);
    font-size: 11px;
    font-weight: 700;
    line-height: 1.3;
  }

  .dt-score-retry {
    width: 100%; padding: 4px 7px; border: 1px solid transparent; border-radius: 7px;
    background: var(--dt-fill); color: var(--dt-tint-text); font: 600 11px/1.2 var(--dt-font);
    cursor: pointer;
  }

  .dt-score-retry:hover { border-color: transparent; background: var(--dt-fill-strong); }

  .dt-summary-copy h3 {
    margin: 0 0 7px;
    color: var(--dt-green);
    font-size: 18px;
    line-height: 1.2;
    letter-spacing: -0.02em;
  }

  .dt-summary-copy > small {
    display: block;
    margin-bottom: 7px;
    color: var(--dt-muted);
    font-size: 11px;
    font-weight: 600;
  }

  .dt-tone-mid .dt-summary-copy h3 { color: var(--dt-tint); }
  .dt-tone-low .dt-summary-copy h3 { color: var(--dt-negative); }

  .dt-summary-copy p {
    margin: 0;
    color: var(--dt-text);
    font-size: 13px;
    line-height: 1.48;
  }

  .dt-time-saving {
    min-height: 46px;
    display: flex;
    align-items: center;
    gap: 10px;
    margin: 10px 14px 14px;
    padding: 9px 12px;
    border: 1px solid var(--dt-border);
    border-radius: 6px;
    background: var(--dt-surface);
    color: var(--dt-text);
  }

  .dt-time-saving svg { color: var(--dt-tint-text); }
  .dt-time-saving span { flex: 1; font-size: 13px; }

  .dt-time-saving button {
    min-height: 32px;
    padding: 0 11px;
    border: 1px solid transparent;
    border-radius: 8px;
    background: var(--dt-fill);
    color: var(--dt-tint-text);
    cursor: pointer;
    font-size: 13px;
    font-weight: 600;
  }


  .dt-details {
    margin: 0 14px 14px;
    overflow: visible;
    border: 1px solid var(--dt-border);
    border-radius: 6px;
    background: var(--dt-surface);
  }

  .dt-tabs {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    border-bottom: 1px solid var(--dt-border);
  }

  .dt-tabs button {
    min-width: 0;
    min-height: 48px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    border: 0;
    border-bottom: 2px solid transparent;
    background: transparent;
    color: var(--dt-muted);
    cursor: pointer;
    font-size: 13px;
    font-weight: 700;
  }

  .dt-tabs button[aria-selected="true"] {
    border-bottom-color: var(--dt-tint-text);
    color: var(--dt-tint-text);
    background: color-mix(in srgb,var(--dt-tint) 6%,transparent);
  }

  .dt-detail-content {
    min-height: 190px;
    padding: 14px;
  }

  .dt-signal-list {
    display: grid;
  }

  .dt-signal-row {
    min-height: 62px;
    display: grid;
    grid-template-columns: minmax(0,1fr) 32px minmax(90px,.85fr);
    gap: 11px;
    align-items: center;
    border-bottom: 1px solid var(--dt-border);
  }

  .dt-signal-row:last-child { border-bottom: 0; }
  .dt-signal-row span { color: var(--dt-text); }
  .dt-signal-copy { display: grid; gap: 4px; min-width: 0; }
  .dt-signal-copy > small { overflow: hidden; color: var(--dt-muted); font-size: 11px; line-height: 1.35; text-overflow: ellipsis; white-space: nowrap; }
  .dt-signal-name { display: inline-flex; align-items: center; gap: 4px; min-width: 0; }
  .dt-signal-name .dt-info > summary { width: 18px; height: 18px; }
  .dt-signal-name .dt-info > div { left: -8px; width: min(230px, calc(100vw - 52px)); }
  .dt-signal-row strong { text-align: right; font-size: 16px; }
  .dt-signal-row i { height: 6px; overflow: hidden; border-radius: 9px; background: var(--dt-surface-strong); }
  .dt-signal-row b { display: block; height: 100%; border-radius: inherit; background: var(--dt-tint-text); }

  .dt-detail-note {
    display: flex;
    gap: 9px;
    align-items: flex-start;
    margin: 12px 0 0;
    padding: 11px;
    border-radius: 10px;
    background: var(--dt-surface);
    color: var(--dt-text);
    line-height: 1.45;
  }

  .dt-detail-note svg { flex: 0 0 auto; color: var(--dt-tint-text); margin-top: 2px; }

  .dt-contribution-list { display:grid; }
  .dt-contribution-base,
  .dt-contribution-row,
  .dt-contribution-total {
    min-height: 51px;
    display:grid;
    grid-template-columns:minmax(0,1fr) auto;
    gap:12px;
    align-items:center;
    border-bottom:1px solid var(--dt-border);
  }
  .dt-contribution-base { min-height:38px; color:var(--dt-muted); font-size: 12px; }
  .dt-contribution-row>span { display:grid; gap:3px; min-width:0; }
  .dt-contribution-row b { color:var(--dt-text); font-size: 13px; }
  .dt-contribution-row small { overflow:hidden; color:var(--dt-muted); font-size: 11px; text-overflow:ellipsis; white-space:nowrap; }
  .dt-contribution-row>strong { color:var(--dt-tint-text); font-size: 15px; }
  .dt-contribution-row>strong.negative { color:var(--dt-negative); }
  .dt-contribution-total { border-bottom:0; color:var(--dt-text); font-size: 13px; font-weight: 600; }
  .dt-contribution-total strong { color:var(--dt-score-color); font-size: 17px; }

  .dt-content-stack {
    display: grid;
    gap: 11px;
    color: var(--dt-text);
  }

  .dt-content-stack p { margin: 0; line-height: 1.55; }
  .dt-content-stack small { color: var(--dt-muted); line-height: 1.45; }

  .dt-chip-row {
    display: flex;
    flex-wrap: wrap;
    gap: 7px;
  }

  .dt-chip-row span {
    padding: 6px 9px;
    border: 1px solid var(--dt-border);
    border-radius: 8px;
    background: var(--dt-surface);
    color: var(--dt-muted);
    font-size: 13px;
  }

  .dt-content-metrics,
  /* Karar kartının altındaki tahmin/gerçek ikilisi. */
  .dt-summary-stats { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 11px; }
  .dt-summary-stats span { display: grid; gap: 3px; padding: 8px 10px; border: 1px solid var(--dt-border); border-radius: 6px; background: var(--dt-fill); }
  .dt-summary-stats small { color: var(--dt-muted); font: 500 11px/1.3 var(--dt-mono); }
  .dt-summary-stats b { color: var(--dt-text); font-size: 14px; font-weight: 600; font-variant-numeric: tabular-nums; }
  .dt-summary-stats em { color: var(--dt-muted); font-style: normal; font-size: 12px; font-weight: 500; }

  .dt-personal-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 9px;
  }

  .dt-content-metrics > div,
  .dt-personal-grid > div {
    min-height: 70px;
    display: grid;
    align-content: center;
    gap: 5px;
    padding: 11px;
    border: 1px solid var(--dt-border);
    border-radius: 10px;
    background: var(--dt-surface);
  }

  .dt-content-metrics small,
  .dt-personal-grid small { color: var(--dt-muted); font-size: 12px; }
  .dt-content-metrics strong,
  .dt-personal-grid strong { font-size: 18px; }

  .dt-ai-heading {
    display: flex;
    align-items: center;
    gap: 7px;
    color: var(--dt-tint);
  }

  .dt-actions {
    display: grid;
    grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr);
    gap: 8px;
    padding: 0 14px 9px;
  }

  .dt-primary-action,
  .dt-secondary-action {
    min-height: 44px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 9px;
    border-radius: 11px;
    cursor: pointer;
    font-size: 13px;
    font-weight: 600;
  }

  .dt-primary-action {
    border: 1px solid transparent;
    background: var(--dt-tint-soft);
    color: var(--dt-text);
    box-shadow: 0 8px 22px color-mix(in srgb,var(--dt-tint-text) 22%,transparent);
  }

  .dt-secondary-action {
    border: 1px solid var(--dt-border);
    background: transparent;
    color: var(--dt-text);
  }

  .dt-secondary-action.saved {
    border-color: var(--dt-positive);
    color: var(--dt-green);
  }

  .dt-feedback {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
    padding: 0 14px 12px;
  }

  .dt-feedback button {
    min-height: 38px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    border: 1px solid var(--dt-border);
    border-radius: 10px;
    background: var(--dt-surface);
    color: var(--dt-text);
    cursor: pointer;
    font-size: 12px;
    font-weight: 700;
  }

  .dt-feedback button.selected.positive {
    border-color: var(--dt-positive);
    color: var(--dt-green);
    background: color-mix(in srgb,var(--dt-positive) 8%,transparent);
  }

  .dt-feedback button.selected.negative {
    border-color: var(--dt-negative);
    color: var(--dt-negative);
    background: color-mix(in srgb,var(--dt-negative) 8%,transparent);
  }

  .dt-details-toggle {
    width: 100%;
    min-height: 44px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 14px;
    border: 0;
    border-top: 1px solid var(--dt-border);
    background: var(--dt-surface);
    color: var(--dt-tint-text);
    cursor: pointer;
    font-size: 13px;
    font-weight: 600;
  }

  .dt-primary-action:hover { filter: brightness(1.08); }
  .dt-secondary-action:hover,.dt-feedback button:hover { border-color: transparent; background: var(--dt-fill-strong); }

  button:focus-visible {
    outline: 2px solid var(--dt-tint-text);
    outline-offset: 2px;
  }

  @media (max-width: 340px) {
    .dt-summary { grid-template-columns: 86px 1fr; gap: 10px; padding: 12px; }
    .dt-score { font-size: 52px; }
    .dt-summary-copy h3 { font-size: 17px; }
    .dt-actions { grid-template-columns: 1fr; }
    .dt-tabs button { font-size: 0; }
    .dt-tabs button svg { width: 18px; height: 18px; }
    .dt-mode-options button { grid-template-columns: 27px minmax(0, 1fr); gap: 6px; padding-left: 6px; }
    .dt-mode-icon { width: 27px; height: 27px; }
    .dt-mode-option-copy strong { font-size: 11px; }
  }

  @media (prefers-reduced-motion: reduce) {
    * { scroll-behavior: auto !important; transition-duration: 0.01ms !important; }
  }

  /* === Apple dili (2026-12-11) ==========================================
     Panel YouTube'un sağ sütununda bir grup: düz yüzey, ince gölge, içindeki
     bloklar bir ton farklı dolgu. Vurgu yalnızca seçili seçenekte ve ana
     düğmede. Puan rengi: iyi yeşil, orta vurgu, düşük kırmızı; veri yoksa gri. */
  .dt-panel {
    border: 0;
    border-radius: 12px;
    background: var(--dt-surface);
    box-shadow: var(--dt-shadow);
    font-size: 14px;
    letter-spacing: -.005em;
  }
  .dt-brand .brand-name > span { background: none; color: var(--dt-tint); }
  .dt-brand-copy small { color: var(--dt-muted); font-weight: 400; }
  .dt-panel h2, .dt-panel h3, .dt-panel strong { letter-spacing: -.01em; }
  .dt-panel small { letter-spacing: 0; }
  .dt-mode-options button { border: 0; background: var(--dt-fill); box-shadow: none; }
  .dt-mode-options button:hover { background: var(--dt-fill-strong); }
  .dt-mode-options button[aria-pressed="true"] { background: var(--dt-tint-soft); box-shadow: inset 0 0 0 1.5px var(--dt-tint); }
  .dt-primary-action { border: 0; background: var(--dt-tint); color: var(--dt-on-tint, #fff); box-shadow: none; }
  .dt-primary-action:hover { filter: brightness(1.06); }
  .dt-secondary-action, .dt-feedback button { border: 0; background: var(--dt-fill); color: var(--dt-tint-text); box-shadow: none; }
  .dt-panel.dt-tone-unknown, .dt-panel:not(.dt-tone-high):not(.dt-tone-mid):not(.dt-tone-low) { --dt-score-color: var(--dt-muted); }
  .dt-summary-copy h3 { color: var(--dt-text); }
  .dt-tone-high .dt-summary-copy h3 { color: var(--dt-positive); }
  .dt-tone-mid .dt-summary-copy h3 { color: var(--dt-tint-text); }
  /* İç gruplar: kenarlık yok, bir ton dolgu. İç içe olan (özet içindeki
     istatistik) yüzeye döner ki iki dolgu üst üste binmesin. */
  .dt-live-status, .dt-summary, .dt-time-saving, .dt-details, .dt-expectation-card,
  .dt-engine, .dt-mini-score, .dt-format-feedback select, .dt-moment-list button {
    border: 0; border-radius: 10px; background: var(--dt-fill); box-shadow: none;
  }
  .dt-summary-stats span, .dt-content-metrics > div, .dt-personal-grid > div, .dt-chip-row span {
    border: 0; border-radius: 8px; background: var(--dt-surface); box-shadow: none;
  }
  .dt-logo.dt-demir { border: 0; background: var(--dt-fill); }
  .dt-format-feedback { border-top: 1px solid var(--dt-border); background: transparent; }

  /* === Apple dili v2 (2026-12-11, Berk: "burası da apple gibi değil") ====
     Kutu içinde kutu yok. Panel tek yüzey; bölümler yalnızca boşluk ve
     içten başlayan ince çizgiyle ayrılır (iOS gruplu liste). Niyet seçimi
     segment kontrolü. Renk: puan halkası durumu taşır, başlık mürekkep;
     turuncu yalnızca ana düğmede ve seçili segmentte değil, eylemde. */
  .dt-panel { border-radius: 14px; }
  .dt-header { min-height: 0; padding: 14px 16px 10px; border-bottom: 0; background: transparent; }
  .dt-logo, .dt-logo.dt-demir { width: 34px; height: 34px; border-radius: 50%; background: var(--dt-fill); box-shadow: none; }
  .dt-brand-copy strong { font-size: 15px; font-weight: 600; }
  .dt-engine { min-height: 24px; padding: 0 9px; border-radius: 999px; background: var(--dt-fill); color: var(--dt-muted); font-size: 11px; font-weight: 500; }
  .dt-icon-button { border: 0; background: transparent; color: var(--dt-muted); }

  /* Durum: kutu değil, başlığın altında tek satır. */
  .dt-live-status { margin: 0 16px; padding: 0 0 12px; border-radius: 0; background: transparent; gap: 8px; }
  .dt-live-status > i { width: 7px; height: 7px; background: var(--dt-muted); box-shadow: none; animation: none; }
  .dt-live-counting > i { background: var(--dt-positive); }
  .dt-live-status > span { display: flex; align-items: baseline; gap: 6px; min-width: 0; }
  .dt-live-status strong { flex: none; font-size: 12px; font-weight: 600; }
  .dt-live-status small { margin: 0; overflow: hidden; color: var(--dt-muted); font-size: 12px; text-overflow: ellipsis; white-space: nowrap; }

  /* Niyet: segment kontrolü. */
  .dt-mode-picker { margin: 0; padding: 14px 16px; border: 0; border-top: 1px solid var(--dt-border); background: transparent; }
  .dt-mode-title { margin-bottom: 10px; }
  .dt-mode-title-copy strong { font-size: 13px; font-weight: 600; }
  .dt-mode-title-copy small { display: none; }
  .dt-mode-options { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 2px; padding: 2px; border-radius: 9px; background: var(--dt-fill); }
  .dt-mode-options button, .dt-mode-options button:hover {
    display: flex; align-items: center; justify-content: center; min-height: 30px; padding: 0 4px;
    border: 0; border-radius: 7px; background: transparent; box-shadow: none; color: var(--dt-text);
  }
  .dt-mode-options button[aria-pressed="true"] { background: var(--dt-segment); box-shadow: 0 1px 3px rgba(0,0,0,.12), 0 0 0 .5px rgba(0,0,0,.04); }
  .dt-mode-options button[aria-pressed="true"]::after, .dt-mode-icon, .dt-mode-option-copy small { display: none; }
  .dt-mode-option-copy strong { font-size: 12px; font-weight: 500; white-space: nowrap; }
  .dt-mode-options button[aria-pressed="true"] .dt-mode-option-copy strong { font-weight: 600; }

  /* Karar: yüzeyin kendisi, kutu yok. */
  .dt-summary { margin: 0; padding: 16px; border-top: 1px solid var(--dt-border); border-radius: 0; background: transparent; gap: 16px; }
  .dt-score-label small { color: var(--dt-muted); font-size: 11px; font-weight: 500; }
  .dt-score-ring { width: 72px; height: 72px; box-shadow: none; }
  .dt-score-ring::before { inset: 6px; background: var(--dt-surface); box-shadow: none; }
  .dt-score-ring strong { font-size: 26px; font-weight: 600; letter-spacing: -.04em; }
  .dt-score-ring small { font-size: 11px; font-weight: 500; }
  .dt-confidence { color: var(--dt-muted); font-weight: 500; }
  .dt-summary-copy > small { color: var(--dt-muted); font-size: 11px; font-weight: 500; }
  .dt-summary-copy h3, .dt-tone-high .dt-summary-copy h3, .dt-tone-mid .dt-summary-copy h3, .dt-tone-low .dt-summary-copy h3 { margin: 2px 0 6px; color: var(--dt-text); font-size: 20px; font-weight: 700; letter-spacing: -.02em; }
  .dt-summary-copy p { color: var(--dt-muted); font-size: 13px; line-height: 1.45; }
  .dt-summary-stats { gap: 0; margin-top: 12px; }
  .dt-summary-stats span { padding: 0; border-radius: 0; background: transparent; }
  .dt-summary-stats span + span { padding-left: 14px; border-left: 1px solid var(--dt-border); }
  .dt-summary-stats small { color: var(--dt-muted); font: 500 11px/1.3 var(--dt-font); }
  .dt-summary-stats b { font-size: 16px; }

  /* Hız önerisi: liste satırı. */
  .dt-time-saving { margin: 0 16px; padding: 12px 0; border-top: 1px solid var(--dt-border); border-radius: 0; background: transparent; color: var(--dt-text); font-size: 13px; }
  .dt-time-saving svg { color: var(--dt-muted); width: 17px; height: 17px; }
  .dt-time-saving button { min-height: 28px; padding: 0 12px; border: 0; border-radius: 999px; background: var(--dt-fill); color: var(--dt-tint-text); font-size: 12px; font-weight: 600; }

  /* Eylemler: bir ana düğme, yanında sade ikincil. */
  .dt-actions { padding: 4px 16px 10px; gap: 8px; }
  .dt-primary-action, .dt-secondary-action { min-height: 40px; border-radius: 10px; font-size: 14px; }
  .dt-secondary-action { background: var(--dt-fill); color: var(--dt-text); }
  .dt-secondary-action.saved { background: var(--dt-fill); color: var(--dt-positive); }
  .dt-feedback { padding: 0 16px 12px; gap: 8px; }
  .dt-feedback button { min-height: 30px; border-radius: 999px; background: transparent; color: var(--dt-muted); font-size: 12px; font-weight: 500; }
  .dt-feedback button:hover { background: var(--dt-fill); color: var(--dt-text); }
  .dt-feedback button.selected.positive { background: var(--dt-fill); color: var(--dt-positive); }
  .dt-feedback button.selected.negative { background: var(--dt-fill); color: var(--dt-negative); }

  .dt-format-feedback { margin: 0 16px; padding: 12px 0; border-top: 1px solid var(--dt-border); }
  .dt-format-feedback strong { font-size: 13px; font-weight: 500; }
  .dt-format-feedback small { color: var(--dt-muted); }
  .dt-format-feedback select { border-radius: 8px; }
  .dt-details-toggle { min-height: 44px; padding: 0 16px; border-top: 1px solid var(--dt-border); background: transparent; color: var(--dt-text); font-weight: 500; }
  .dt-details-toggle svg { color: var(--dt-muted); }
  .dt-details { margin: 0 16px 12px; }
  .dt-mode-picker { margin: 0 16px; padding: 14px 0; }
  .dt-summary { margin: 0 16px; padding: 16px 0; }
  .dt-info > summary, .dt-info > button { color: var(--dt-muted); }
  .dt-summary-copy p.dt-summary-note { margin: 8px 0 0; color: var(--dt-text); font-size: 13px; line-height: 1.4; }
  .dt-summary-copy p.dt-summary-note + p.dt-summary-note { margin-top: 2px; }

  /* === v3 (Berk: "şu gri ... hiç beğenmedim") ==========================
     Panel YouTube'un üstüne konmuş gri bir blok değil, sayfanın parçası:
     zemin sayfanın zemini, sınırı tek ince çizgi. Seçili segment ve ikincil
     düğme gri değil, turuncunun açık tonu. */
  .dt-panel { background: var(--dt-page); box-shadow: none; border: 1px solid var(--dt-border); }
  .dt-score-ring::before { background: var(--dt-page); }
  .dt-mode-options button[aria-pressed="true"] { background: var(--dt-tint-soft); box-shadow: none; }
  .dt-mode-options button[aria-pressed="true"] .dt-mode-option-copy strong { color: var(--dt-tint-text); }
  .dt-secondary-action { background: var(--dt-tint-soft); color: var(--dt-tint-text); }
  .dt-secondary-action:hover { background: color-mix(in srgb, var(--dt-tint) 22%, transparent); }
  .dt-engine { background: transparent; padding: 0; }
`;
