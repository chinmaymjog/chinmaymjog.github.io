// Draws the post cover images (1200x630). One scene per post, built from the post's content.
// Usage: node scripts/covers/generate.js [slug-prefix ...]   (needs Playwright; no arguments = all)
const path = require('path'), fs = require('fs');
const { chromium } = require('playwright');

const rect = (x, y, w, h, f, r = 0, a = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}" ${a}/>`;
const circ = (x, y, r, f, a = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${a}/>`;
const poly = (d, f, a = '') => `<path d="${d}" fill="${f}" ${a}/>`;
const line = (d, s, w = 4, a = '') => `<path d="${d}" fill="none" stroke="${s}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${a}/>`;
const text = (x, y, t, f, z = 20, a = '') => `<text x="${x}" y="${y}" font-size="${z}" fill="${f}" ${a}>${t}</text>`;
const mid = 'text-anchor="middle" font-weight="700"';
const mono = 'font-family="JetBrains Mono, monospace"';
const rot = (deg, x, y, s) => `<g transform="rotate(${deg} ${x} ${y})">${s}</g>`;
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const cloud = (x, y, s, f) => `<g transform="translate(${x} ${y}) scale(${s})">${poly('M30 80a30 30 0 0 1 4-60 42 42 0 0 1 78-6 34 34 0 0 1 20 66z', f)}</g>`;
const gear = (x, y, r, f, bg) => many(8, i => rot(i * 45, x, y, rect(x - 9, y - r - 14, 18, 22, f, 4))) + circ(x, y, r, f) + circ(x, y, r * 0.4, bg);

const covers = {
  // Intro: many sites under one roof
  'building-a-shared-hosting': {
    bg: ['#1b1145', '#3b2a78'], accent: '#ffd166', tag: 'SHARED HOSTING ON AZURE', head: ['Many sites.', 'One roof.'],
    art: () => many(40, i => circ(600 + (i * 137) % 580, 30 + (i * 71) % 230, 1 + i % 3 / 2, '#fff', 'opacity=".6"'))
      + cloud(690, 70, 2.9, '#8ecae6') + text(900, 190, 'AZURE', '#1b1145', 34, mid)
      + rect(700, 290, 400, 340, '#120b30', 8) + many(12, i => { const x = 722 + (i % 3) * 126, y = 315 + Math.floor(i / 3) * 76;
        return rect(x, y, 104, 58, i % 5 === 2 ? '#8ecae6' : '#ffd166', 5) + rect(x, y, 104, 13, '#00000033', 5) + circ(x + 10, y + 7, 3, '#e63946')
          + text(x + 52, y + 42, ['shop', 'blog', 'news', 'docs', 'club', 'cafe', 'gym', 'art', 'travel', 'food', 'pets', 'band'][i], '#1b1145', 16, mid); }),
  },
  // Part 1: blueprint of hub and spoke with a literal front door
  'architecture-of-a-shared': {
    bg: ['#063a6b', '#0a5594'], accent: '#7ff0ff', tag: 'PART 1 · ARCHITECTURE', head: ['Draw the', 'walls first.'],
    art: () => many(30, i => line(`M${i * 40} 0V630`, '#ffffff14', 1) + line(`M0 ${i * 40}H1200`, '#ffffff14', 1))
      + [[640, 190, 'HUB', ['jumpbox', 'key vault', 'backups']], [900, 190, 'SPOKE', ['web VMs', 'MySQL', 'NFS files']]].map(([x, y, n, r]) =>
        rect(x, y, 220, 300, 'none', 6, 'stroke="#fff" stroke-width="3"') + text(x + 110, y - 14, n, '#fff', 24, mid)
        + r.map((t, i) => rect(x + 25, y + 30 + i * 90, 170, 60, 'none', 4, 'stroke="#7ff0ff" stroke-width="2"') + text(x + 110, y + 67 + i * 90, t, '#fff', 19, mid)).join('')).join('')
      + line('M860 340h40', '#7ff0ff', 5, 'stroke-dasharray="6 8"')
      + poly('M960 630V560a50 50 0 0 1 100 0v70', '#ffd166') + circ(1042, 595, 6, '#063a6b')
      + text(945, 600, 'Front Door', '#ffd166', 22, 'text-anchor="end" font-weight="700"'),
  },
  // Part 2: two separate stacks of blocks tied together only by tags
  'deploying-azure': {
    bg: ['#2b0f3a', '#5b2168'], accent: '#c9a7ff', tag: 'PART 2 · TERRAFORM', head: ['Two stacks.', 'Zero hard-', 'coded IDs.'],
    art: () => [[660, '#8b5cf6', 'shared-hub', ['vnet', 'vault', 'jumpbox']], [940, '#ec4899', 'platform', ['vnet', 'front door', 'load bal.', 'web VMs', 'mysql']]].map(([x, c, n, b]) =>
        b.map((t, i) => { const y = 520 - i * 76; return rect(x, y, 190, 70, c, 6) + poly(`M${x} ${y}l20-16h190l-20 16z`, c, 'opacity=".7"') + poly(`M${x + 190} ${y}l20-16v70l-20 16z`, c, 'opacity=".45"') + text(x + 95, y + 43, t, '#fff', 20, mid); }).join('')
        + text(x + 95, 622, n, '#fff', 20, mid + ' ' + mono)).join('')
      + line('M760 350C780 220 900 140 1000 190', '#ffd166', 4, 'stroke-dasharray="4 10"')
      + rot(-10, 850, 180, poly('M780 160h130l26 26-26 26H780z', '#ffd166') + circ(912, 186, 7, '#2b0f3a') + text(790, 193, 'Role=…', '#2b0f3a', 20, mono + ' font-weight="700"')),
  },
  // Part 3: a single button in front of the machinery
  'jenkins-ansible-automation': {
    bg: ['#0f2a2e', '#14535a'], accent: '#5eead4', tag: 'PART 3 · JENKINS + ANSIBLE', head: ['Click.', 'Don’t SSH.'],
    art: () => gear(1090, 130, 80, '#1d6f73', '#14535a') + gear(960, 70, 40, '#2a8a86', '#14535a') + gear(680, 560, 70, '#1d6f73', '#14535a')
      + rect(690, 210, 420, 310, '#e2e8f0', 24) + rect(715, 235, 370, 90, '#0f172a', 10) + text(735, 272, '$ ansible-playbook', '#5eead4', 24, mono) + text(735, 308, '  php_site_add.yml', '#fff', 24, mono)
      + circ(900, 430, 72, '#7f1d1d') + circ(900, 418, 72, '#ef4444') + text(900, 428, 'BUILD', '#fff', 30, mid)
      + poly('M935 440l0 118 30-28 24 52 30-14-24-50 40-4z', '#fff', 'stroke="#0f172a" stroke-width="5" stroke-linejoin="round"'),
  },
  // Part 4: playbooks as a vending machine
  'ansible-jobs': {
    bg: ['#3a1608', '#8a3b12'], accent: '#ffb020', tag: 'PART 4 · THE JOBS', head: ['Pick a job.', 'Get the same', 'result.'],
    art: () => rect(720, 50, 400, 580, '#c2410c', 26) + rect(745, 75, 350, 70, '#1c1917', 10) + text(920, 122, 'PLAYBOOKS', '#ffb020', 34, mid)
      + rect(745, 165, 350, 340, '#fde7c3', 10) + ['site_add', 'site_list', 'db_dump', 'php_install', 'gen_csr', 'site_remove', 'backup_db', 'auth_add', 'ping_test', 'gen_pfx'].map((t, i) => {
        const x = 762 + (i % 2) * 166, y = 180 + Math.floor(i / 2) * 64; return rect(x, y, 150, 48, ['#0f766e', '#1d4ed8', '#7c2d92', '#b91c1c', '#3f6212'][i % 5], 8) + text(x + 75, y + 31, t, '#fff', 18, mid + ' ' + mono); })
      + rect(800, 535, 240, 66, '#1c1917', 10) + rot(-6, 920, 568, rect(850, 548, 140, 40, '#fff', 4) + text(920, 574, '✓ done', '#166534', 22, mid)),
  },
  // Sandbox: a whole cloud in a jar
  'building-a-production-grade': {
    bg: ['#04121f', '#0b3550'], accent: '#38e1c6', tag: 'CLOUDOPS-SANDBOX', head: ['A cloud', 'in a jar.'],
    art: () => circ(905, 330, 290, '#38e1c610') + rect(785, 40, 240, 52, '#b98b55', 10) + rect(800, 92, 210, 30, '#9fd8e855')
      + poly('M800 122C700 160 690 200 690 260V540q0 50 50 50h330q50 0 50-50V260c0-60-10-100-110-138z', '#bfefff1c', 'stroke="#bfefff" stroke-width="5"')
      + cloud(775, 165, 1.9, '#e6f7ff') + text(905, 265, 'traefik :443', '#0b3550', 21, mid + ' ' + mono) + line('M905 320V355M760 355H1050M760 355v25M905 355v25M1050 355v25', '#38e1c6')
      + [['grafana', 730, 380], ['n8n', 875, 380], ['portainer', 1018, 380], ['pi-hole', 730, 455], ['postgres', 875, 455], ['prometheus', 1018, 455]].map(([t, x, y]) => rect(x - 8, y, 76 + 40, 55, '#12506b', 8) + circ(x + 8, y + 14, 5, '#4ade80') + text(x + 50, y + 37, t, '#fff', 16, mid)).join('')
      + line('M720 250q-8 60 0 120', '#ffffff88', 8) + rect(640, 592, 530, 12, '#b98b55', 6),
  },
  // RBAC: a huge keyring under a torch
  'auditing-azure-rbac': {
    bg: ['#0a0a12', '#1c1b33'], accent: '#facc15', tag: 'AZURE RBAC INSIGHT', head: ['Who has', 'all these', 'keys?'],
    art: () => poly('M1200 0L760 250l200 250L1200 200z', '#facc1518') + circ(900, 190, 105, 'none', 'stroke="#94a3b8" stroke-width="16"')
      + [[62, '#64748b', 'Reader'], [35, '#64748b', 'Reader'], [8, '#facc15', 'Owner'], [-22, '#64748b', 'Contributor'], [-52, '#64748b', 'Reader']].map(([a, c, t]) =>
        rot(a, 900, 190, circ(900, 315, 34, c) + circ(900, 315, 13, '#1c1b33') + rect(888, 345, 24, 190, c, 6) + rect(909, 480, 30, 16, c) + rect(909, 512, 22, 16, c)
          + text(0, 0, t, c === '#facc15' ? '#0a0a12' : '#fff', 15, `transform="translate(${a > 0 ? 895 : 905} 420) rotate(${a > 0 ? -90 : 90})" ${mid}`))).join('')
      + rect(640, 560, 330, 44, '#ffffff12', 22) + text(805, 589, 'filter: role = Owner', '#facc15', 19, mid + ' ' + mono),
  },
  // Terraform bug: a bouncer that only reads the first name
  'a-terraform-bug': {
    bg: ['#1f0a2e', '#4c1d6b'], accent: '#f472b6', tag: 'TERRAFORM + ACR', head: ['Only [0]', 'gets in.'],
    art: () => rect(980, 120, 170, 460, '#0f0618', 12, 'stroke="#f472b6" stroke-width="6"') + text(1065, 105, 'ACR', '#f472b6', 34, mid)
      + [[1065, '#4ade80', '[0]'], [850, '#94a3b8', '[1]'], [745, '#94a3b8', '[2]'], [640, '#94a3b8', '[3]']].map(([x, c, t]) =>
        circ(x, 420, 30, c) + poly(`M${x - 42} 580v-70a42 50 0 0 1 84 0v70z`, c) + text(x, 537, t, '#1f0a2e', 26, mid + ' ' + mono)).join('')
      + line('M920 440V580M905 440h30', '#facc15', 8) + line('M920 462q-25 35-50 0', '#e11d48', 9)
      + rect(640, 150, 290, 150, '#fff', 14) + poly('M880 298l60 50-20-55z', '#fff') + text(662, 195, 'There is no', '#1f0a2e', 25, mono) + text(662, 232, 'variable', '#1f0a2e', 25, mono) + text(662, 269, 'named "var".', '#b91c1c', 25, mono + ' font-weight="700"')
      + rect(600, 580, 600, 6, '#f472b6'),
  },
  // DNS: the signpost is right, the bridge is missing
  'when-dns-resolves': {
    bg: ['#0c2340', '#f08a4b'], accent: '#ffd9a0', tag: 'AZURE PRIVATE DNS', head: ['Right address.', 'No road.'],
    art: () => circ(930, 175, 75, '#ffe3b0') + poly('M0 630V520C220 470 520 500 700 420h70l20 70-25 60 20 80z', '#152238') + poly('M1200 630V400h-130l-20 80 28 70-18 80z', '#152238')
      + line('M785 420q45 10 65 50M1045 405q-40 10-55 45', '#8b5e3c', 9, 'stroke-dasharray="14 12"')
      + rect(690, 230, 12, 190, '#3f2a1c') + poly('M640 220h180l30 30-30 30H640z', '#fff7e8') + text(725, 258, 'mysql →', '#152238', 27, mid + ' ' + mono) + text(725, 310, '10.50.0.x ✓', '#fff', 22, mid + ' ' + mono)
      + `<path d="M1075 320v60c0 22 90 22 90 0v-60" fill="#e2e8f0"/><ellipse cx="1120" cy="320" rx="45" ry="14" fill="#fff"/>` + line('M1075 345q45 20 90 0M1075 372q45 20 90 0', '#64748b', 3)
      + text(725, 590, 'AKS VNet', '#fff', 22, mid) + text(1125, 590, 'Hub', '#fff', 22, mid) + text(920, 520, 'no peering', '#152238', 26, mid),
  },
  // CI: one conveyor is inspected, the other is not
  'branch-protection': {
    bg: ['#08130f', '#14332a'], accent: '#4ade80', tag: 'GITHUB ACTIONS', head: ['Green tick.', 'Nothing ran.'],
    art: () => [[250, 'main', true], [470, 'advanced', false]].map(([y, n, ok]) =>
        rect(590, y + 60, 620, 36, '#334155', 18) + many(9, i => circ(620 + i * 70, y + 78, 12, '#94a3b8'))
        + many(4, i => { const x = 640 + i * 140; return rect(x, y, 70, 60, '#c08a4e', 5) + rect(x + 28, y, 14, 60, '#a16f38')
          + (ok && i > 1 ? circ(x + 68, y + 2, 19, '#4ade80') + line(`M${x + 59} ${y + 2}l6 7 12-13`, '#08130f', 5) : !ok ? text(x + 70, y + 5, '?', '#facc15', 36, mid) : ''); })
        + text(1180, y + 128, n, '#cbd5e1', 22, 'text-anchor="end" ' + mono)).join('')
      + line('M850 70V200h90v110M850 70h350', '#94a3b8', 14) + rect(892, 195, 96, 40, '#4ade80', 8) + text(940, 222, 'CI', '#08130f', 24, mid) + poly('M915 235l-20 75h90l-20-75z', '#4ade8033'),
  },
  // Plinth: a pile of tickets becomes one form on a plinth
  'plinth': {
    bg: ['#16142b', '#2f2a5c'], accent: '#fbbf24', tag: 'PLINTH 0.1.0', head: ['Five tickets.', 'Or one form.'],
    art: () => poly('M920 0h120l130 480H790z', '#fbbf2416')
      + [['repo?', 640, 520, -14, '#fca5a5'], ['registry?', 670, 455, 11, '#93c5fd'], ['namespace?', 625, 390, -7, '#86efac'], ['database?', 690, 325, 16, '#fcd34d'], ['password?', 640, 260, -12, '#d8b4fe']].map(([t, x, y, a, c]) =>
        rot(a, x + 75, y + 25, rect(x, y, 150, 52, c, 8) + circ(x, y + 26, 8, '#2f2a5c') + circ(x + 150, y + 26, 8, '#2f2a5c') + text(x + 75, y + 33, t, '#16142b', 19, mid))).join('')
      + rect(875, 505, 220, 24, '#e7e5e4', 4) + rect(905, 529, 160, 75, '#d6d3d1') + line('M935 535v65M965 535v65M995 535v65M1025 535v65', '#a8a29e', 6) + rect(875, 600, 220, 30, '#e7e5e4', 4)
      + rect(890, 190, 190, 290, '#fff', 12) + text(985, 232, 'New project', '#16142b', 22, mid) + many(4, i => rect(912, 255 + i * 42, 146, 26, '#e0e7ff', 6)) + rect(930, 432, 110, 34, '#fbbf24', 17) + text(985, 455, 'Create', '#16142b', 18, mid),
  },
  // AI: chaos of edits versus rails with stations
  'from-ai-assisted': {
    bg: ['#14090f', '#3b1228'], accent: '#fb7185', tag: 'AGENTIC CHAOS', head: ['Faster.', 'And worse.'],
    art: () => line('M690 170C900 0 640 330 840 250S620 60 760 90s180 220 20 200-20-250 120-130-120 190-160 70', '#fb7185', 5)
      + [[640, 90, -20, 'main.tf'], [850, 70, 18, 'values.yaml'], [880, 270, -12, 'ci.yml'], [630, 290, 14, 'Dockerfile']].map(([x, y, a, t]) => rot(a, x + 60, y + 25, rect(x, y, 130, 48, '#fff', 6) + text(x + 65, y + 31, t, '#3b1228', 17, mid + ' ' + mono))).join('')
      + text(1080, 190, 'CHAOS', '#fb7185', 34, mid)
      + line('M580 470H1200M580 520H1200', '#cbd5e1', 7) + many(16, i => rect(590 + i * 40, 462, 12, 68, '#8b5e3c', 3))
      + ['Plan', 'Build', 'Review', 'Check'].map((t, i) => { const x = 660 + i * 145; return circ(x, 495, 24, '#4ade80') + line(`M${x - 10} 495l7 8 14-16`, '#14090f', 5) + text(x, 575, t, '#fff', 22, mid); }).join('')
      + rect(840, 380, 190, 52, '#4ade8022', 10, 'stroke="#4ade80" stroke-width="3"') + text(935, 414, 'CLAUDE.md', '#4ade80', 23, mid + ' ' + mono),
  },
  // Consolidation: five boxes packed into two, one of them leaking a key
  'consolidating-5-repos': {
    bg: ['#0d1b2a', '#1b3a4b'], accent: '#ffb703', tag: 'GIT + SECRET SCANNING', head: ['Moving day', 'found a leak.'],
    art: () => { const box = (x, y, w, h, t, z = 19) => rect(x, y, w, h, '#c98d52', 6) + rect(x + w / 2 - 12, y, 24, h * 0.3, '#e7c08e') + rect(x, y, w, 8, '#a9713a') + text(x + w / 2, y + h * 0.68, t, '#2b1a0c', z, mid + ' ' + mono);
      return [['infra', 620, 70], ['chart', 780, 55], ['image', 940, 80], ['themes', 700, 170], ['scripts', 870, 180]].map(([t, x, y]) => box(x, y, 130, 85, t)).join('')
        + line('M905 285v55M880 318l25 27 25-27', '#fff', 9) + box(625, 390, 250, 190, 'aks-infra', 27) + box(905, 390, 250, 190, 'aks', 27)
        + rot(35, 1120, 405, circ(1120, 390, 26, 'none', 'stroke="#ffb703" stroke-width="11"') + rect(1114, 415, 12, 85, '#ffb703') + rect(1126, 470, 22, 11, '#ffb703') + rect(1126, 489, 16, 11, '#ffb703'))
        + [[1070, 525, 11], [1062, 560, 8], [1058, 590, 6]].map(([x, y, r]) => circ(x, y, r, '#ef4444')).join(''); },
  },
  // sievehook: a sieve on a hook lets clean code through and holds back the keys
  'sievehook': {
    bg: ['#061a17', '#0f3d36'], accent: '#a3e635', tag: 'SIEVEHOOK', head: ['Secrets stay', 'in the sieve.'],
    art: () => { const key = (x, y, a) => rot(a, x, y, circ(x, y, 19, 'none', 'stroke="#facc15" stroke-width="10"') + rect(x + 18, y - 5, 62, 10, '#facc15') + rect(x + 56, y, 8, 22, '#facc15') + rect(x + 70, y, 8, 16, '#facc15'));
      const file = (x, y, a, t) => rot(a, x + 55, y + 18, rect(x, y, 115, 36, '#e2e8f0', 5) + text(x + 57, y + 24, t, '#0f172a', 15, mid + ' ' + mono));
      return line('M900 0V70q0 36 34 36t34-36', '#94a3b8', 13) + line('M934 106L690 250M934 106L1150 250', '#94a3b8', 3)
        + file(730, 130, -14, 'main.go') + file(1030, 110, 12, 'README.md')
        + poly('M690 250Q920 500 1150 250z', '#0b2b26') + many(11, i => line(`M${730 + i * 38} 252L${800 + i * 24} 362`, '#5eead4', 2, 'opacity=".55"')) + line('M715 280h410M752 318h336M805 352h230', '#5eead4', 2, 'opacity=".55"')
        + key(770, 262, -12) + key(905, 310, 18) + key(1010, 260, -30) + rect(672, 238, 496, 18, '#cbd5e1', 9)
        + file(800, 400, 8, 'app.yaml') + file(930, 445, -10, 'main.go')
        + line('M640 560H1180', '#a3e635', 7) + [700, 840, 980].map(x => circ(x, 560, 17, '#a3e635')).join('') + circ(1120, 560, 17, '#061a17', 'stroke="#a3e635" stroke-width="6"')
        + text(1120, 608, 'git commit', '#a3e635', 19, mid + ' ' + mono); },
  },
};

(async () => {
  const root = path.resolve(__dirname, '../..');
  const want = process.argv.slice(2);
  const slugs = fs.readdirSync(path.join(root, 'content/posts')).map(f => f.replace(/\.md$/, ''));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  for (const [prefix, c] of Object.entries(covers)) {
    if (want.length && !want.some(w => prefix.startsWith(w) || w.startsWith(prefix))) continue;
    const slug = slugs.find(s => s.startsWith(prefix));
    const size = Math.max(...c.head.map(l => l.length)) > 11 ? 66 : 80;
    await page.setContent(`<body style="margin:0"><svg width="1200" height="630" style="display:block" font-family="Inter, Arial, sans-serif">
      <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.bg[0]}"/><stop offset="1" stop-color="${c.bg[1]}"/></linearGradient></defs>
      ${rect(0, 0, 1200, 630, 'url(#g)')}${c.art()}
      ${rect(70, 92, 56, 7, c.accent, 3)}${text(70, 138, c.tag, c.accent, 21, 'font-weight="700" letter-spacing="2"')}
      ${c.head.map((l, i) => text(70, 250 + i * size * 1.15, l, i === c.head.length - 1 ? c.accent : '#fff', size, 'font-weight="800" letter-spacing="-1.5"')).join('')}
    </svg></body>`);
    const dir = path.join(root, 'static/images', slug);
    fs.mkdirSync(dir, { recursive: true });
    await page.screenshot({ path: path.join(dir, 'cover.png') });
    console.log(slug);
  }
  await browser.close();
})();
