/**
 * تولید فایل HTML تک‌صفحه‌ای مستقل انسه (برای GitHub Pages)
 * - هیچ موضوع یا جمله ثابتی داخل کد وجود ندارد
 * - مخزن پیش‌فرض: Cordonn/Ansah (شاخه main، پوشه موضوعات) با بارگذاری خودکار
 * - خطوط طلایی معماری عربی روی پس‌زمینه آبی و نقاشی خانه‌ها و نخل‌های زرشکی-طلایی در پایین
 * - رنگ متن آبی لاجوردی (#16388f)
 * - بدون برش حرکات و گوشه‌های کلمات عربی هنگام کلیک
 * - چیدمان عادلانه و احرازشده بدون برخورد با ترتیب آبی ← سبز ← قرمز
 */
import ansahThumbDataUri from '../assets/images/ansah-icon-thumb.jpg?inline';

export function buildStandaloneHtml(): string {
  return `<!doctype html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>انسه — آموزش زبان عربی</title>
  <meta name="application-name" content="انسه" />
  <meta name="apple-mobile-web-app-title" content="انسه" />
  <meta name="theme-color" content="#5b0f1b" />
  <link rel="icon" type="image/jpeg" href="${ansahThumbDataUri}" />
  <link rel="apple-touch-icon" href="${ansahThumbDataUri}" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Noto+Naskh+Arabic:wght@400;500;600;700&family=Vazirmatn:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <style>
    :root {
      --lapis-bg: #10245c;
      --lapis-bg-mid: #17347f;
      --lapis-bg-soft: #1e439c;
      --lapis-ink: #16388f;
      --lapis-ink-hover: #1e48b3;
      --ink-muted: #4560a3;
      --ink-soft: #647bb3;
      --surface: #ffffff;
      --surface-subtle: #f8faff;
      --border: #dbe4f5;
      --green: #15803d;
      --green-dark: #166534;
      --blue: #1d4ed8;
      --blue-dark: #1e40af;
      --red: #b91c1c;
      --red-dark: #991b1b;
      --amber: #b45309;
      --font-arabic-default: "Noto Naskh Arabic", "Traditional Arabic", "Times New Roman", serif;
      --font-arabic-active: var(--font-arabic-default);
    }

    * { box-sizing: border-box; margin: 0; padding: 0; }

    body {
      font-family: "Vazirmatn", "Tahoma", sans-serif;
      direction: rtl;
      min-height: 100vh;
      color: var(--lapis-ink);
      background-color: var(--lapis-bg);
      -webkit-font-smoothing: antialiased;
    }

    .font-arabic { font-family: var(--font-arabic-active); }

    /* صفحه اصلی */
    .menu-view {
      position: relative;
      display: flex;
      flex-direction: column;
      min-height: 100vh;
      overflow-x: hidden;
      background: linear-gradient(160deg, var(--lapis-bg) 0%, var(--lapis-bg-mid) 55%, var(--lapis-bg-soft) 100%);
    }

    .gold-backdrop {
      position: absolute; inset: 0; overflow: hidden; pointer-events: none; z-index: 0;
    }
    .gold-backdrop svg.arch-top { display: block; width: 100%; height: 240px; }
    .gold-backdrop svg.pillar-side { position: absolute; top: 208px; height: 460px; width: 92px; opacity: 0.25; }
    .gold-backdrop svg.pillar-right { right: 0; }
    .gold-backdrop svg.pillar-left { left: 0; }
    @media (max-width: 760px) { .gold-backdrop svg.pillar-side { display: none; } }

    .bottom-mural {
      position: relative; z-index: 10; margin-top: auto; width: 100%; overflow: hidden; line-height: 0; pointer-events: none; padding-top: 24px;
    }
    .bottom-mural svg { display: block; width: 100%; height: clamp(145px, 18vw, 215px); }

    .menu-container { position: relative; z-index: 10; flex: 1; width: 100%; max-width: 1140px; margin: 0 auto; padding: 20px 16px 12px; }
    .menu-header { text-align: center; color: #ffffff; margin-bottom: 18px; }
    .top-actions { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 8px; margin-bottom: 14px; }

    .btn-top-action {
      display: inline-flex; align-items: center; gap: 5px; height: 36px; padding: 0 12px; border-radius: 8px;
      border: 1px solid rgba(216, 180, 76, 0.45); background: rgba(255, 255, 255, 0.12);
      color: #ffffff; font-family: inherit; font-size: 0.8rem; font-weight: 600; cursor: pointer; white-space: nowrap;
    }
    .btn-top-action:hover { background: rgba(255, 255, 255, 0.2); border-color: rgba(216, 180, 76, 0.75); }
    .chevron-rot { transition: transform 180ms ease; display: inline-flex; color: #f0d88b; }
    .btn-top-action.open .chevron-rot { transform: rotate(180deg); }
    .gh-badge-count { color: #f0d88b; font-size: 0.74rem; font-weight: 500; font-variant-numeric: tabular-nums; }

    .font-popover-wrap { position: relative; display: inline-flex; }
    .font-popover {
      position: fixed; left: 12px; right: 12px; top: 56px; margin: 0 auto; max-width: 272px; z-index: 80;
      background: #ffffff; color: var(--lapis-ink); border: 1px solid #cddaf2; border-radius: 12px;
      padding: 12px; text-align: right; box-shadow: 0 16px 32px rgba(8, 21, 61, 0.25);
    }
    .font-pop-head { display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid #e6edf9; padding-bottom: 6px; margin-bottom: 8px; font-size: 0.78rem; font-weight: 700; }
    .font-pop-close { border: 0; background: transparent; color: var(--ink-soft); cursor: pointer; font-size: 0.85rem; padding: 2px 5px; border-radius: 5px; }
    .font-pop-close:hover { background: #f2f6fd; color: var(--lapis-ink); }
    .font-pop-active { font-size: 0.72rem; color: var(--ink-muted); margin-bottom: 8px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .font-pop-actions { display: flex; flex-direction: column; gap: 6px; }
    .font-pop-btn {
      height: 32px; width: 100%; border-radius: 8px; font-family: inherit; font-size: 0.76rem; font-weight: 600; cursor: pointer;
    }
    .font-pop-upload { border: 0; background: var(--lapis-ink); color: #ffffff; }
    .font-pop-upload:hover { background: var(--lapis-ink-hover); }
    .font-pop-reset { border: 1px solid #cddaf2; background: var(--surface-subtle); color: var(--lapis-ink); }
    .font-pop-reset:hover:not(:disabled) { background: #eef3fc; }
    .font-pop-reset:disabled { opacity: 0.45; cursor: not-allowed; }
    .font-pop-err { margin-top: 8px; border-radius: 6px; background: #fef2f2; border: 1px solid #fecaca; color: var(--red-dark); padding: 6px 8px; font-size: 0.7rem; line-height: 1.4; }

    .brand-icon-wrap { display: flex; justify-content: center; margin-bottom: 6px; }
    .brand-icon {
      width: 58px; height: 58px; border-radius: 14px; border: 1px solid rgba(216, 180, 76, 0.65);
      box-shadow: 0 8px 18px rgba(8, 21, 61, 0.4); overflow: hidden; display: block;
    }

    .menu-title { font-size: clamp(1.8rem, 3.5vw, 2.3rem); font-weight: 700; margin-bottom: 2px; line-height: 1.2; }
    .menu-meta { color: rgba(255, 255, 255, 0.75); font-size: 0.78rem; font-variant-numeric: tabular-nums; display: flex; justify-content: center; align-items: center; gap: 6px; }
    .menu-repo-tag { color: #f0d88b; font-size: 0.74rem; direction: ltr; }

    .panel-card {
      background: #ffffff; color: var(--lapis-ink); border-radius: 16px; padding: 20px 22px; margin-bottom: 28px;
      box-shadow: 0 18px 34px rgba(8, 21, 61, 0.28);
    }

    .panel-head {
      display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px;
      border-bottom: 1px solid var(--border); padding-bottom: 12px; margin-bottom: 14px;
    }

    .gh-form { display: grid; grid-template-columns: 5fr 2fr 3fr 2fr; gap: 10px; align-items: end; }
    @media (max-width: 720px) { .gh-form { grid-template-columns: 1fr 1fr; } .gh-field-repo { grid-column: 1 / -1; } }
    @media (max-width: 440px) { .gh-form { grid-template-columns: 1fr; } }

    .gh-field { display: flex; flex-direction: column; gap: 4px; text-align: right; }
    .gh-field label { font-size: 0.76rem; font-weight: 600; color: var(--ink-muted); }
    .gh-field input {
      height: 40px; border-radius: 9px; border: 1px solid #cddaf2; background: var(--surface-subtle);
      padding: 0 12px; font-family: inherit; font-size: 0.88rem; color: var(--lapis-ink); outline: none;
    }
    .gh-field input:focus { border-color: var(--lapis-ink); background: #ffffff; box-shadow: 0 0 0 3px rgba(22, 56, 143, 0.14); }

    .btn-primary {
      height: 40px; padding: 0 16px; border: 0; border-radius: 9px; background: var(--lapis-ink);
      color: #ffffff; font-family: inherit; font-size: 0.86rem; font-weight: 600; cursor: pointer; white-space: nowrap;
    }
    .btn-primary:hover:not(:disabled) { background: var(--lapis-ink-hover); }
    .btn-primary:disabled { opacity: 0.55; cursor: not-allowed; }

    .btn-outline {
      height: 36px; padding: 0 14px; border: 1px solid rgba(22, 56, 143, 0.35); border-radius: 8px;
      background: #ffffff; color: var(--lapis-ink); font-family: inherit; font-size: 0.84rem; font-weight: 600; cursor: pointer;
    }
    .btn-outline:hover { background: #edf2fc; }

    .gh-msg { margin-top: 12px; border-radius: 9px; padding: 9px 12px; font-size: 0.84rem; }
    .gh-err { background: #fef2f2; border: 1px solid #fecaca; color: var(--red-dark); }
    .gh-ok { background: #f0fdf4; border: 1px solid #bbf7d0; color: var(--green-dark); }
    .gh-warn { background: #fffbeb; border: 1px solid #e5d292; color: #854d0e; }

    .gh-list-meta { display: flex; justify-content: space-between; font-size: 0.78rem; color: var(--ink-soft); margin: 16px 0 8px; }
    .gh-list { list-style: none; border: 1px solid var(--border); border-radius: 12px; background: var(--surface-subtle); overflow: hidden; }
    .gh-item {
      display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px;
      padding: 12px 14px; border-bottom: 1px solid #e6edf9;
    }
    .gh-item:last-child { border-bottom: 0; }
    .gh-name-ar { font-size: 1.2rem; font-weight: 700; color: var(--lapis-ink); }
    .gh-name-file { font-size: 0.76rem; color: var(--ink-soft); margin-right: 8px; direction: ltr; display: inline-block; }

    .bm-head-left { display: flex; flex-wrap: wrap; align-items: center; gap: 14px; }
    .bm-tabs { display: inline-flex; align-items: center; gap: 4px; background: #eef3fc; border-radius: 9px; padding: 4px; }
    .bm-tab {
      border: 0; background: transparent; color: var(--ink-muted); font-family: inherit;
      font-size: 0.78rem; font-weight: 500; padding: 5px 12px; border-radius: 6px; cursor: pointer; white-space: nowrap;
    }
    .bm-tab.active { background: #ffffff; color: var(--lapis-ink); box-shadow: 0 1px 2px rgba(22, 56, 143, 0.14); }

    .bm-groups { display: flex; flex-direction: column; gap: 22px; }
    .bm-group-head { display: flex; align-items: center; gap: 8px; margin-bottom: 10px; font-size: 0.9rem; }
    .bm-group-ar { font-size: 1.15rem; font-weight: 700; color: var(--lapis-ink); }
    .bm-group-fa { color: var(--ink-muted); font-weight: 500; }
    .bm-group-count { font-size: 0.76rem; color: var(--ink-soft); font-variant-numeric: tabular-nums; }

    .bookmarks-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
    @media (max-width: 680px) { .bookmarks-grid { grid-template-columns: 1fr; } }

    .bm-item {
      display: flex; align-items: flex-start; justify-content: space-between; gap: 10px;
      border: 1px solid var(--border); background: var(--surface-subtle); border-radius: 12px; padding: 14px;
    }
    .bm-open { flex: 1; min-width: 0; border: 0; background: transparent; text-align: right; cursor: pointer; font-family: inherit; color: inherit; }
    .bm-meta { font-size: 0.76rem; color: var(--ink-soft); margin-bottom: 4px; font-variant-numeric: tabular-nums; }
    .bm-meta strong { color: var(--lapis-ink); }
    .bm-ar { font-size: 1.35rem; font-weight: 700; color: var(--lapis-ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .bm-fa { font-size: 0.8rem; color: var(--red-dark); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-top: 2px; }
    .bm-del { border: 0; background: transparent; color: var(--ink-soft); cursor: pointer; padding: 6px; border-radius: 8px; }
    .bm-del:hover { background: #fee2e2; color: var(--red); }

    .empty-topics-card {
      max-width: 560px; margin: 0 auto; background: rgba(255, 255, 255, 0.96); color: var(--lapis-ink);
      border: 1px solid rgba(216, 180, 76, 0.42); border-radius: 16px; padding: 36px 24px; text-align: center; box-shadow: 0 18px 34px rgba(8, 21, 61, 0.25);
    }

    .topics-grid { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 10px; }
    @media (max-width: 1024px) { .topics-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
    @media (max-width: 720px) { .topics-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
    @media (max-width: 480px) { .topics-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }

    .topic-card {
      background: var(--surface); border-radius: 9px; padding: 10px 12px; display: flex; align-items: center; justify-content: space-between; gap: 4px;
      color: var(--lapis-ink); box-shadow: 0 3px 10px rgba(8, 21, 61, 0.16); transition: transform 140ms ease, box-shadow 140ms ease;
    }
    .topic-card:hover { transform: translateY(-1px); box-shadow: 0 8px 18px rgba(8, 21, 61, 0.24); }
    .topic-del { border: 0; background: transparent; color: #8699c6; cursor: pointer; padding: 2px 5px; border-radius: 5px; font-size: 0.78rem; flex-shrink: 0; }
    .topic-del:hover { background: #fee2e2; color: var(--red); }

    .topic-open {
      flex: 1; min-width: 0; border: 0; background: transparent; text-align: right; cursor: pointer; font-family: inherit; color: inherit;
      font-size: 1.05rem; font-weight: 700; line-height: 1.35; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }

    /* صفحه مطالعه بدون اسکرول */
    .study-view {
      height: 100vh; height: 100dvh; overflow: hidden;
      background: #ffffff; color: var(--lapis-ink); display: flex; flex-direction: column;
    }
    .study-topbar { flex-shrink: 0; border-bottom: 1px solid var(--border); background: #ffffff; padding: 8px 12px; }
    .study-topbar-inner { max-width: 1280px; margin: 0 auto; display: flex; align-items: center; justify-content: space-between; gap: 8px; }

    .btn-back-mini {
      width: 28px; height: 28px; flex-shrink: 0; display: inline-flex; align-items: center; justify-content: center;
      border-radius: 6px; border: 1px solid var(--border); background: #ffffff; color: var(--ink-muted); cursor: pointer; font-size: 0.85rem;
    }
    .btn-study-font {
      height: 28px; padding: 0 8px; flex-shrink: 0; display: inline-flex; align-items: center; gap: 4px;
      border-radius: 6px; border: 1px solid var(--border); background: #ffffff; color: var(--ink-muted);
      font-family: inherit; font-size: 0.72rem; font-weight: 600; cursor: pointer; white-space: nowrap;
    }
    .btn-study-font:hover { background: #f2f6fd; color: var(--lapis-ink); }
    .study-top-right { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }
    .btn-bookmark {
      width: 28px; height: 28px; flex-shrink: 0; display: inline-flex; align-items: center; justify-content: center;
      border-radius: 6px; border: 1px solid var(--border); background: #ffffff; color: var(--ink-muted); cursor: pointer;
    }
    .btn-back-mini:hover, .btn-bookmark:hover { background: #f2f6fd; color: var(--lapis-ink); }
    .btn-bookmark.active { border-color: rgba(217, 119, 6, 0.5); background: #fffbeb; color: var(--amber); }

    .study-heading { display: flex; align-items: center; gap: 6px; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .study-heading .ar { font-size: 1.2rem; font-weight: 700; color: var(--lapis-ink); }
    .study-heading .counter { font-size: 0.74rem; font-weight: 600; color: var(--ink-muted); font-variant-numeric: tabular-nums; }
    .study-heading .sep { color: #c1d0ed; }

    .study-stage {
      position: relative; flex: 1; min-height: 0; width: 100%;
      padding: 0 12px 22px; display: flex; flex-direction: column; justify-content: flex-end; overflow: hidden;
    }

    .elbow-svg { position: absolute; inset: 0; z-index: 10; pointer-events: none; }
    .labels-layer { position: absolute; inset: 0; z-index: 20; pointer-events: none; overflow: hidden; }

    .callout-item {
      position: absolute; display: flex; flex-direction: column; gap: 0;
      animation: calloutFade 280ms cubic-bezier(0.16, 1, 0.3, 1) both;
    }
    .callout-primary { font-size: 0.84rem; font-weight: 700; line-height: 1.28; }
    .callout-sub { font-size: 0.72rem; line-height: 1.25; }

    /* جمله عربی روزنامه‌ای فشرده با حاشیه امن عمودی برای حرکات */
    .sentence-outer {
      position: relative; z-index: 30; width: 100%; display: flex; justify-content: center;
      overflow: visible; padding: 10px 4px;
    }
    .sentence-row {
      display: inline-flex; flex-wrap: nowrap; align-items: center; justify-content: center;
      white-space: nowrap; padding: 0 4px; overflow: visible;
    }

    .word-btn {
      border: 0; background: transparent; color: var(--lapis-ink); font-weight: 600;
      font-size: inherit; line-height: 1.85; padding: 0.12em 0.11em; border-radius: 6px;
      white-space: nowrap; cursor: pointer; transition: background-color 140ms ease;
    }
    .word-btn:hover { background: #f2f6fd; }
    .word-btn.selected { background: #eef3fc; box-shadow: inset 0 0 0 1px rgba(22, 56, 143, 0.3); }

    /* نوار پایین ثابت */
    .study-bottom { flex-shrink: 0; border-top: 1px solid var(--border); background: var(--surface-subtle); padding: 8px 12px 10px; }
    .study-bottom-inner { max-width: 1040px; margin: 0 auto; display: flex; flex-direction: column; align-items: center; gap: 6px; }
    .full-translation {
      text-align: center; color: var(--red-dark); font-size: clamp(0.9rem, 1.9vw, 1.05rem);
      font-weight: 600; line-height: 1.4; animation: calloutFade 240ms ease-out both;
    }

    .bottom-controls { width: 100%; display: flex; align-items: center; justify-content: center; gap: 7px; }
    .btn-nav {
      display: inline-flex; align-items: center; justify-content: center; gap: 5px; min-height: 36px; padding: 6px 14px;
      border-radius: 8px; border: 1px solid var(--border); background: #ffffff; color: var(--lapis-ink);
      font-family: inherit; font-size: 0.86rem; font-weight: 500; cursor: pointer; white-space: nowrap;
    }
    .btn-nav-icon {
      width: 36px; height: 36px; padding: 0; display: inline-flex; align-items: center; justify-content: center;
      border-radius: 7px; border: 1px solid var(--border); background: #ffffff; color: var(--lapis-ink); cursor: pointer;
    }
    .btn-nav:hover:not(:disabled), .btn-nav-icon:hover:not(:disabled) { background: #eef3fc; }
    .btn-nav:disabled, .btn-nav-icon:disabled { opacity: 0.35; cursor: not-allowed; }
    .btn-meaning {
      min-height: 40px; padding: 6px 28px; border-radius: 9px; border: 0; margin: 0 4px;
      background: var(--lapis-ink); color: #ffffff; font-family: inherit; font-size: 0.9rem; font-weight: 600; cursor: pointer;
    }
    .btn-meaning:hover { background: var(--lapis-ink-hover); }
    .btn-meaning.open { background: #fef2f2; color: var(--red-dark); border: 1px solid rgba(185, 28, 28, 0.35); }

    .hidden { display: none !important; }
    .elbow-path { animation: elbowDraw 420ms cubic-bezier(0.22, 1, 0.36, 1) both; }
    .elbow-tip { animation: tipReveal 180ms ease-out both; }
    @keyframes elbowDraw { from { stroke-dashoffset: var(--len, 300); opacity: 0.4; } to { stroke-dashoffset: 0; opacity: 1; } }
    @keyframes tipReveal { from { opacity: 0; } to { opacity: 1; } }
    @keyframes calloutFade { from { opacity: 0; } to { opacity: 1; } }

    @media (prefers-reduced-motion: reduce) {
      .elbow-path, .elbow-tip, .callout-item, .full-translation { animation: none !important; stroke-dashoffset: 0 !important; opacity: 1 !important; }
    }
  </style>
</head>
<body>
  <section id="menu-view" class="menu-view">
    <div class="gold-backdrop" aria-hidden="true">
      <svg class="arch-top" viewBox="0 0 1200 260" preserveAspectRatio="xMidYMin slice">
        <g fill="none" stroke="#d8b44c" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" opacity="0.34">
          <line x1="0" y1="16" x2="1200" y2="16" stroke-width="1" opacity="0.7" />
          <line x1="0" y1="26" x2="1200" y2="26" stroke-width="0.7" opacity="0.45" />
          <path d="M 380 260 L 380 128 Q 380 62 600 28 Q 820 62 820 128 L 820 260" />
          <path d="M 402 260 L 402 134 Q 402 78 600 46 Q 798 78 798 134 L 798 260" stroke-width="0.85" opacity="0.7" />
          <g transform="translate(600, 38) scale(0.75)"><rect x="-11" y="-11" width="22" height="22" /><rect x="-11" y="-11" width="22" height="22" transform="rotate(45)" /><circle cx="0" cy="0" r="4" /></g>
          <path d="M 40 260 L 40 156 Q 40 100 185 68 Q 330 100 330 156 L 330 260" opacity="0.75" />
          <path d="M 60 260 L 60 162 Q 60 112 185 84 Q 310 112 310 162 L 310 260" stroke-width="0.8" opacity="0.5" />
          <path d="M 870 260 L 870 156 Q 870 100 1015 68 Q 1160 100 1160 156 L 1160 260" opacity="0.75" />
          <path d="M 890 260 L 890 162 Q 890 112 1015 84 Q 1140 112 1140 162 L 1140 260" stroke-width="0.8" opacity="0.5" />
        </g>
      </svg>
      <svg class="pillar-side pillar-right" viewBox="0 0 120 600">
        <g fill="none" stroke="#d8b44c" stroke-width="1">
          <line x1="92" y1="0" x2="92" y2="600" /><line x1="78" y1="0" x2="78" y2="600" stroke-width="0.6" />
          <g transform="translate(50, 90)"><rect x="-14" y="-14" width="28" height="28" /><rect x="-14" y="-14" width="28" height="28" transform="rotate(45)" /><circle cx="0" cy="0" r="5" /></g>
          <g transform="translate(50, 230)"><rect x="-14" y="-14" width="28" height="28" /><rect x="-14" y="-14" width="28" height="28" transform="rotate(45)" /><circle cx="0" cy="0" r="5" /></g>
          <g transform="translate(50, 370)"><rect x="-14" y="-14" width="28" height="28" /><rect x="-14" y="-14" width="28" height="28" transform="rotate(45)" /><circle cx="0" cy="0" r="5" /></g>
        </g>
      </svg>
      <svg class="pillar-side pillar-left" viewBox="0 0 120 600">
        <g fill="none" stroke="#d8b44c" stroke-width="1">
          <line x1="28" y1="0" x2="28" y2="600" /><line x1="42" y1="0" x2="42" y2="600" stroke-width="0.6" />
          <g transform="translate(70, 90)"><rect x="-14" y="-14" width="28" height="28" /><rect x="-14" y="-14" width="28" height="28" transform="rotate(45)" /><circle cx="0" cy="0" r="5" /></g>
          <g transform="translate(70, 230)"><rect x="-14" y="-14" width="28" height="28" /><rect x="-14" y="-14" width="28" height="28" transform="rotate(45)" /><circle cx="0" cy="0" r="5" /></g>
          <g transform="translate(70, 370)"><rect x="-14" y="-14" width="28" height="28" /><rect x="-14" y="-14" width="28" height="28" transform="rotate(45)" /><circle cx="0" cy="0" r="5" /></g>
        </g>
      </svg>
    </div>

    <div class="menu-container">
      <header class="menu-header">
        <div class="top-actions">
          <button id="btn-toggle-gh" type="button" class="btn-top-action" aria-expanded="false">
            <span class="chevron-rot" aria-hidden="true">▾</span>
            <span>کشیدن موضوع از GitHub</span>
            <span id="gh-badge-count" class="gh-badge-count hidden"></span>
          </button>
          <button id="btn-toggle-bm" type="button" class="btn-top-action" aria-expanded="false">
            <span aria-hidden="true" style="color:#f0d88b;">🔖</span>
            <span id="bm-toggle-label">نشانک‌ها (۰)</span>
          </button>
          <button id="btn-menu-font" type="button" class="btn-top-action" aria-expanded="false" aria-label="تنظیم فونت عربی">
            <span aria-hidden="true" style="color:#f0d88b;">Aa</span>
            <span>فونت</span>
          </button>
        </div>

        <input id="custom-font-input" type="file" accept=".otf,.ttf" class="hidden" />
        <div id="font-popover" class="font-popover hidden" role="dialog" aria-label="تنظیم فونت عربی">
          <div class="font-pop-head">
            <span>فونت متن عربی</span>
            <button id="btn-font-close" type="button" class="font-pop-close" aria-label="بستن">✕</button>
          </div>
          <p id="font-pop-active" class="font-pop-active">فعال: پیش‌فرض (نسخ روزنامه‌ای)</p>
          <div class="font-pop-actions">
            <button id="btn-font-upload" type="button" class="font-pop-btn font-pop-upload">انتخاب فونت (.otf / .ttf)</button>
            <button id="btn-font-reset" type="button" class="font-pop-btn font-pop-reset" disabled>حالت پیش‌فرض</button>
          </div>
          <p id="font-pop-err" class="font-pop-err hidden"></p>
        </div>

        <div class="brand-icon-wrap">
          <svg class="brand-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="نشان انسه">
            <rect width="512" height="512" rx="108" fill="#0d1e4a"/>
            <rect x="26" y="26" width="460" height="460" rx="86" fill="none" stroke="#d8b44c" stroke-width="2" stroke-opacity="0.35"/>
            <g stroke="#d8b44c" stroke-width="5.5" stroke-linejoin="round" stroke-linecap="round" fill="#8f1637">
              <path d="M 232 426 Q 240 342 246 270 Q 250 225 256 198 L 266 198 Q 266 232 270 278 Q 276 346 286 426 Z"/>
              <path d="M 244 260 L 268 256" fill="none" stroke-width="3.2"/>
              <path d="M 242 292 L 271 287" fill="none" stroke-width="3.2"/>
              <path d="M 239 326 L 275 320" fill="none" stroke-width="3.2"/>
              <path d="M 237 360 L 279 354" fill="none" stroke-width="3.2"/>
              <path d="M 234 394 L 283 388" fill="none" stroke-width="3.2"/>
              <path d="M 262 196 Q 320 156 410 198 Q 350 188 266 210 Z"/>
              <path d="M 262 194 Q 312 114 398 118 Q 344 142 268 202 Z"/>
              <path d="M 260 192 Q 288 102 342 74 Q 312 122 266 198 Z"/>
              <path d="M 264 202 Q 332 192 384 256 Q 328 224 266 212 Z"/>
              <path d="M 254 196 Q 196 156 106 198 Q 166 188 250 210 Z"/>
              <path d="M 254 194 Q 204 114 118 118 Q 172 142 248 202 Z"/>
              <path d="M 256 192 Q 228 102 174 74 Q 204 122 250 198 Z"/>
              <path d="M 252 202 Q 184 192 132 256 Q 188 224 250 212 Z"/>
              <path d="M 258 192 Q 242 122 258 68 Q 274 122 258 192 Z"/>
            </g>
          </svg>
        </div>

        <h1 class="menu-title font-arabic">انسه</h1>
        <p class="menu-meta">
          <span id="menu-meta">۰ موضوع ذخیره‌شده</span>
          <span style="color:rgba(216,180,76,0.7);" aria-hidden="true">·</span>
          <span id="menu-repo-tag" class="menu-repo-tag">Cordonn/Ansah</span>
        </p>
      </header>

      <!-- کشوی بازشونده GitHub -->
      <section id="gh-panel" class="panel-card hidden">
        <div class="panel-head">
          <h2 style="font-size:1.05rem;">دریافت فایل‌های JSON از GitHub</h2>
          <button id="btn-close-gh" type="button" class="btn-nav" style="min-height:32px;padding:4px 10px;">بستن</button>
        </div>
        <form id="gh-form" class="gh-form">
          <div class="gh-field gh-field-repo">
            <label for="gh-repo">مخزن (owner/repo)</label>
            <input id="gh-repo" type="text" dir="ltr" value="Cordonn/Ansah" placeholder="Cordonn/Ansah" />
          </div>
          <div class="gh-field">
            <label for="gh-branch">شاخه</label>
            <input id="gh-branch" type="text" dir="ltr" value="main" placeholder="main" />
          </div>
          <div class="gh-field">
            <label for="gh-folder">نام پوشه</label>
            <input id="gh-folder" type="text" value="موضوعات" placeholder="موضوعات" />
          </div>
          <button id="btn-gh-list" type="submit" class="btn-primary">لیست</button>
        </form>
        <p id="gh-error" class="gh-msg gh-err hidden"></p>
        <p id="gh-notice" class="gh-msg gh-ok hidden"></p>
        <div id="gh-list-wrap" class="hidden">
          <div class="gh-list-meta">
            <span id="gh-list-count"></span>
            <span id="gh-list-source" dir="ltr"></span>
          </div>
          <ul id="gh-list" class="gh-list"></ul>
        </div>
      </section>

      <!-- پنل نشانک‌ها -->
      <section id="bookmarks-panel" class="panel-card hidden">
        <div class="panel-head">
          <div class="bm-head-left">
            <h2 style="font-size:1.05rem;">نشانک‌های ذخیره‌شده</h2>
            <div id="bm-tabs" class="bm-tabs hidden" role="tablist" aria-label="نحوه نمایش نشانک‌ها">
              <button id="bm-tab-grouped" type="button" role="tab" aria-selected="true" class="bm-tab active">بر اساس موضوع</button>
              <button id="bm-tab-order" type="button" role="tab" aria-selected="false" class="bm-tab">همه به ترتیب</button>
            </div>
          </div>
          <button id="btn-close-bm" type="button" class="btn-nav" style="min-height:32px;padding:4px 10px;">بستن</button>
        </div>
        <div id="bookmarks-list"></div>
      </section>

      <div id="empty-topics" class="empty-topics-card hidden">
        <h2 style="margin-bottom:10px;">هنوز موضوعی دریافت نشده است</h2>
        <p style="font-size:0.9rem;color:var(--ink-muted);line-height:1.9;margin-bottom:14px;">
          فهرست فایل‌های JSON به‌صورت خودکار از مخزن <strong dir="ltr">Cordonn/Ansah</strong> (پوشه «موضوعات») بررسی می‌شود. روی دکمه زیر بزنید و موضوع دلخواه را بکشید.
        </p>
        <p id="empty-gh-error" class="gh-msg gh-err hidden" style="margin-bottom:14px;"></p>
        <button id="btn-empty-open-gh" type="button" class="btn-primary">▾ باز کردن منوی GitHub</button>
      </div>

      <div id="topics-grid" class="topics-grid"></div>
    </div>

    <!-- نقاشی خانه‌های قدیمی عربی و نخل‌های زرشکی با دورخط طلایی -->
    <div class="bottom-mural" aria-hidden="true">
      <svg viewBox="0 0 1200 220" preserveAspectRatio="xMidYMax slice">
        <line x1="0" y1="216" x2="1200" y2="216" stroke="#d8b44c" stroke-width="2" />
        <g transform="translate(98, 216) scale(0.92)" fill="#8b1538" stroke="#d8b44c" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">
          <path d="M -9 0 Q -2 -62 6 -118 L 15 -118 Q 11 -62 10 0 Z" />
          <g transform="translate(10, -118)"><path d="M 0 0 Q 34 -22 72 2 Q 36 -4 2 7 Z" /><path d="M 0 -1 Q 28 -44 68 -40 Q 36 -26 2 3 Z" /><path d="M 0 -2 Q 16 -52 40 -66 Q 24 -38 2 1 Z" /><path d="M 0 2 Q 38 -2 58 32 Q 28 14 2 8 Z" /><path d="M 0 0 Q -34 -22 -72 2 Q -36 -4 -2 7 Z" /><path d="M 0 -1 Q -28 -44 -68 -40 Q -36 -26 -2 3 Z" /><path d="M 0 -2 Q -16 -52 -40 -66 Q -24 -38 -2 1 Z" /><path d="M 0 2 Q -38 -2 -58 32 Q -28 14 -2 8 Z" /><path d="M 0 -2 Q -9 -40 0 -64 Q 9 -40 0 -2 Z" /></g>
        </g>
        <g transform="translate(382, 216) scale(0.78)" fill="#8b1538" stroke="#d8b44c" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round">
          <path d="M -9 0 Q -9 -62 -12 -118 L -3 -118 Q 4 -62 10 0 Z" />
          <g transform="translate(-8, -118)"><path d="M 0 0 Q 34 -22 72 2 Q 36 -4 2 7 Z" /><path d="M 0 -1 Q 28 -44 68 -40 Q 36 -26 2 3 Z" /><path d="M 0 -2 Q 16 -52 40 -66 Q 24 -38 2 1 Z" /><path d="M 0 2 Q 38 -2 58 32 Q 28 14 2 8 Z" /><path d="M 0 0 Q -34 -22 -72 2 Q -36 -4 -2 7 Z" /><path d="M 0 -1 Q -28 -44 -68 -40 Q -36 -26 -2 3 Z" /><path d="M 0 -2 Q -16 -52 -40 -66 Q -24 -38 -2 1 Z" /><path d="M 0 2 Q -38 -2 -58 32 Q -28 14 -2 8 Z" /><path d="M 0 -2 Q -9 -40 0 -64 Q 9 -40 0 -2 Z" /></g>
        </g>
        <g transform="translate(640, 216) scale(0.85)" fill="#8b1538" stroke="#d8b44c" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">
          <path d="M -9 0 Q -3 -62 3 -118 L 12 -118 Q 10 -62 10 0 Z" />
          <g transform="translate(7, -118)"><path d="M 0 0 Q 34 -22 72 2 Q 36 -4 2 7 Z" /><path d="M 0 -1 Q 28 -44 68 -40 Q 36 -26 2 3 Z" /><path d="M 0 -2 Q 16 -52 40 -66 Q 24 -38 2 1 Z" /><path d="M 0 2 Q 38 -2 58 32 Q 28 14 2 8 Z" /><path d="M 0 0 Q -34 -22 -72 2 Q -36 -4 -2 7 Z" /><path d="M 0 -1 Q -28 -44 -68 -40 Q -36 -26 -2 3 Z" /><path d="M 0 -2 Q -16 -52 -40 -66 Q -24 -38 -2 1 Z" /><path d="M 0 2 Q -38 -2 -58 32 Q -28 14 -2 8 Z" /><path d="M 0 -2 Q -9 -40 0 -64 Q 9 -40 0 -2 Z" /></g>
        </g>
        <g transform="translate(895, 216) scale(0.8)" fill="#8b1538" stroke="#d8b44c" stroke-width="2.7" stroke-linejoin="round" stroke-linecap="round">
          <path d="M -9 0 Q -10 -62 -13 -118 L -4 -118 Q 3 -62 10 0 Z" />
          <g transform="translate(-9, -118)"><path d="M 0 0 Q 34 -22 72 2 Q 36 -4 2 7 Z" /><path d="M 0 -1 Q 28 -44 68 -40 Q 36 -26 2 3 Z" /><path d="M 0 -2 Q 16 -52 40 -66 Q 24 -38 2 1 Z" /><path d="M 0 2 Q 38 -2 58 32 Q 28 14 2 8 Z" /><path d="M 0 0 Q -34 -22 -72 2 Q -36 -4 -2 7 Z" /><path d="M 0 -1 Q -28 -44 -68 -40 Q -36 -26 -2 3 Z" /><path d="M 0 -2 Q -16 -52 -40 -66 Q -24 -38 -2 1 Z" /><path d="M 0 2 Q -38 -2 -58 32 Q -28 14 -2 8 Z" /><path d="M 0 -2 Q -9 -40 0 -64 Q 9 -40 0 -2 Z" /></g>
        </g>
        <g transform="translate(1112, 216) scale(0.96)" fill="#8b1538" stroke="#d8b44c" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round">
          <path d="M -9 0 Q -11 -62 -16 -118 L -7 -118 Q 2 -62 10 0 Z" />
          <g transform="translate(-12, -118)"><path d="M 0 0 Q 34 -22 72 2 Q 36 -4 2 7 Z" /><path d="M 0 -1 Q 28 -44 68 -40 Q 36 -26 2 3 Z" /><path d="M 0 -2 Q 16 -52 40 -66 Q 24 -38 2 1 Z" /><path d="M 0 2 Q 38 -2 58 32 Q 28 14 2 8 Z" /><path d="M 0 0 Q -34 -22 -72 2 Q -36 -4 -2 7 Z" /><path d="M 0 -1 Q -28 -44 -68 -40 Q -36 -26 -2 3 Z" /><path d="M 0 -2 Q -16 -52 -40 -66 Q -24 -38 -2 1 Z" /><path d="M 0 2 Q -38 -2 -58 32 Q -28 14 -2 8 Z" /><path d="M 0 -2 Q -9 -40 0 -64 Q 9 -40 0 -2 Z" /></g>
        </g>
        <g fill="#8b1538" stroke="#d8b44c" stroke-width="2.1" stroke-linejoin="round" stroke-linecap="round">
          <path d="M 140 216 L 140 122 L 154 122 L 154 108 L 170 108 L 170 122 L 184 122 L 184 108 L 200 108 L 200 122 L 214 122 L 214 108 L 230 108 L 230 122 L 244 122 L 244 216 Z" />
          <path d="M 244 216 L 244 74 L 308 74 L 308 216 Z" />
          <path d="M 256 62 L 296 62 L 296 74 L 256 74 Z" />
          <path d="M 178 216 L 178 176 Q 178 158 192 152 Q 206 158 206 176 L 206 216 Z" fill="#10245c" />
          <path d="M 160 156 L 160 138 Q 167 131 174 138 L 174 156 Z" fill="#10245c" />
          <path d="M 212 156 L 212 138 Q 219 131 226 138 L 226 156 Z" fill="#10245c" />
          <rect x="256" y="88" width="12" height="32" rx="6" fill="#10245c" />
          <rect x="284" y="88" width="12" height="32" rx="6" fill="#10245c" />
          <path d="M 264 216 L 264 172 Q 276 160 288 172 L 288 216 Z" fill="#10245c" />
          <path d="M 308 216 L 308 148 L 352 148 L 352 216 Z" />
          <path d="M 322 216 L 322 184 Q 330 174 338 184 L 338 216 Z" fill="#10245c" />
          <path d="M 432 216 L 432 130 Q 432 118 446 118 L 580 118 Q 594 118 594 130 L 594 216 Z" />
          <path d="M 476 118 Q 476 72 513 62 Q 550 72 550 118 Z" />
          <path d="M 513 62 L 513 44" fill="none" stroke-width="1.8" />
          <circle cx="513" cy="40" r="4" fill="#d8b44c" stroke="none" />
          <path d="M 494 216 L 494 166 Q 513 144 532 166 L 532 216 Z" fill="#10245c" />
          <path d="M 454 168 L 454 144 Q 464 134 474 144 L 474 168 Z" fill="#10245c" />
          <path d="M 552 168 L 552 144 Q 562 134 572 144 L 572 168 Z" fill="#10245c" />
          <path d="M 692 216 L 692 138 L 760 138 L 760 216 Z" />
          <path d="M 702 138 L 702 126 L 716 126 L 716 138" />
          <path d="M 722 138 L 722 126 L 736 126 L 736 138" />
          <path d="M 742 138 L 742 126 L 756 126 L 756 138" />
          <path d="M 716 216 L 716 178 Q 726 164 736 178 L 736 216 Z" fill="#10245c" />
          <path d="M 760 216 L 760 88 L 838 88 L 838 216 Z" />
          <path d="M 772 88 L 772 74 L 826 74 L 826 88" />
          <rect x="774" y="102" width="12" height="28" rx="6" fill="#10245c" />
          <rect x="794" y="102" width="12" height="28" rx="6" fill="#10245c" />
          <rect x="814" y="102" width="12" height="28" rx="6" fill="#10245c" />
          <path d="M 786 216 L 786 168 Q 799 152 812 168 L 812 216 Z" fill="#10245c" />
          <path d="M 946 216 L 946 126 L 964 126 L 964 114 L 982 114 L 982 126 L 1000 126 L 1000 114 L 1018 114 L 1018 126 L 1044 126 L 1044 216 Z" />
          <path d="M 982 216 L 982 172 Q 995 156 1008 172 L 1008 216 Z" fill="#10245c" />
          <path d="M 960 156 L 960 140 Q 966 133 972 140 L 972 156 Z" fill="#10245c" />
          <path d="M 1018 156 L 1018 140 Q 1024 133 1030 140 L 1030 156 Z" fill="#10245c" />
          <path d="M 0 216 L 1200 216" stroke-width="2.5" />
        </g>
      </svg>
    </div>
  </section>

  <section id="study-view" class="study-view hidden">
    <header class="study-topbar">
      <div class="study-topbar-inner">
        <button id="btn-back" type="button" class="btn-back-mini" aria-label="بازگشت به موضوعات" title="بازگشت به موضوعات">→</button>
        <div class="study-heading">
          <span id="study-topic-ar" class="ar font-arabic"></span>
          <span class="sep" aria-hidden="true">·</span>
          <span id="sentence-counter" class="counter"></span>
        </div>
        <div class="study-top-right">
          <button id="btn-study-font" type="button" class="btn-study-font" aria-expanded="false" aria-label="تنظیم فونت عربی">فونت</button>
          <button id="btn-bookmark" type="button" class="btn-bookmark" aria-label="نشانک‌گذاری جمله" title="نشانک‌گذاری">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z" />
            </svg>
          </button>
        </div>
      </div>
    </header>

    <main id="study-stage" class="study-stage">
      <svg id="elbow-svg" class="elbow-svg hidden" aria-hidden="true"></svg>
      <div id="labels-layer" class="labels-layer hidden"></div>
      <div class="sentence-outer">
        <div id="sentence-row" class="sentence-row" style="font-size:54px;"></div>
      </div>
    </main>

    <footer id="study-bottom" class="study-bottom">
      <div class="study-bottom-inner">
        <div id="meaning-box" class="hidden" style="text-align:center;">
          <p id="full-translation" class="full-translation"></p>
          <p id="sentence-note" class="hidden" style="margin-top:4px;font-size:0.74rem;font-weight:400;color:#4f72b8;line-height:1.55;"></p>
        </div>
        <div class="bottom-controls">
          <button id="btn-first" type="button" class="btn-nav-icon" aria-label="اولین جمله" title="اولین جمله">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 17 5-5-5-5" /><path d="m13 17 5-5-5-5" /></svg>
          </button>
          <button id="btn-prev" type="button" class="btn-nav-icon" aria-label="جمله قبلی" title="قبلی">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg>
          </button>
          <button id="btn-meaning" type="button" class="btn-meaning" aria-expanded="false">معنا</button>
          <button id="btn-next" type="button" class="btn-nav-icon" aria-label="جمله بعدی" title="بعدی">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
          </button>
          <button id="btn-last" type="button" class="btn-nav-icon" aria-label="آخرین جمله" title="آخرین جمله">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m11 17-5-5 5-5" /><path d="m18 17-5-5 5-5" /></svg>
          </button>
        </div>
      </div>
    </footer>
  </section>

  <script>
    // بدون هیچ موضوع یا جمله هاردکد؛ تمام موضوعات از GitHub کشیده و در localStorage ذخیره می‌شوند.
    const TOPICS_KEY = 'arabic_learning_topics_v1';
    const BM_KEY = 'arabic_learning_bookmarks_v1';
    const PROG_KEY = 'arabic_learning_progress_v1';
    const GH_KEY = 'arabic_learning_github_cfg_v1';

    const DEFAULT_GH = { repo: 'Cordonn/Ansah', branch: 'main', folder: 'موضوعات' };

    let topics = [];
    let bookmarks = [];
    let progressMap = {};
    let ghConfig = { repo: DEFAULT_GH.repo, branch: DEFAULT_GH.branch, folder: DEFAULT_GH.folder };

    try { topics = JSON.parse(localStorage.getItem(TOPICS_KEY) || '[]') || []; } catch (e) { topics = []; }
    try { bookmarks = JSON.parse(localStorage.getItem(BM_KEY) || '[]') || []; } catch (e) { bookmarks = []; }
    try { progressMap = JSON.parse(localStorage.getItem(PROG_KEY) || '{}') || {}; } catch (e) { progressMap = {}; }
    try {
      const savedGh = JSON.parse(localStorage.getItem(GH_KEY) || 'null');
      if (savedGh && typeof savedGh === 'object') {
        ghConfig = {
          repo: String(savedGh.repo || '').trim() || DEFAULT_GH.repo,
          branch: String(savedGh.branch || '').trim() || DEFAULT_GH.branch,
          folder: String(savedGh.folder || '').trim() || DEFAULT_GH.folder
        };
      }
    } catch (e) {}

    const saveTopics = () => { try { localStorage.setItem(TOPICS_KEY, JSON.stringify(topics)); } catch (e) {} };
    const saveBookmarks = () => { try { localStorage.setItem(BM_KEY, JSON.stringify(bookmarks)); } catch (e) {} };
    const saveProgress = (tid, idx) => { progressMap[tid] = idx; try { localStorage.setItem(PROG_KEY, JSON.stringify(progressMap)); } catch (e) {} };
    const saveGhConfig = () => { try { localStorage.setItem(GH_KEY, JSON.stringify(ghConfig)); } catch (e) {} };
    const isBookmarked = (tid, sIdx) => bookmarks.some((b) => String(b.topicId) === String(tid) && b.sentenceIndex === sIdx);

    const toFa = (v) => String(v).replace(/\\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
    const stripDiacritics = (t) => String(t).replace(/[\\u064B-\\u0652\\u0670]/g, '');

    function cleanRepo(raw) {
      const s = String(raw || '').trim();
      if (!s) return DEFAULT_GH.repo;
      const m = s.match(/github\\.com\\/([^/\\s]+)\\/([^/\\s#?]+)/i);
      if (m) return m[1] + '/' + m[2].replace(/\\.git$/i, '');
      return s.replace(/^\\/+|\\/+$/g, '').replace(/\\.git$/i, '') || DEFAULT_GH.repo;
    }
    function cleanFolder(raw) {
      return String(raw || '').trim().replace(/^\\/+|\\/+$/g, '') || DEFAULT_GH.folder;
    }
    function encodeSegs(p) {
      return String(p || '').split('/').filter(Boolean).map((s) => encodeURIComponent(s)).join('/');
    }
    function parseRepoParts(repoStr) {
      const parts = cleanRepo(repoStr).split('/').filter(Boolean);
      if (parts.length !== 2) throw new Error('آدرس مخزن را به فرمت owner/repo وارد کنید (مثلاً Cordonn/Ansah).');
      return { owner: parts[0], repo: parts[1] };
    }
    function buildApiUrl(cfg) {
      const { owner, repo } = parseRepoParts(cfg.repo);
      const branch = String(cfg.branch || '').trim() || DEFAULT_GH.branch;
      const folderSeg = encodeSegs(cleanFolder(cfg.folder));
      return 'https://api.github.com/repos/' + encodeURIComponent(owner) + '/' + encodeURIComponent(repo) + '/contents' + (folderSeg ? '/' + folderSeg : '') + '?ref=' + encodeURIComponent(branch);
    }
    function buildRawBase(cfg) {
      const { owner, repo } = parseRepoParts(cfg.repo);
      const branch = String(cfg.branch || '').trim() || DEFAULT_GH.branch;
      const folderSeg = encodeSegs(cleanFolder(cfg.folder));
      return 'https://raw.githubusercontent.com/' + encodeURIComponent(owner) + '/' + encodeURIComponent(repo) + '/' + encodeURIComponent(branch) + '/' + (folderSeg ? folderSeg + '/' : '');
    }

    function parseVersionList(data, folder) {
      const out = [];
      const push = (name) => {
        const clean = String(name || '').trim().replace(/^\\/+/, '');
        if (!clean || !clean.toLowerCase().endsWith('.json') || clean.toLowerCase() === 'version.json') return;
        const base = clean.split('/').pop() || clean;
        out.push({ name: base, path: clean.includes('/') ? clean : (folder + '/' + base) });
      };
      if (Array.isArray(data)) {
        data.forEach((it) => {
          if (typeof it === 'string') push(it);
          else if (it && typeof it === 'object') push(it.file || it.path || it.name);
        });
      } else if (data && typeof data === 'object') {
        const list = data.files || data.topics || data.items;
        if (Array.isArray(list)) return parseVersionList(list, folder);
      }
      return out;
    }

    async function fetchGhList(cfg) {
      const { owner, repo } = parseRepoParts(cfg.repo);
      const branch = String(cfg.branch || '').trim() || DEFAULT_GH.branch;
      const folder = cleanFolder(cfg.folder);
      const apiUrl = buildApiUrl(cfg);
      const rawBase = buildRawBase(cfg);

      let errMsg = '';
      try {
        const res = await fetch(apiUrl, { cache: 'no-store', headers: { Accept: 'application/vnd.github+json' } });
        if (res.ok) {
          const json = await res.json();
          if (Array.isArray(json)) {
            const files = json
              .filter((e) => e && e.type === 'file' && typeof e.name === 'string' && e.name.toLowerCase().endsWith('.json') && e.name.toLowerCase() !== 'version.json')
              .map((e) => ({ name: e.name, path: e.path || (folder + '/' + e.name), downloadUrl: e.download_url }));
            return { files, source: 'GitHub API' };
          }
          errMsg = 'پاسخ پوشه «' + folder + '» به‌صورت فهرست فایل نیست.';
        } else if (res.status === 404) {
          errMsg = 'مخزن «' + owner + '/' + repo + '» یا پوشه «' + folder + '» در شاخه «' + branch + '» پیدا نشد (خطای 404).';
        } else if (res.status === 403 || res.status === 429 || (res.headers && res.headers.get('X-RateLimit-Remaining') === '0')) {
          errMsg = 'سقف درخواست موقت GitHub API (Rate Limit) تکمیل شده است. چند دقیقه دیگر دوباره تلاش کنید.';
        } else {
          errMsg = 'خطا در ارتباط با GitHub (کد ' + res.status + ').';
        }
      } catch (e) {
        errMsg = 'ارتباط با GitHub برقرار نشد. اتصال اینترنت را بررسی کنید.';
      }

      const fallbacks = [
        rawBase + 'version.json',
        'https://raw.githubusercontent.com/' + encodeURIComponent(owner) + '/' + encodeURIComponent(repo) + '/' + encodeURIComponent(branch) + '/version.json'
      ];
      for (let i = 0; i < fallbacks.length; i++) {
        try {
          const r = await fetch(fallbacks[i], { cache: 'no-store' });
          if (!r.ok) continue;
          const files = parseVersionList(await r.json(), folder);
          if (files.length) return { files, source: 'version.json' };
        } catch (e) {}
      }
      throw new Error(errMsg || 'فهرست فایل‌های JSON در پوشه «' + folder + '» یافت نشد.');
    }

    const MISSING_TEXT = 'ثبت نشده';
    const ARROW_META = {
      b: { label: 'نحو', color: '#1d4ed8', text: '#1e40af' },
      r: { label: 'صرف', color: '#b91c1c', text: '#991b1b' },
      g: { label: 'معنی', color: '#15803d', text: '#166534' }
    };
    function emptyArrows() {
      return {
        b: { label: ARROW_META.b.label, value: '' },
        r: { label: ARROW_META.r.label, value: '' },
        g: { label: ARROW_META.g.label, value: '' }
      };
    }
    function normArrowEntry(raw, defLabel) {
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { label: defLabel, value: '' };
      return {
        label: typeof raw.label === 'string' && raw.label.trim() ? raw.label.trim() : defLabel,
        value: typeof raw.value === 'string' && raw.value.trim() ? raw.value.trim() : ''
      };
    }
    function normWords(rawWords, arabic) {
      if (Array.isArray(rawWords) && rawWords.length) {
        const out = rawWords.map((w) => {
          if (typeof w === 'string') { const t = w.trim(); return t ? { text: t, arrows: emptyArrows() } : null; }
          if (!w || typeof w !== 'object' || Array.isArray(w)) return null;
          const text = typeof w.text === 'string' && w.text.trim() ? w.text.trim() : (typeof w.word === 'string' && w.word.trim() ? w.word.trim() : '');
          if (!text) return null;
          if (w.arrows && typeof w.arrows === 'object' && !Array.isArray(w.arrows)) {
            return {
              text,
              arrows: {
                b: normArrowEntry(w.arrows.b, ARROW_META.b.label),
                r: normArrowEntry(w.arrows.r, ARROW_META.r.label),
                g: normArrowEntry(w.arrows.g, ARROW_META.g.label)
              }
            };
          }
          const syn = typeof w.syntax === 'string' && w.syntax.trim() ? w.syntax.trim() : (typeof w.role === 'string' && w.role.trim() && w.role.trim() !== '—' ? w.role.trim() : '');
          const mor = typeof w.morphology === 'string' && w.morphology.trim() ? w.morphology.trim() : '';
          const mng = typeof w.meaning === 'string' && w.meaning.trim() ? w.meaning.trim() : '';
          return {
            text,
            arrows: {
              b: { label: ARROW_META.b.label, value: syn },
              r: { label: ARROW_META.r.label, value: mor },
              g: { label: ARROW_META.g.label, value: mng }
            }
          };
        }).filter(Boolean);
        if (out.length) return out;
      }
      return arabic.split(/\\s+/).filter(Boolean).map((t) => ({ text: t, arrows: emptyArrows() }));
    }

    function formatTitleFromFileName(fileName) {
      return String(fileName || '').replace(/\\.json$/i, '').replace(/[-_]+/g, ' ').replace(/\\s+/g, ' ').trim();
    }

    function normalizeTopicJson(data, fileName) {
      if (!data || typeof data !== 'object' || Array.isArray(data)) {
        throw new Error('فایل «' + fileName + '»: ساختار JSON باید یک آبجکت معتبر باشد.');
      }
      if (!Array.isArray(data.sentences) || !data.sentences.length) {
        throw new Error('فایل «' + fileName + '»: فیلد sentences باید یک آرایه غیرخالی باشد.');
      }
      const sentences = data.sentences.map((s, idx) => {
        if (!s || typeof s !== 'object' || Array.isArray(s)) {
          throw new Error('فایل «' + fileName + '»: جمله ' + toFa(idx + 1) + ' ساختار آبجکت معتبر ندارد.');
        }
        const arabic = typeof s.arabic === 'string' ? s.arabic.trim() : '';
        if (!arabic) {
          throw new Error('فایل «' + fileName + '»: فیلد arabic در جمله ' + toFa(idx + 1) + ' خالی است.');
        }
        const meaning = typeof s.meaning === 'string' ? s.meaning.trim() : '';
        if (!meaning) {
          throw new Error('فایل «' + fileName + '»: فیلد meaning در جمله ' + toFa(idx + 1) + ' خالی است.');
        }
        const id = (typeof s.id === 'number' && Number.isFinite(s.id)) ? s.id : (typeof s.id === 'string' && s.id.trim() ? s.id.trim() : (idx + 1));
        const note = typeof s.note === 'string' && s.note.trim() ? s.note.trim() : '';
        const item = { id, arabic, meaning, words: normWords(s.words, arabic) };
        if (note) item.note = note;
        return item;
      });
      const fileTitle = formatTitleFromFileName(fileName);
      const rawJsonTitle = typeof data.title === 'string' ? data.title.trim() : '';
      const title = fileTitle || rawJsonTitle || String(fileName || '').trim();
      const jsonTitle = rawJsonTitle && rawJsonTitle !== title ? rawJsonTitle : '';
      const level = typeof data.level === 'string' && data.level.trim() ? data.level.trim() : '';
      const topic = { id: 'file:' + fileName, title, sourceFile: fileName, sentences };
      if (jsonTitle) topic.jsonTitle = jsonTitle;
      if (level) topic.level = level;
      return [topic];
    }

    async function fetchGhTopicFile(cfg, file) {
      const rawUrl = buildRawBase(cfg) + encodeURIComponent(file.name);
      const urls = file.downloadUrl ? [rawUrl, encodeURI(file.downloadUrl)] : [rawUrl];
      let lastStatus = 0;
      let sawParseError = false;
      for (let i = 0; i < urls.length; i++) {
        try {
          const res = await fetch(urls[i], { cache: 'no-store' });
          lastStatus = res.status;
          if (!res.ok) continue;
          let json;
          try { json = await res.json(); } catch (pe) {
            sawParseError = true;
            throw new Error('فایل «' + file.name + '» JSON معتبر نیست.');
          }
          return normalizeTopicJson(json, file.name);
        } catch (err) {
          if (err && err.message && (err.message.indexOf('فایل «' + file.name + '»:') === 0 || err.message.indexOf('JSON معتبر نیست') !== -1)) throw err;
        }
      }
      if (sawParseError) throw new Error('فایل «' + file.name + '» JSON معتبر نیست.');
      if (lastStatus === 404) throw new Error('فایل «' + file.name + '» پیدا نشد (404).');
      if (lastStatus === 403 || lastStatus === 429) throw new Error('سقف درخواست GitHub (Rate Limit) تکمیل شده است.');
      throw new Error('دریافت فایل «' + file.name + '» ناموفق بود.');
    }

    function polyLen(pts) {
      let l = 0;
      for (let i = 1; i < pts.length; i++) l += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      return Math.ceil(l + 6);
    }
    function toD(pts) {
      return pts.map((p, i) => (i === 0 ? 'M ' : 'L ') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
    }
    function tipD(prev, end, s) {
      const sz = s || 5, dx = end[0] - prev[0], dy = end[1] - prev[1], m = Math.hypot(dx, dy) || 1;
      const ux = dx / m, uy = dy / m, px = -uy, py = ux, bx = end[0] - ux * sz, by = end[1] - uy * sz;
      return 'M ' + (bx + px * sz * 0.7).toFixed(1) + ' ' + (by + py * sz * 0.7).toFixed(1) +
        ' L ' + end[0].toFixed(1) + ' ' + end[1].toFixed(1) +
        ' L ' + (bx - px * sz * 0.7).toFixed(1) + ' ' + (by - py * sz * 0.7).toFixed(1);
    }

    let currentTopic = null, sentenceIndex = 0, selectedWordIdx = null, showMeaning = false;
    let showGh = false, showBmPanel = false, bookmarkTab = 'grouped';
    let ghFiles = [], pullingName = '';

    const menuView = document.getElementById('menu-view');
    const studyView = document.getElementById('study-view');
    const menuMeta = document.getElementById('menu-meta');
    const menuRepoTag = document.getElementById('menu-repo-tag');
    const ghBadgeCount = document.getElementById('gh-badge-count');
    const emptyGhError = document.getElementById('empty-gh-error');
    const topicsGrid = document.getElementById('topics-grid');
    const emptyTopics = document.getElementById('empty-topics');
    const btnEmptyOpenGh = document.getElementById('btn-empty-open-gh');

    const btnToggleGh = document.getElementById('btn-toggle-gh');
    const ghPanel = document.getElementById('gh-panel');
    const btnCloseGh = document.getElementById('btn-close-gh');
    const ghForm = document.getElementById('gh-form');
    const ghRepoInput = document.getElementById('gh-repo');
    const ghBranchInput = document.getElementById('gh-branch');
    const ghFolderInput = document.getElementById('gh-folder');
    const btnGhList = document.getElementById('btn-gh-list');
    const ghError = document.getElementById('gh-error');
    const ghNotice = document.getElementById('gh-notice');
    const ghListWrap = document.getElementById('gh-list-wrap');
    const ghListCount = document.getElementById('gh-list-count');
    const ghListSource = document.getElementById('gh-list-source');
    const ghListEl = document.getElementById('gh-list');

    const bmToggleBtn = document.getElementById('btn-toggle-bm');
    const bmToggleLabel = document.getElementById('bm-toggle-label');
    const bmPanel = document.getElementById('bookmarks-panel');
    const bmTabs = document.getElementById('bm-tabs');
    const bmTabGrouped = document.getElementById('bm-tab-grouped');
    const bmTabOrder = document.getElementById('bm-tab-order');
    const bmCloseBtn = document.getElementById('btn-close-bm');
    const bmList = document.getElementById('bookmarks-list');

    const studyTopicAr = document.getElementById('study-topic-ar');
    const sentenceCounter = document.getElementById('sentence-counter');
    const btnBack = document.getElementById('btn-back');
    const btnBookmark = document.getElementById('btn-bookmark');
    const studyStage = document.getElementById('study-stage');
    const elbowSvg = document.getElementById('elbow-svg');
    const labelsLayer = document.getElementById('labels-layer');
    const sentenceRow = document.getElementById('sentence-row');
    const meaningBox = document.getElementById('meaning-box');
    const fullTranslation = document.getElementById('full-translation');
    const sentenceNote = document.getElementById('sentence-note');
    const btnFirst = document.getElementById('btn-first');
    const btnPrev = document.getElementById('btn-prev');
    const btnMeaning = document.getElementById('btn-meaning');
    const btnNext = document.getElementById('btn-next');
    const btnLast = document.getElementById('btn-last');

    ghRepoInput.value = ghConfig.repo;
    ghBranchInput.value = ghConfig.branch;
    ghFolderInput.value = ghConfig.folder;

    function showGhMsg(err, ok, warn) {
      ghError.textContent = err || '';
      ghError.classList.toggle('hidden', !err);
      emptyGhError.textContent = err || '';
      emptyGhError.classList.toggle('hidden', !err);
      ghNotice.classList.remove('gh-ok', 'gh-warn');
      if (!err && warn) {
        ghNotice.classList.add('gh-warn');
        ghNotice.textContent = warn;
        ghNotice.classList.remove('hidden');
      } else if (!err && ok) {
        ghNotice.classList.add('gh-ok');
        ghNotice.textContent = ok;
        ghNotice.classList.remove('hidden');
      } else {
        ghNotice.textContent = '';
        ghNotice.classList.add('hidden');
      }
    }

    function renderGhFiles(source) {
      ghListEl.innerHTML = '';
      ghListWrap.classList.toggle('hidden', ghFiles.length === 0);
      ghBadgeCount.textContent = ghFiles.length > 0 ? '(' + toFa(ghFiles.length) + ')' : '';
      ghBadgeCount.classList.toggle('hidden', ghFiles.length === 0);
      if (!ghFiles.length) return;
      ghListCount.textContent = toFa(ghFiles.length) + ' فایل آماده دریافت';
      ghListSource.textContent = source || '';
      ghFiles.forEach((file) => {
        const already = topics.some((t) => t.sourceFile === file.name);
        const li = document.createElement('li'); li.className = 'gh-item';
        const left = document.createElement('div');
        const ar = document.createElement('span'); ar.className = 'gh-name-ar font-arabic'; ar.textContent = formatTitleFromFileName(file.name) || file.name;
        const fn = document.createElement('span'); fn.className = 'gh-name-file'; fn.textContent = file.name;
        left.appendChild(ar); left.appendChild(fn);

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = already ? 'btn-outline' : 'btn-primary';
        btn.style.height = '36px';
        btn.disabled = Boolean(pullingName);
        btn.textContent = pullingName === file.name ? 'در حال دریافت...' : (already ? 'بکش (به‌روز)' : 'بکش');
        btn.addEventListener('click', () => handlePullFile(file, source));
        li.appendChild(left); li.appendChild(btn); ghListEl.appendChild(li);
      });
    }

    async function loadGhList() {
      ghConfig = {
        repo: cleanRepo(ghRepoInput.value),
        branch: String(ghBranchInput.value || '').trim() || DEFAULT_GH.branch,
        folder: cleanFolder(ghFolderInput.value)
      };
      ghRepoInput.value = ghConfig.repo; ghBranchInput.value = ghConfig.branch; ghFolderInput.value = ghConfig.folder;
      menuRepoTag.textContent = ghConfig.repo;
      saveGhConfig();
      btnGhList.disabled = true; btnGhList.textContent = '...'; showGhMsg('', '', '');
      try {
        const res = await fetchGhList(ghConfig);
        ghFiles = res.files;
        renderGhFiles(res.source);
        if (!ghFiles.length) showGhMsg('', '', 'پوشه «' + ghConfig.folder + '» در مخزن «' + ghConfig.repo + '» خالی است یا هنوز فایل JSON ندارد.');
      } catch (e) {
        ghFiles = []; renderGhFiles('');
        showGhMsg((e && e.message) || 'دریافت فهرست از GitHub ناموفق بود.', '', '');
      } finally {
        btnGhList.disabled = false; btnGhList.textContent = 'لیست';
      }
    }

    async function handlePullFile(file, source) {
      pullingName = file.name; renderGhFiles(source); showGhMsg('', '');
      try {
        const incoming = await fetchGhTopicFile(ghConfig, file);
        const ids = new Set(incoming.map((t) => String(t.id)));
        const fns = new Set(incoming.map((t) => t.sourceFile).filter(Boolean));
        const kept = topics.filter((t) => !ids.has(String(t.id)) && !(t.sourceFile && fns.has(t.sourceFile)));
        topics = incoming.concat(kept);
        saveTopics();
        showGhMsg('', '«' + (formatTitleFromFileName(file.name) || file.name) + '» دریافت شد و به بالای فهرست اضافه شد.');
        renderMenu();
      } catch (e) {
        showGhMsg((e && e.message) || 'دریافت فایل ناموفق بود.', '');
      } finally {
        pullingName = ''; renderGhFiles(source);
      }
    }

    function createBookmarkCard(item, showTopicMeta, orderNumber) {
      const wrap = document.createElement('div'); wrap.className = 'bm-item';
      const open = document.createElement('button'); open.type = 'button'; open.className = 'bm-open';
      const meta = document.createElement('div'); meta.className = 'bm-meta';
      if (showTopicMeta) {
        const n = document.createElement('strong'); n.textContent = toFa(orderNumber) + '. ';
        const t = document.createElement('strong'); t.textContent = item.topic.title;
        const s = document.createTextNode(' · ');
        const i = document.createElement('span'); i.textContent = 'جمله ' + toFa(item.sentenceIndex + 1);
        meta.appendChild(n); meta.appendChild(t); meta.appendChild(s); meta.appendChild(i);
      } else {
        meta.textContent = 'جمله ' + toFa(item.sentenceIndex + 1);
      }
      const ar = document.createElement('p'); ar.className = 'bm-ar font-arabic'; ar.textContent = item.sentence.arabic;
      open.appendChild(meta); open.appendChild(ar);
      if (item.sentence.meaning) {
        const fa = document.createElement('p'); fa.className = 'bm-fa'; fa.textContent = item.sentence.meaning;
        open.appendChild(fa);
      }
      open.addEventListener('click', () => openTopic(item.topic, item.sentenceIndex));
      const del = document.createElement('button'); del.type = 'button'; del.className = 'bm-del'; del.textContent = '✕';
      del.addEventListener('click', () => {
        bookmarks = bookmarks.filter((b) => !(String(b.topicId) === String(item.topicId) && b.sentenceIndex === item.sentenceIndex));
        saveBookmarks(); renderMenu();
      });
      wrap.appendChild(open); wrap.appendChild(del); return wrap;
    }

    function renderBookmarksPanel() {
      const valid = bookmarks.map((b) => {
        const topic = topics.find((t) => String(t.id) === String(b.topicId));
        const sentence = topic && topic.sentences[b.sentenceIndex];
        return topic && sentence ? { topicId: b.topicId, sentenceIndex: b.sentenceIndex, topic, sentence } : null;
      }).filter(Boolean);
      bmToggleLabel.textContent = 'نشانک‌ها (' + toFa(valid.length) + ')';
      bmTabs.classList.toggle('hidden', valid.length === 0);
      bmTabGrouped.classList.toggle('active', bookmarkTab === 'grouped');
      bmTabOrder.classList.toggle('active', bookmarkTab === 'chronological');
      bmList.innerHTML = '';
      if (!valid.length) {
        const p = document.createElement('p');
        p.style.cssText = 'text-align:center;color:#647bb3;font-size:0.9rem;padding:18px 0;';
        p.textContent = 'هنوز جمله‌ای نشانک‌گذاری نکرده‌اید.';
        bmList.appendChild(p); return;
      }
      if (bookmarkTab === 'grouped') {
        const gw = document.createElement('div'); gw.className = 'bm-groups';
        topics.forEach((topic) => {
          const items = valid.filter((v) => String(v.topicId) === String(topic.id));
          if (!items.length) return;
          const group = document.createElement('div');
          const head = document.createElement('div'); head.className = 'bm-group-head';
          const ar = document.createElement('span'); ar.className = 'bm-group-ar font-arabic'; ar.textContent = topic.title;
          head.appendChild(ar);
          if (topic.jsonTitle) {
            const sep0 = document.createElement('span'); sep0.style.color = '#9cb1de'; sep0.textContent = '·';
            const subT = document.createElement('span'); subT.className = 'bm-group-fa'; subT.style.fontSize = '0.8rem'; subT.textContent = topic.jsonTitle;
            head.appendChild(sep0); head.appendChild(subT);
          }
          if (topic.level) {
            const sep = document.createElement('span'); sep.style.color = '#9cb1de'; sep.textContent = '·';
            const fa = document.createElement('span'); fa.className = 'bm-group-fa'; fa.textContent = topic.level;
            head.appendChild(sep); head.appendChild(fa);
          }
          const cnt = document.createElement('span'); cnt.className = 'bm-group-count'; cnt.textContent = '(' + toFa(items.length) + ')';
          head.appendChild(cnt);
          const grid = document.createElement('div'); grid.className = 'bookmarks-grid';
          items.forEach((it) => grid.appendChild(createBookmarkCard(it, false, 0)));
          group.appendChild(head); group.appendChild(grid); gw.appendChild(group);
        });
        bmList.appendChild(gw);
      } else {
        const grid = document.createElement('div'); grid.className = 'bookmarks-grid';
        valid.forEach((it, idx) => grid.appendChild(createBookmarkCard(it, true, idx + 1)));
        bmList.appendChild(grid);
      }
    }

    function renderMenu() {
      menuMeta.textContent = toFa(topics.length) + ' موضوع';
      emptyTopics.classList.toggle('hidden', topics.length > 0);
      topicsGrid.classList.toggle('hidden', topics.length === 0);
      topicsGrid.innerHTML = '';

      topics.forEach((topic) => {
        const count = (topic.sentences || []).length;
        const savedIdx = count > 0 ? Math.min(Math.max(0, Number(progressMap[topic.id]) || 0), count - 1) : 0;

        const card = document.createElement('div'); card.className = 'topic-card';
        const open = document.createElement('button'); open.type = 'button'; open.className = 'topic-open font-arabic';
        open.textContent = topic.title;
        open.addEventListener('click', () => openTopic(topic, savedIdx));

        const del = document.createElement('button'); del.type = 'button'; del.className = 'topic-del'; del.title = 'حذف موضوع'; del.textContent = '✕';
        del.addEventListener('click', () => {
          topics = topics.filter((t) => String(t.id) !== String(topic.id));
          bookmarks = bookmarks.filter((b) => String(b.topicId) !== String(topic.id));
          delete progressMap[topic.id];
          saveTopics(); saveBookmarks();
          try { localStorage.setItem(PROG_KEY, JSON.stringify(progressMap)); } catch (e) {}
          renderMenu();
        });

        card.appendChild(open); card.appendChild(del); topicsGrid.appendChild(card);
      });
      renderBookmarksPanel();
    }

    function fitSentence() {
      const maxWidth = Math.max(180, studyStage.clientWidth - 44);
      let lo = 15, hi = studyStage.clientWidth >= 900 ? 60 : (studyStage.clientWidth >= 600 ? 48 : 36), best = 15;
      while (lo <= hi) {
        const mid = Math.floor((lo + hi) / 2);
        sentenceRow.style.fontSize = mid + 'px';
        if (sentenceRow.scrollWidth <= maxWidth) { best = mid; lo = mid + 1; } else { hi = mid - 1; }
      }
      sentenceRow.style.fontSize = best + 'px';
    }

    function expandR(r, m) { return { left: r.left - m, top: r.top - m, right: r.right + m, bottom: r.bottom + m }; }
    function rHits(a, b) { return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top; }
    function segHitsR(p1, p2, rect, pad) {
      const r = expandR(rect, pad);
      return !(Math.max(p1[0], p2[0]) <= r.left || Math.min(p1[0], p2[0]) >= r.right || Math.max(p1[1], p2[1]) <= r.top || Math.min(p1[1], p2[1]) >= r.bottom);
    }
    function verifyLayout(items, vp, forb) {
      for (let i = 0; i < items.length; i++) {
        const a = items[i];
        if (a.rect.left < vp.left - 0.5 || a.rect.right > vp.right + 0.5 || a.rect.top < vp.top - 0.5 || a.rect.bottom > vp.bottom + 0.5) return false;
        if (rHits(a.rect, forb)) return false;
        for (let j = i + 1; j < items.length; j++) if (rHits(expandR(a.rect, 4), expandR(items[j].rect, 4))) return false;
        for (let j = 0; j < items.length; j++) for (let s = 1; s < items[j].pts.length; s++) if (segHitsR(items[j].pts[s - 1], items[j].pts[s], a.rect, 3)) return false;
      }
      return true;
    }

    function drawCallouts() {
      elbowSvg.innerHTML = ''; labelsLayer.innerHTML = '';
      if (selectedWordIdx === null || !currentTopic) { elbowSvg.classList.add('hidden'); labelsLayer.classList.add('hidden'); return; }
      const wData = currentTopic.sentences[sentenceIndex].words[selectedWordIdx];
      const targetBtn = sentenceRow.querySelectorAll('.word-btn')[selectedWordIdx];
      if (!targetBtn || !wData) return;

      elbowSvg.classList.remove('hidden'); labelsLayer.classList.remove('hidden');
      const sRect = studyStage.getBoundingClientRect(), wDom = targetBtn.getBoundingClientRect(), rDom = sentenceRow.getBoundingClientRect();
      const W = sRect.width, H = sRect.height;
      if (W < 100 || H < 100) return;
      elbowSvg.setAttribute('width', String(W)); elbowSvg.setAttribute('height', String(H)); elbowSvg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);

      const wordRect = { left: wDom.left - sRect.left, top: wDom.top - sRect.top, right: wDom.right - sRect.left, bottom: wDom.bottom - sRect.top };
      const sentenceRect = { left: rDom.left - sRect.left, top: Math.min(rDom.top - sRect.top, wordRect.top), right: rDom.right - sRect.left, bottom: Math.max(rDom.bottom - sRect.top, wordRect.bottom) };
      const aB = (wData.arrows && wData.arrows.b) || { label: ARROW_META.b.label, value: '' };
      const aR = (wData.arrows && wData.arrows.r) || { label: ARROW_META.r.label, value: '' };
      const aG = (wData.arrows && wData.arrows.g) || { label: ARROW_META.g.label, value: '' };
      const specs = {
        blue: { key: 'blue', color: ARROW_META.b.color, text: ARROW_META.b.text, primary: aB.label || ARROW_META.b.label, sub: aB.value || MISSING_TEXT, delay: 0 },
        green: { key: 'green', color: ARROW_META.g.color, text: ARROW_META.g.text, primary: aG.label || ARROW_META.g.label, sub: aG.value || MISSING_TEXT, delay: 110 },
        red: { key: 'red', color: ARROW_META.r.color, text: ARROW_META.r.text, primary: aR.label || ARROW_META.r.label, sub: aR.value || MISSING_TEXT, delay: 220 }
      };

      const measWrap = document.createElement('div');
      measWrap.style.cssText = 'position:fixed;top:-9999px;left:0;visibility:hidden;pointer-events:none;z-index:-1;';
      const measNodes = {};
      ['blue', 'green', 'red'].forEach((k) => {
        const sp = specs[k], box = document.createElement('div');
        box.style.cssText = 'display:inline-flex;flex-direction:column;gap:2px;text-align:right;';
        const p = document.createElement('span'); p.className = 'callout-primary'; p.textContent = sp.primary; box.appendChild(p);
        let sub = null; if (sp.sub) { sub = document.createElement('span'); sub.className = 'callout-sub'; sub.textContent = sp.sub; box.appendChild(sub); }
        measWrap.appendChild(box); measNodes[k] = { box, p, sub };
      });
      document.body.appendChild(measWrap);

      const measure = (k, maxW, compact) => {
        const n = measNodes[k]; n.box.style.maxWidth = Math.max(80, Math.floor(maxW)) + 'px';
        n.p.style.fontSize = compact ? '11px' : (W < 640 ? '12.5px' : '14.5px');
        n.p.style.lineHeight = compact ? '1.3' : '1.38';
        if (n.sub) { n.sub.style.fontSize = compact ? '10px' : (W < 640 ? '11px' : '12.2px'); n.sub.style.lineHeight = compact ? '1.25' : '1.35'; }
        const r = n.box.getBoundingClientRect();
        return { width: Math.ceil(r.width) + 2, height: Math.ceil(r.height) + 2 };
      };
      const pack = (sp, pts, rect, maxW, compact, align) => ({ key: sp.key, color: sp.color, text: sp.text, primary: sp.primary, sub: sp.sub, delay: sp.delay, pts, rect, maxW, compact, align });

      const buildFairCols = (compact, vr) => {
        const pad = W < 460 ? 10 : 16, colGap = W < 460 ? 12 : 20, colW = Math.floor((W - pad * 2 - colGap * 2) / 3);
        if (colW < 92) return null;
        const sB = measure('blue', colW, compact), sG = measure('green', colW, compact), sR = measure('red', colW, compact);
        const maxH = Math.max(sB.height, sG.height, sR.height), chTop = sentenceRect.top - 26, freeH = chTop - pad;
        if (freeH < maxH + 14) return null;
        const bandC = Math.max(pad, Math.min(chTop - maxH - 12, pad + (freeH - maxH) * vr)) + maxH / 2;
        const bRect = { left: W - pad - sB.width, right: W - pad, top: bandC - sB.height / 2, bottom: bandC + sB.height / 2 };
        const gRect = { left: W / 2 - sG.width / 2, right: W / 2 + sG.width / 2, top: bandC - sG.height / 2, bottom: bandC + sG.height / 2 };
        const rRect = { left: pad, right: pad + sR.width, top: bandC - sR.height / 2, bottom: bandC + sR.height / 2 };
        const ax = (wordRect.left + wordRect.right) / 2;
        const mkT = (rc) => { const cx = (rc.left + rc.right) / 2; return Math.abs(cx - ax) >= 16 ? cx : (ax <= W / 2 ? Math.min(rc.right - 6, ax + 18) : Math.max(rc.left + 6, ax - 18)); };
        const tgts = [{ k: 'blue', rect: bRect, tx: mkT(bRect), align: 'right' }, { k: 'green', rect: gRect, tx: mkT(gRect), align: 'center' }, { k: 'red', rect: rRect, tx: mkT(rRect), align: 'left' }];
        const baseY = sentenceRect.top - 9, chMap = {};
        tgts.slice().sort((a, b) => Math.abs(b.tx - ax) - Math.abs(a.tx - ax)).forEach((t, idx) => { chMap[t.k] = baseY - idx * 7; });
        return tgts.map((t) => { const cy = chMap[t.k], ox = Math.abs(t.tx - ax) < 12 ? (t.tx > ax ? t.tx - 14 : t.tx + 14) : ax; return pack(specs[t.k], [[ox, cy], [t.tx, cy], [t.tx, t.rect.bottom + 4]], t.rect, colW, compact, t.align); });
      };

      const buildStair = (dir, compact, gapY) => {
        const pad = W < 460 ? 10 : 16, rs = W < 420 ? 15 : 18, goR = dir === 'right', axR = (wordRect.left + wordRect.right) / 2;
        const yB = sentenceRect.top - 10, yG = yB - 7, yR = yG - 7;
        const xB = goR ? W - pad - 4 : pad + 4, xG = goR ? xB - rs : xB + rs, xR = goR ? xG - rs : xG + rs;
        const clO = (tx) => goR ? Math.min(axR, tx - 18) : Math.max(axR, tx + 18);
        const maxWB = Math.max(110, W - pad * 2), maxWG = Math.max(110, goR ? xB - 8 - pad : W - pad - (xB + 8)), maxWR = Math.max(110, goR ? xG - 8 - pad : W - pad - (xG + 8));
        const sB = measure('blue', maxWB, compact), sG = measure('green', maxWG, compact), sR = measure('red', maxWR, compact);
        const rBot = yR - (compact ? 12 : 16), rL = Math.max(pad, Math.min(goR ? xR - sR.width + 6 : xR - 6, (goR ? xG - 8 : W - pad) - sR.width));
        const rRect = { left: rL, right: rL + sR.width, top: rBot - sR.height, bottom: rBot };
        const gBot = rRect.top - gapY, gL = Math.max(pad, Math.min(goR ? xG - sG.width + 6 : xG - 6, (goR ? xB - 8 : W - pad) - sG.width));
        const gRect = { left: gL, right: gL + sG.width, top: gBot - sG.height, bottom: gBot };
        const bBot = gRect.top - gapY, bL = Math.max(pad, goR ? W - pad - sB.width : pad);
        const bRect = { left: bL, right: bL + sB.width, top: bBot - sB.height, bottom: bBot };
        const tB = Math.max(bRect.left + 8, Math.min(bRect.right - 6, xB)), tG = Math.max(gRect.left + 8, Math.min(gRect.right - 6, xG)), tR = Math.max(rRect.left + 8, Math.min(rRect.right - 6, xR));
        const al = goR ? 'right' : 'left';
        return [
          pack(specs.blue, [[clO(xB), yB], [tB, yB], [tB, bRect.bottom + 4]], bRect, maxWB, compact, al),
          pack(specs.green, [[clO(xG), yG], [tG, yG], [tG, gRect.bottom + 4]], gRect, maxWG, compact, al),
          pack(specs.red, [[clO(xR), yR], [tR, yR], [tR, rRect.bottom + 4]], rRect, maxWR, compact, al)
        ];
      };

      const scoreLayout = (items, vp, forb) => {
        let mE = Infinity, mS = Infinity, mP = Infinity, mA = Infinity, gL = Infinity, gR = -Infinity, cmp = false;
        items.forEach((a, i) => {
          if (a.compact) cmp = true; gL = Math.min(gL, a.rect.left); gR = Math.max(gR, a.rect.right);
          mE = Math.min(mE, a.rect.left - vp.left, vp.right - a.rect.right, a.rect.top - vp.top, vp.bottom - a.rect.bottom);
          mS = Math.min(mS, forb.top - a.rect.bottom);
          for (let j = i + 1; j < items.length; j++) {
            const b = items[j].rect;
            mP = Math.min(mP, Math.hypot(Math.max(0, Math.max(a.rect.left - b.right, b.left - a.rect.right)), Math.max(0, Math.max(a.rect.top - b.bottom, b.top - a.rect.bottom))));
          }
          items.forEach((o) => { for (let s = 1; s < o.pts.length; s++) {
            const p1 = o.pts[s - 1], p2 = o.pts[s];
            mA = Math.min(mA, Math.hypot(Math.max(0, Math.max(Math.min(p1[0], p2[0]) - a.rect.right, a.rect.left - Math.max(p1[0], p2[0]))), Math.max(0, Math.max(Math.min(p1[1], p2[1]) - a.rect.bottom, a.rect.top - Math.max(p1[1], p2[1])))));
          }});
        });
        const bal = 1 - Math.abs(Math.max(0, gL - vp.left) - Math.max(0, vp.right - gR)) / Math.max(1, W);
        const byK = {}; items.forEach((it) => { byK[it.key] = it; });
        const rtl = byK.blue && byK.green && byK.red && ((byK.blue.rect.left + byK.blue.rect.right) > (byK.green.rect.left + byK.green.rect.right) && (byK.green.rect.left + byK.green.rect.right) > (byK.red.rect.left + byK.red.rect.right)) ? 28 : 10;
        return Math.min(28, Math.max(0, mE)) * 0.9 + Math.min(80, Math.max(0, mS)) * 0.45 + Math.min(48, Math.max(0, mP)) * 0.8 + Math.min(24, Math.max(0, mA)) * 0.6 + bal * 22 + rtl + (cmp ? -18 : 24);
      };

      const pad = W < 460 ? 10 : 14;
      const vp = { left: pad - 2, top: 4, right: W - pad + 2, bottom: Math.max(40, sentenceRect.top - 2) };
      const forb = { left: 0, top: sentenceRect.top - 4, right: W, bottom: H };
      const ax = (wordRect.left + wordRect.right) / 2, pref = ax <= W * 0.5 ? 'right' : 'left', alt = pref === 'right' ? 'left' : 'right';
      const cands = [() => buildFairCols(false, 0.42), () => buildFairCols(false, 0.16), () => buildFairCols(false, 0.68), () => buildFairCols(true, 0.35), () => buildStair(pref, false, 18), () => buildStair(alt, false, 18), () => buildStair(pref, false, 11), () => buildStair(pref, true, 10), () => buildStair(alt, true, 10)];

      let best = null, bestSc = -Infinity, fb = null;
      cands.forEach((fn) => {
        const res = fn(); if (!res) return; if (!fb) fb = res;
        if (!verifyLayout(res, vp, forb)) return;
        const sc = scoreLayout(res, vp, forb); if (sc > bestSc) { bestSc = sc; best = res; }
      });
      document.body.removeChild(measWrap);

      const svgNS = 'http://www.w3.org/2000/svg';
      (best || fb || []).forEach((it) => {
        const dot = document.createElementNS(svgNS, 'circle');
        dot.setAttribute('cx', String(it.pts[0][0])); dot.setAttribute('cy', String(it.pts[0][1])); dot.setAttribute('r', '2.1'); dot.setAttribute('fill', it.color);
        dot.setAttribute('class', 'elbow-tip'); dot.style.animationDelay = it.delay + 'ms'; elbowSvg.appendChild(dot);

        const len = polyLen(it.pts), path = document.createElementNS(svgNS, 'path');
        path.setAttribute('d', toD(it.pts)); path.setAttribute('fill', 'none'); path.setAttribute('stroke', it.color); path.setAttribute('stroke-width', '1.2');
        path.setAttribute('stroke-linecap', 'round'); path.setAttribute('stroke-linejoin', 'round'); path.setAttribute('stroke-dasharray', String(len));
        path.setAttribute('class', 'elbow-path'); path.style.setProperty('--len', String(len)); path.style.animationDelay = it.delay + 'ms'; elbowSvg.appendChild(path);

        const tip = document.createElementNS(svgNS, 'path');
        tip.setAttribute('d', tipD(it.pts[it.pts.length - 2], it.pts[it.pts.length - 1], 5)); tip.setAttribute('fill', 'none'); tip.setAttribute('stroke', it.color); tip.setAttribute('stroke-width', '1.2');
        tip.setAttribute('stroke-linecap', 'round'); tip.setAttribute('stroke-linejoin', 'round'); tip.setAttribute('class', 'elbow-tip'); tip.style.animationDelay = (it.delay + 320) + 'ms'; elbowSvg.appendChild(tip);

        const lbl = document.createElement('div'); lbl.className = 'callout-item';
        lbl.style.top = it.rect.top + 'px'; lbl.style.left = it.rect.left + 'px'; lbl.style.maxWidth = it.maxW + 'px'; lbl.style.textAlign = it.align; lbl.style.animationDelay = (it.delay + 280) + 'ms';
        const p = document.createElement('span'); p.className = 'callout-primary'; p.style.color = it.text;
        p.style.fontSize = it.compact ? '11px' : (W < 640 ? '12.5px' : '14.5px'); p.style.lineHeight = it.compact ? '1.3' : '1.38'; p.textContent = it.primary; lbl.appendChild(p);
        if (it.sub) { const s = document.createElement('span'); s.className = 'callout-sub'; s.style.color = it.color; s.style.fontSize = it.compact ? '10px' : (W < 640 ? '11px' : '12.2px'); s.style.lineHeight = it.compact ? '1.25' : '1.35'; s.textContent = it.sub; lbl.appendChild(s); }
        labelsLayer.appendChild(lbl);
      });
    }

    function recalcAll() { fitSentence(); drawCallouts(); }

    function updateBookmarkButton() {
      if (!currentTopic || !currentTopic.sentences.length) return;
      const active = isBookmarked(currentTopic.id, sentenceIndex);
      btnBookmark.classList.toggle('active', active);
      const path = btnBookmark.querySelector('path'); if (path) path.setAttribute('fill', active ? '#d97706' : 'none');
    }

    function openTopic(topic, sIdx) {
      currentTopic = topic;
      const len = (topic.sentences || []).length;
      sentenceIndex = Math.max(0, Math.min(sIdx || 0, Math.max(0, len - 1)));
      if (len > 0) saveProgress(topic.id, sentenceIndex);
      selectedWordIdx = null; showMeaning = false;
      menuView.classList.add('hidden'); studyView.classList.remove('hidden');
      renderStudy();
    }

    function goBack() {
      currentTopic = null; selectedWordIdx = null; showMeaning = false;
      studyView.classList.add('hidden'); menuView.classList.remove('hidden');
      renderMenu();
    }

    function renderStudy() {
      if (!currentTopic) return;
      studyTopicAr.textContent = currentTopic.title + (currentTopic.level ? ' · ' + currentTopic.level : '');
      const sentences = currentTopic.sentences || [];
      if (!sentences.length) { goBack(); return; }
      const sentence = sentences[sentenceIndex];
      sentenceCounter.textContent = toFa(sentenceIndex + 1) + ' از ' + toFa(sentences.length);
      fullTranslation.textContent = sentence.meaning;
      const cleanNote = typeof sentence.note === 'string' ? sentence.note.trim() : '';
      sentenceNote.textContent = cleanNote;
      sentenceNote.classList.toggle('hidden', !cleanNote);
      meaningBox.classList.toggle('hidden', !showMeaning);
      btnMeaning.classList.toggle('open', showMeaning);
      btnMeaning.setAttribute('aria-expanded', String(showMeaning));
      btnFirst.disabled = sentenceIndex === 0; btnPrev.disabled = sentenceIndex === 0;
      btnNext.disabled = sentenceIndex >= sentences.length - 1; btnLast.disabled = sentenceIndex >= sentences.length - 1;
      saveProgress(currentTopic.id, sentenceIndex);
      updateBookmarkButton();

      sentenceRow.innerHTML = '';
      sentence.words.forEach((w, idx) => {
        const wText = typeof w.text === 'string' && w.text ? w.text : (w.word || '');
        const btn = document.createElement('button'); btn.type = 'button'; btn.lang = 'ar';
        btn.className = 'word-btn font-arabic' + (selectedWordIdx === idx ? ' selected' : '');
        btn.textContent = selectedWordIdx === idx ? wText : stripDiacritics(wText);
        btn.addEventListener('click', () => { selectedWordIdx = selectedWordIdx === idx ? null : idx; renderStudy(); });
        sentenceRow.appendChild(btn);
      });
      requestAnimationFrame(recalcAll);
    }

    btnToggleGh.addEventListener('click', () => {
      showGh = !showGh; btnToggleGh.classList.toggle('open', showGh); btnToggleGh.setAttribute('aria-expanded', String(showGh));
      ghPanel.classList.toggle('hidden', !showGh);
      if (showGh && ghFiles.length === 0 && !btnGhList.disabled) loadGhList();
    });
    btnEmptyOpenGh.addEventListener('click', () => {
      showGh = true; btnToggleGh.classList.add('open'); btnToggleGh.setAttribute('aria-expanded', 'true');
      ghPanel.classList.remove('hidden');
      if (ghFiles.length === 0 && !btnGhList.disabled) loadGhList();
    });
    btnCloseGh.addEventListener('click', () => { showGh = false; btnToggleGh.classList.remove('open'); btnToggleGh.setAttribute('aria-expanded', 'false'); ghPanel.classList.add('hidden'); });
    ghForm.addEventListener('submit', (e) => { e.preventDefault(); loadGhList(); });

    bmToggleBtn.addEventListener('click', () => { showBmPanel = !showBmPanel; bmToggleBtn.setAttribute('aria-expanded', String(showBmPanel)); bmPanel.classList.toggle('hidden', !showBmPanel); });
    bmCloseBtn.addEventListener('click', () => { showBmPanel = false; bmToggleBtn.setAttribute('aria-expanded', 'false'); bmPanel.classList.add('hidden'); });
    bmTabGrouped.addEventListener('click', () => { bookmarkTab = 'grouped'; renderBookmarksPanel(); });
    bmTabOrder.addEventListener('click', () => { bookmarkTab = 'chronological'; renderBookmarksPanel(); });

    btnBack.addEventListener('click', goBack);
    btnBookmark.addEventListener('click', () => {
      if (!currentTopic) return;
      if (isBookmarked(currentTopic.id, sentenceIndex)) bookmarks = bookmarks.filter((b) => !(String(b.topicId) === String(currentTopic.id) && b.sentenceIndex === sentenceIndex));
      else bookmarks.push({ topicId: String(currentTopic.id), sentenceIndex });
      saveBookmarks(); updateBookmarkButton();
    });
    btnMeaning.addEventListener('click', () => {
      showMeaning = !showMeaning; meaningBox.classList.toggle('hidden', !showMeaning);
      btnMeaning.classList.toggle('open', showMeaning); btnMeaning.setAttribute('aria-expanded', String(showMeaning));
      requestAnimationFrame(recalcAll);
    });
    btnFirst.addEventListener('click', () => { if (sentenceIndex <= 0) return; sentenceIndex = 0; selectedWordIdx = null; showMeaning = false; renderStudy(); });
    btnPrev.addEventListener('click', () => { if (sentenceIndex <= 0) return; sentenceIndex -= 1; selectedWordIdx = null; showMeaning = false; renderStudy(); });
    btnNext.addEventListener('click', () => { if (!currentTopic || sentenceIndex >= currentTopic.sentences.length - 1) return; sentenceIndex += 1; selectedWordIdx = null; showMeaning = false; renderStudy(); });
    btnLast.addEventListener('click', () => { if (!currentTopic || sentenceIndex >= currentTopic.sentences.length - 1) return; sentenceIndex = currentTopic.sentences.length - 1; selectedWordIdx = null; showMeaning = false; renderStudy(); });

    window.addEventListener('resize', recalcAll);
    window.addEventListener('orientationchange', recalcAll);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(recalcAll);
    document.addEventListener('keydown', (e) => {
      if (!currentTopic) return;
      if (e.key === 'Escape') { if (selectedWordIdx !== null) { selectedWordIdx = null; renderStudy(); } else goBack(); }
      else if (e.key === 'ArrowRight' && sentenceIndex > 0) { sentenceIndex -= 1; selectedWordIdx = null; showMeaning = false; renderStudy(); }
      else if (e.key === 'ArrowLeft' && sentenceIndex < currentTopic.sentences.length - 1) { sentenceIndex += 1; selectedWordIdx = null; showMeaning = false; renderStudy(); }
    });

    // مدیریت فونت سفارشی (.otf / .ttf) با ذخیره در IndexedDB و بازگشت به پیش‌فرض
    const FONT_DEFAULT_STACK = '"Noto Naskh Arabic", "Traditional Arabic", "Times New Roman", serif';
    const FONT_DB = 'ansah_custom_font_v1';
    const FONT_STORE = 'fonts';
    const FONT_KEY = 'active_arabic_font';
    let userFontFace = null;
    let userFontName = null;

    const btnMenuFont = document.getElementById('btn-menu-font');
    const btnStudyFont = document.getElementById('btn-study-font');
    const fontPopover = document.getElementById('font-popover');
    const btnFontClose = document.getElementById('btn-font-close');
    const fontPopActive = document.getElementById('font-pop-active');
    const fontInput = document.getElementById('custom-font-input');
    const btnFontUpload = document.getElementById('btn-font-upload');
    const btnFontReset = document.getElementById('btn-font-reset');
    const fontPopErr = document.getElementById('font-pop-err');

    function updateFontUi() {
      fontPopActive.textContent = 'فعال: ' + (userFontName || 'پیش‌فرض (نسخ روزنامه‌ای)');
      btnFontReset.disabled = !userFontName;
    }
    function setFontErr(msg) {
      fontPopErr.textContent = msg || '';
      fontPopErr.classList.toggle('hidden', !msg);
    }
    function openFontDb() {
      return new Promise((resolve, reject) => {
        if (typeof indexedDB === 'undefined') return reject(new Error('no idb'));
        const req = indexedDB.open(FONT_DB, 1);
        req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains(FONT_STORE)) req.result.createObjectStore(FONT_STORE); };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    }
    async function saveFontDb(name, buffer) {
      try {
        const db = await openFontDb();
        await new Promise((res) => { const tx = db.transaction(FONT_STORE, 'readwrite'); tx.objectStore(FONT_STORE).put({ name, buffer }, FONT_KEY); tx.oncomplete = () => { db.close(); res(); }; tx.onerror = () => { db.close(); res(); }; });
      } catch (e) {}
    }
    async function clearFontDb() {
      try {
        const db = await openFontDb();
        await new Promise((res) => { const tx = db.transaction(FONT_STORE, 'readwrite'); tx.objectStore(FONT_STORE).delete(FONT_KEY); tx.oncomplete = () => { db.close(); res(); }; tx.onerror = () => { db.close(); res(); }; });
      } catch (e) {}
    }
    async function applyFontBuffer(buffer) {
      const face = new FontFace('AnsahUserArabic', buffer.slice(0));
      const loaded = await face.load();
      if (userFontFace) { try { document.fonts.delete(userFontFace); } catch (e) {} }
      document.fonts.add(loaded);
      userFontFace = loaded;
      document.documentElement.style.setProperty('--font-arabic-active', '"AnsahUserArabic", ' + FONT_DEFAULT_STACK);
    }
    function toggleFontPopover(show) {
      const next = typeof show === 'boolean' ? show : fontPopover.classList.contains('hidden');
      fontPopover.classList.toggle('hidden', !next);
      btnMenuFont.setAttribute('aria-expanded', String(next));
      btnStudyFont.setAttribute('aria-expanded', String(next));
      if (next) setFontErr('');
    }
    btnMenuFont.addEventListener('click', (e) => { e.stopPropagation(); toggleFontPopover(); });
    btnStudyFont.addEventListener('click', (e) => { e.stopPropagation(); toggleFontPopover(); });
    btnFontClose.addEventListener('click', () => toggleFontPopover(false));
    document.addEventListener('click', (e) => { if (!fontPopover.classList.contains('hidden') && !fontPopover.contains(e.target) && e.target !== btnMenuFont && e.target !== btnStudyFont) toggleFontPopover(false); });
    btnFontUpload.addEventListener('click', () => fontInput.click());
    fontInput.addEventListener('change', async () => {
      const file = fontInput.files && fontInput.files[0]; fontInput.value = '';
      if (!file) return;
      if (!/\\.(otf|ttf)$/i.test(file.name || '')) { setFontErr('فقط فایل‌های .otf یا .ttf مجاز هستند.'); return; }
      try {
        const buf = await file.arrayBuffer();
        if (!buf || buf.byteLength < 64) { setFontErr('فایل فونت خالی یا خراب است.'); return; }
        await applyFontBuffer(buf);
        userFontName = file.name.replace(/\\.(otf|ttf)$/i, '').trim() || 'فونت سفارشی';
        setFontErr(''); updateFontUi(); await saveFontDb(userFontName, buf);
        if (currentTopic) requestAnimationFrame(recalcAll);
      } catch (err) { setFontErr('فایل فونت قابل بارگذاری نیست. از حالت پیش‌فرض استفاده کنید.'); }
    });
    btnFontReset.addEventListener('click', async () => {
      if (userFontFace) { try { document.fonts.delete(userFontFace); } catch (e) {} }
      userFontFace = null; userFontName = null;
      document.documentElement.style.setProperty('--font-arabic-active', FONT_DEFAULT_STACK);
      setFontErr(''); updateFontUi(); await clearFontDb();
      if (currentTopic) requestAnimationFrame(recalcAll);
    });
    (async () => {
      try {
        const db = await openFontDb();
        const rec = await new Promise((res) => { const tx = db.transaction(FONT_STORE, 'readonly'); const rq = tx.objectStore(FONT_STORE).get(FONT_KEY); rq.onsuccess = () => { db.close(); res(rq.result || null); }; rq.onerror = () => { db.close(); res(null); }; });
        if (rec && rec.buffer) { await applyFontBuffer(rec.buffer); userFontName = rec.name || 'فونت سفارشی'; updateFontUi(); if (currentTopic) requestAnimationFrame(recalcAll); }
      } catch (e) {}
    })();

    menuRepoTag.textContent = ghConfig.repo;
    renderMenu();
    // بارگذاری خودکار فهرست فایل‌های JSON هنگام باز شدن برنامه
    loadGhList();
  </script>
</body>
</html>
`;
}

export function downloadStandaloneHtml(): void {
  const html = buildStandaloneHtml();
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'index.html';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
