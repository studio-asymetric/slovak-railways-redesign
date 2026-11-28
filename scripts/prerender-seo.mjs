import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const origin = 'https://railwaydesign.xyz';
const ogImage = `${origin}/other/renders/oldnew%20wide%20grain.jpg`;
const lastmod = '2026-11-28';
const routes = JSON.parse(fs.readFileSync(path.join(root, 'src', 'seo-routes.json'), 'utf8'));

function esc(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;');
}

function jsonLd(routePath, meta) {
  const url = `${origin}${routePath === '/' ? '/' : routePath}`;
  const crumbs = [
    { '@type': 'ListItem', position: 1, name: 'Slovak Railways Redesign', item: `${origin}/` },
  ];
  if (routePath !== '/') {
    crumbs.push({ '@type': 'ListItem', position: 2, name: meta.title, item: url });
  }
  const graph = [
    {
      '@type': 'BreadcrumbList',
      itemListElement: crumbs,
    },
  ];
  if (routePath === '/') {
    graph.unshift(
      {
        '@type': 'WebSite',
        name: 'Slovak Railways Redesign',
        url: `${origin}/`,
      },
      {
        '@type': 'CreativeWork',
        name: 'Slovak Railways Redesign',
        url: `${origin}/`,
        author: { '@type': 'Person', name: 'Dalibor Itze', url: 'https://byitze.com/' },
        award: 'Best in Design 2025, Zlin Design Week',
        description: meta.description,
      },
    );
  }
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph });
}

function apply(html, routePath, meta) {
  const url = `${origin}${routePath === '/' ? '/' : routePath}`;
  let out = html;
  out = out.replace(/<title>[^<]*<\/title>/, `<title>${esc(meta.title)}</title>`);
  out = out.replace(
    /<meta name="description" content="[^"]*"/,
    `<meta name="description" content="${esc(meta.description)}"`,
  );
  out = out.replace(
    /<meta property="og:title" content="[^"]*"/,
    `<meta property="og:title" content="${esc(meta.title)}"`,
  );
  out = out.replace(
    /<meta property="og:description" content="[^"]*"/,
    `<meta property="og:description" content="${esc(meta.description)}"`,
  );
  out = out.replace(
    /<meta property="og:url" content="[^"]*"/,
    `<meta property="og:url" content="${url}"`,
  );
  out = out.replace(
    /<meta name="twitter:title" content="[^"]*"/,
    `<meta name="twitter:title" content="${esc(meta.title)}"`,
  );
  out = out.replace(
    /<meta name="twitter:description" content="[^"]*"/,
    `<meta name="twitter:description" content="${esc(meta.description)}"`,
  );
  if (meta.index) {
    out = out.replace(
      /<link rel="canonical" href="[^"]*"\s*\/?>/,
      `<link rel="canonical" href="${url}" />`,
    );
  } else {
    out = out.replace(/\s*<link rel="canonical" href="[^"]*"\s*\/?>/, '');
    out = out.replace('</head>', '    <meta name="robots" content="noindex, follow" />\n  </head>');
  }
  if (!out.includes('property="og:image"')) {
    out = out.replace('</head>', `    <meta property="og:image" content="${ogImage}" />\n  </head>`);
  }
  out = out.replace(
    '</head>',
    `    <script type="application/ld+json">${jsonLd(routePath, meta)}</script>\n  </head>`,
  );
  if (routePath === '/read') {
    out = out.replace(
      '<h1 class="intro-page-title"><span class="en">Slovak Railways Redesign</span><span class="sk">Redizajn železníc Slovensko</span></h1>',
      '<h1 class="intro-page-title"><span class="en">The thesis</span><span class="sk">Bakalárska práca</span></h1>',
    );
  } else if (routePath !== '/') {
    out = out.replace(
      '<h1 class="intro-page-title">',
      '<p class="intro-page-title">',
    );
    out = out.replace(
      '</h1>\n              <p class="intro-eyebrow">',
      '</p>\n              <p class="intro-eyebrow">',
    );
  }
  if (meta.file && meta.articleId) {
    const body = fs.readFileSync(path.join(root, 'public', meta.file), 'utf8');
    const empty = `<article id="${meta.articleId}"></article>`;
    if (!out.includes(empty)) {
      throw new Error(`Missing ${empty}`);
    }
    out = out.replace(empty, `<article id="${meta.articleId}">\n${body}\n</article>`);
  }
  return out;
}

const shell = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');

const lengthErrors = [];
for (const [routePath, meta] of Object.entries(routes)) {
  const titleLen = [...meta.title].length;
  const descLen = [...meta.description].length;
  console.log(`${routePath} title ${titleLen} description ${descLen}`);
  if (titleLen > 60) lengthErrors.push(`Title too long (${titleLen}): ${meta.title}`);
  if (descLen < 140 || descLen > 155) lengthErrors.push(`Description length ${descLen} for ${routePath}`);
  const html = apply(shell, routePath, meta);
  if (routePath === '/') {
    fs.writeFileSync(path.join(dist, 'index.html'), html);
  } else {
    const dir = path.join(dist, routePath.slice(1));
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), html);
  }
}
if (lengthErrors.length) {
  throw new Error(lengthErrors.join('\n'));
}

const indexable = Object.entries(routes).filter(([, meta]) => meta.index);
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${indexable.map(([routePath]) => `  <url>
    <loc>${origin}${routePath === '/' ? '/' : routePath}</loc>
    <lastmod>${lastmod}</lastmod>
  </url>`).join('\n')}
</urlset>
`;
fs.writeFileSync(path.join(dist, 'sitemap.xml'), sitemap);
fs.writeFileSync(path.join(root, 'public', 'sitemap.xml'), sitemap);

const notFound = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Page not found — Slovak Railways Redesign</title>
  <meta name="robots" content="noindex" />
  <style>
    body { margin: 0; background: #141414; color: #fff; font-family: system-ui, sans-serif; }
    main { max-width: 40rem; margin: 0 auto; padding: 4rem 1.5rem; }
    a { color: #fff; }
    ul { padding-left: 1.1rem; line-height: 1.7; }
  </style>
</head>
<body>
  <main>
    <h1>Page not found</h1>
    <p>This address is not part of Slovak Railways Redesign.</p>
    <ul>
      <li><a href="/">Home</a></li>
      <li><a href="/read">Read the thesis</a></li>
      <li><a href="/new_visual">New liveries</a></li>
      <li><a href="/history">History</a></li>
      <li><a href="/navigation_design">Wayfinding</a></li>
      <li><a href="/abroad">Abroad</a></li>
      <li><a href="/sources">Sources</a></li>
    </ul>
  </main>
</body>
</html>
`;
fs.writeFileSync(path.join(dist, '404.html'), notFound);
console.log(`Prerendered ${Object.keys(routes).length} routes, sitemap has ${indexable.length} URLs.`);
