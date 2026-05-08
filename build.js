#!/usr/bin/env node
/**
 * Portfolio Assembly Script
 * Reads all *-demo.html files, extracts CSS/HTML/JS from each,
 * deduplicates design tokens, and writes a single index.html.
 */
const fs = require('fs');
const path = require('path');

const DIR = __dirname;

// Read a demo file and extract its parts
function extractParts(filename) {
    const content = fs.readFileSync(path.join(DIR, filename), 'utf-8');
    
    // Extract CSS (between <style> and </style>)
    const cssMatches = [...content.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)];
    const css = cssMatches.map(m => m[1]).join('\n');
    
    // Extract body HTML (between <body> and </body>), excluding <script>
    const bodyMatch = content.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
    let html = bodyMatch ? bodyMatch[1] : '';
    // Remove script blocks from HTML
    html = html.replace(/<script[\s\S]*?<\/script>/gi, '');
    // Remove scroll spacers and test divs
    html = html.replace(/<div[^>]*style="height:\s*\d+vh[^"]*"[^>]*>[\s\S]*?<\/div>\s*(?=\n\s*<(?:section|footer|div class="cursor))/gi, '');
    // Remove remaining spacer divs
    html = html.replace(/\n\s*<div style="height: (?:55|65|40|30)vh[^"]*">[\s\S]*?<\/div>/g, '');
    
    // Extract JS (between <script> and </script>)
    const jsMatches = [...content.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)];
    const js = jsMatches.map(m => m[1]).join('\n');
    
    return { css, html, js };
}

// Remove duplicate :root, reset, and body rules from CSS
function cleanCSS(css) {
    // Remove :root blocks (already declared globally)
    css = css.replace(/\s*:root\s*\{[\s\S]*?\}/g, '');
    // Remove reset blocks
    css = css.replace(/\s*\*[\s\S]*?box-sizing[\s\S]*?\}/g, '');
    css = css.replace(/\s*\*,\s*\*::before,\s*\*::after\s*\{[\s\S]*?\}/g, '');
    // Remove body blocks
    css = css.replace(/\s*body\s*\{[\s\S]*?\}/g, '');
    // Remove duplicate a resets
    css = css.replace(/\s*a\s*\{[\s\S]*?text-decoration:\s*none[\s\S]*?\}/g, '');
    // Remove DESIGN TOKENS comments
    css = css.replace(/\/\*\s*={10,}[\s\S]*?DESIGN TOKENS[\s\S]*?={10,}\s*\*\//g, '');
    css = css.replace(/\/\*\s*={10,}[\s\S]*?RESET & BASE[\s\S]*?={10,}\s*\*\//g, '');
    return css;
}

// Fix ID collisions by prefixing section-specific IDs
function fixIDs(html, js, prefix) {
    if (prefix === 'projects') {
        // Projects uses 'section-header' -> 'projects-header'
        html = html.replace(/id="section-header"/g, `id="${prefix}-header"`);
        js = js.replace(/getElementById\('section-header'\)/g, `getElementById('${prefix}-header')`);
        js = js.replace(/el\.id === 'section-header'/g, `el.id === '${prefix}-header'`);
    }
    if (prefix === 'skills') {
        html = html.replace(/id="section-header"/g, `id="${prefix}-header"`);
        js = js.replace(/getElementById\('section-header'\)/g, `getElementById('${prefix}-header')`);
        js = js.replace(/id === 'section-header'/g, `id === '${prefix}-header'`);
    }
    if (prefix === 'experience') {
        html = html.replace(/id="section-header"/g, `id="${prefix}-header"`);
        js = js.replace(/getElementById\('section-header'\)/g, `getElementById('${prefix}-header')`);
        js = js.replace(/el\.id === 'section-header'/g, `el.id === '${prefix}-header'`);
        // Also fix generic 'header' variable name conflict
        js = js.replace(/const header = /g, 'const expHeader = ');
        js = js.replace(/observer\.observe\(header\)/g, `observer.observe(expHeader)`);
    }
    if (prefix === 'testimonials') {
        html = html.replace(/id="section-header"/g, `id="${prefix}-header"`);
        js = js.replace(/getElementById\('section-header'\)/g, `getElementById('${prefix}-header')`);
        js = js.replace(/entry\.target\.id === 'section-header'/g, `entry.target.id === '${prefix}-header'`);
    }
    return { html, js };
}

if (require.main === module) {
// ========================================
// MAIN ASSEMBLY
// ========================================
const sections = [
    { file: 'navbar-demo.html',        prefix: 'navbar' },
    { file: 'hero-demo.html',          prefix: 'hero' },
    // about-demo.html doesn't exist in this workspace
    { file: 'skills-demo.html',        prefix: 'skills' },
    { file: 'projects-demo.html',      prefix: 'projects' },
    { file: 'experience-demo.html',    prefix: 'experience' },
    { file: 'testimonials-demo.html',  prefix: 'testimonials' },
    { file: 'contact-demo.html',       prefix: 'contact' },
    { file: 'footer-demo.html',        prefix: 'footer' },
    { file: 'cursor-polish-demo.html', prefix: 'cursor' },
];

let allCSS = '';
let allHTML = '';
let allJS = '';

for (const sec of sections) {
    if (!fs.existsSync(path.join(DIR, sec.file))) {
        console.warn(`⚠ Skipping ${sec.file} (not found)`);
        continue;
    }
    console.log(`✓ Processing ${sec.file}`);
    
    let { css, html, js } = extractParts(sec.file);
    
    // Clean duplicate declarations from CSS
    css = cleanCSS(css);
    
    // Fix ID collisions
    const fixed = fixIDs(html, js, sec.prefix);
    html = fixed.html;
    js = fixed.js;
    
    // For cursor-polish, only take the global CSS and JS, not demo content
    if (sec.prefix === 'cursor') {
        // Only keep cursor/progress/transition CSS, not demo styles
        const globalStyleMatch = css.match(/(\/\*\s*={5,}[\s\S]*?SELECTION STYLE[\s\S]*?pointer: coarse\)[\s\S]*?\}[\s\S]*?\})/);
        if (globalStyleMatch) css = globalStyleMatch[1];
        
        // Only inject the cursor HTML elements, not demo content
        html = `
    <!-- Global cursor elements -->
    <div class="cursor-dot" id="cursor-dot"></div>
    <div class="cursor-ring" id="cursor-ring"></div>
    <div class="scroll-progress" id="scroll-progress"></div>
    <div class="page-transition-bar" id="page-transition-bar"></div>`;
    }
    
    // For footer, extract just the scroll-to-top button separately
    if (sec.prefix === 'footer') {
        // Move scroll-top button outside footer for proper fixed positioning
        html = html.replace(/<button class="scroll-top"[\s\S]*?<\/button>/, '');
    }
    
    // For navbar, update links to match section IDs
    if (sec.prefix === 'navbar') {
        html = html.replace(/#process/g, '#skills');
        html = html.replace(/#about/g, '#experience');
        // Update mobile links too
    }
    
    allCSS += `\n/* ============ ${sec.prefix.toUpperCase()} ============ */\n${css}\n`;
    
    if (sec.prefix !== 'cursor') {
        allHTML += `\n${html.trim()}\n`;
    }
    
    if (js.trim()) {
        allJS += `\n    // ============ ${sec.prefix.toUpperCase()} JS ============\n${js}\n`;
    }
}

// Get cursor HTML (prepend to body)
const cursorParts = extractParts('cursor-polish-demo.html');
const cursorHTML = `
    <!-- Global: Custom Cursor + Progress Bar -->
    <div class="cursor-dot" id="cursor-dot"></div>
    <div class="cursor-ring" id="cursor-ring"></div>
    <div class="scroll-progress" id="scroll-progress"></div>
    <div class="page-transition-bar" id="page-transition-bar"></div>
`;

// Build final HTML
const finalHTML = `<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Arham Saghir — ML & GenAI Developer</title>
    <meta name="description" content="Portfolio of Arham Saghir — ML Engineer, GenAI Developer, building intelligent systems that think, generate, and scale.">

    <!-- Google Fonts -->
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;1,9..40,300&family=JetBrains+Mono:wght@400&family=Syne:wght@400;500;600;700;800&display=swap" rel="stylesheet">

    <style>
        /* ==============================================
           DESIGN TOKENS (single declaration)
        ============================================== */
        :root {
            --bg: #0C0C10;
            --bg-card: #141418;
            --bg-hover: #1C1C22;
            --text-primary: #E8E6DF;
            --text-muted: #7A7872;
            --text-faint: #3E3D3A;
            --accent: #C8FF57;
            --accent-dim: rgba(200, 255, 87, 0.12);
            --border: rgba(232, 230, 223, 0.07);
            --ease-entrance: cubic-bezier(0.16, 1, 0.3, 1);
            --ease-exit: cubic-bezier(0.7, 0, 0.84, 0);
            --ease-float: cubic-bezier(0.45, 0, 0.55, 1);
            --scroll-y: 0;
        }

        /* ==============================================
           GLOBAL RESET & BASE
        ============================================== */
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

        html { scroll-behavior: smooth; }

        body {
            background-color: var(--bg);
            color: var(--text-primary);
            font-family: 'DM Sans', sans-serif;
            overflow-x: hidden;
            -webkit-font-smoothing: antialiased;
            -moz-osx-font-smoothing: grayscale;
        }

        a { text-decoration: none; color: inherit; }

        ::selection { background: rgba(200, 255, 87, 0.25); color: var(--text-primary); }
        ::-moz-selection { background: rgba(200, 255, 87, 0.25); color: var(--text-primary); }
        :focus-visible { outline: 1.5px solid var(--accent); outline-offset: 3px; }

        /* Hide default cursor on desktop */
        @media (pointer: fine) {
            body, a, button, [role="button"], input, textarea, select, label { cursor: none !important; }
        }

        /* ==============================================
           GLOBAL: CUSTOM CURSOR
        ============================================== */
        .cursor-dot {
            position: fixed; top: 0; left: 0;
            width: 8px; height: 8px; border-radius: 50%;
            background: var(--accent);
            pointer-events: none; z-index: 9999;
            transform: translate(-50%, -50%);
            transition: transform 0.2s ease, opacity 0.2s ease;
            will-change: top, left;
        }
        .cursor-dot.hovering { transform: translate(-50%, -50%) scale(0); }

        .cursor-ring {
            position: fixed; top: 0; left: 0;
            width: 32px; height: 32px; border-radius: 50%;
            border: 1px solid rgba(200, 255, 87, 0.5);
            pointer-events: none; z-index: 9998;
            transform: translate(-50%, -50%);
            transition: transform 0.2s ease, opacity 0.2s ease;
            will-change: top, left;
        }
        .cursor-ring.hovering { transform: translate(-50%, -50%) scale(2.5); opacity: 0.5; }

        .scroll-progress {
            position: fixed; top: 0; left: 0;
            height: 2px; width: 0%;
            background: var(--accent);
            z-index: 10001; pointer-events: none;
        }

        .page-transition-bar {
            position: fixed; top: 0; left: 0;
            height: 1px; width: 0%;
            background: var(--accent);
            z-index: 10000; pointer-events: none;
        }
        .page-transition-bar.sweeping { animation: barSweep 0.4s var(--ease-entrance) forwards; }
        .page-transition-bar.fading { opacity: 0; transition: opacity 0.3s ease; }
        @keyframes barSweep { from { width: 0%; } to { width: 100%; } }

        @media (pointer: coarse) { .cursor-dot, .cursor-ring { display: none !important; } }

        /* ==============================================
           SECTION-SPECIFIC STYLES
        ============================================== */
${allCSS}
    </style>
</head>

<body>

    <!-- Global Cursor & Progress Elements -->
    <div class="cursor-dot" id="cursor-dot"></div>
    <div class="cursor-ring" id="cursor-ring"></div>
    <div class="scroll-progress" id="scroll-progress"></div>
    <div class="page-transition-bar" id="page-transition-bar"></div>

${allHTML}

    <!-- Scroll-to-Top Button -->
    <button class="scroll-top" id="scroll-top" aria-label="Scroll to top">↑</button>

    <script>
${allJS}

    // ============ GLOBAL CURSOR JS ============
    (() => {
        'use strict';
        const isTouchDevice = window.matchMedia('(pointer: coarse)').matches;

        if (!isTouchDevice) {
            const dot = document.getElementById('cursor-dot');
            const ring = document.getElementById('cursor-ring');
            let mouseX = -100, mouseY = -100, ringX = -100, ringY = -100;
            const LERP = 0.12;

            document.addEventListener('mousemove', (e) => {
                mouseX = e.clientX; mouseY = e.clientY;
                dot.style.left = mouseX + 'px'; dot.style.top = mouseY + 'px';
            });

            function animateRing() {
                ringX += (mouseX - ringX) * LERP;
                ringY += (mouseY - ringY) * LERP;
                ring.style.left = ringX + 'px'; ring.style.top = ringY + 'px';
                requestAnimationFrame(animateRing);
            }
            requestAnimationFrame(animateRing);

            const hoverTargets = 'a, button, [role="button"], input, textarea, select, label, .project-card, .tool-cell, .nav-link, .mobile-link';
            document.addEventListener('mouseover', (e) => {
                if (e.target.closest(hoverTargets)) { dot.classList.add('hovering'); ring.classList.add('hovering'); }
            });
            document.addEventListener('mouseout', (e) => {
                if (e.target.closest(hoverTargets)) { dot.classList.remove('hovering'); ring.classList.remove('hovering'); }
            });
            document.addEventListener('mouseleave', () => { dot.style.opacity = '0'; ring.style.opacity = '0'; });
            document.addEventListener('mouseenter', () => { dot.style.opacity = '1'; ring.style.opacity = '1'; });
        }

        // Scroll progress bar
        const progressBar = document.getElementById('scroll-progress');
        window.addEventListener('scroll', () => {
            const scrollTop = window.scrollY;
            const docHeight = document.documentElement.scrollHeight - window.innerHeight;
            progressBar.style.width = (docHeight > 0 ? (scrollTop / docHeight) * 100 : 0) + '%';
        }, { passive: true });

        // Page transition bar
        const transitionBar = document.getElementById('page-transition-bar');
        document.addEventListener('click', (e) => {
            const link = e.target.closest('a[href^="#"]');
            if (!link) return;
            transitionBar.classList.remove('sweeping', 'fading');
            transitionBar.style.width = '0%'; transitionBar.style.opacity = '1';
            void transitionBar.offsetWidth;
            transitionBar.classList.add('sweeping');
            setTimeout(() => { transitionBar.classList.add('fading'); }, 400);
            setTimeout(() => { transitionBar.classList.remove('sweeping', 'fading'); transitionBar.style.width = '0%'; }, 700);
        });
    })();
    </script>
</body>

</html>`;

fs.writeFileSync(path.join(DIR, 'index.html'), finalHTML, 'utf-8');
console.log(`\n✅ index.html written (${(finalHTML.length / 1024).toFixed(1)} KB)`);
}

module.exports = { cleanCSS };
