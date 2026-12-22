const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const PORT = Number(process.env.PORT) || 3456;
const ROOT_DIR = __dirname;
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');
const RESUME_PATH = path.join(ROOT_DIR, 'Resume-AkshayTiwari.pdf');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.pdf': 'application/pdf',
  '.ico': 'image/x-icon'
};

const DEFAULT_PROFILE = {
  fullName: 'Akshay Tiwari',
  primaryRole: 'Data Analyst',
  location: 'Ghaziabad, India',
  email: 'akshaytiwari55555@gmail.com',
  phone: '+91 7836924365',
  portfolio: 'https://AkshayPortfolio9.github.io',
  linkedin: 'https://www.linkedin.com/in/',
  resumeFile: 'Resume-AkshayTiwari.pdf',
  summary:
    'B.Tech Computer Science (Data Science) graduate and NMIMS MBA (Business Analytics) candidate with hands-on experience in Power BI, DAX, SQL, Python, and machine learning. Built end-to-end analytics dashboards covering 40K+ ride bookings, 300K+ digital transactions, and 5.2M+ railway records, including a delay-prediction model achieving 0.843 ROC-AUC.',
  targetRoles: [
    'Data Analyst',
    'Junior Data Analyst',
    'Business Analyst',
    'Power BI Analyst',
    'BI Developer',
    'SQL Analyst',
    'MIS Analyst',
    'Analytics Intern'
  ],
  targetLocations: ['Delhi NCR', 'Noida', 'Gurugram', 'Ghaziabad', 'Bengaluru', 'Remote', 'India'],
  skills: [
    'Power BI',
    'DAX',
    'SQL',
    'MySQL',
    'SQL Server',
    'Python',
    'Pandas',
    'NumPy',
    'Scikit-learn',
    'Excel',
    'Power Query',
    'Pivot Tables',
    'Tableau',
    'EDA',
    'Statistical Analysis',
    'Data Cleaning',
    'KPI Dashboards',
    'MI Reporting',
    'Kobo Toolbox',
    'Machine Learning'
  ],
  highlights: [
    'Indian Railway Delay Analysis: 5.2M+ train records across 90 trains and 480 stations; Random Forest model at 0.843 ROC-AUC (81% accuracy) and 16.3-minute MAE.',
    'PhonePe Financial Analytics Report: 300K digital transactions analysed in Power BI, SQL, and Excel for failure reasons and monthly revenue patterns.',
    'OLA Ride Analytics Report: 40.5K ride bookings analysed across vehicle categories and payment methods using Power BI, DAX, and SQL.',
    'Data Analytics Intern at Ikaai India (Oct 2026 - Present) and Skillfied Mentor (Aug - Oct 2025); built the Ikaai Library Portal with Supabase and JavaScript.'
  ]
};

const DEFAULT_RULES = {
  autoQueueEnabled: true,
  minMatchScore: 45,
  autoScanMinutes: 30,
  preferredModes: ['Remote', 'Hybrid', 'Onsite'],
  excludedKeywords: ['Principal', 'Staff', 'Director', 'VP ', 'Head of', '10+ years', '8+ years'],
  applyWebhookUrl: '',
  adzunaAppId: '',
  adzunaAppKey: ''
};

const DEFAULT_FEEDS = [
  { id: 'remotive', name: 'Remotive Data', type: 'api', enabled: true, lastScan: null, lastCount: 0, status: 'idle', error: '' },
  { id: 'arbeitnow', name: 'Arbeitnow Board', type: 'api', enabled: true, lastScan: null, lastCount: 0, status: 'idle', error: '' },
  { id: 'jobicy', name: 'Jobicy Analytics', type: 'api', enabled: true, lastScan: null, lastCount: 0, status: 'idle', error: '' },
  { id: 'himalayas', name: 'Himalayas Remote', type: 'api', enabled: true, lastScan: null, lastCount: 0, status: 'idle', error: '' },
  { id: 'greenhouse', name: 'Greenhouse ATS Boards', type: 'ats', enabled: true, lastScan: null, lastCount: 0, status: 'idle', error: '' },
  { id: 'adzuna_in', name: 'Adzuna India (API key)', type: 'api_key', enabled: false, lastScan: null, lastCount: 0, status: 'idle', error: '' }
];

const EXTERNAL_PORTALS = [
  {
    id: 'naukri',
    name: 'Naukri',
    region: 'India',
    applyType: 'Portal login',
    note: 'Highest volume of Delhi NCR, Noida, Gurugram, and fresher Data Analyst openings.',
    buildUrl: (role, loc) => {
      const rSlug = role.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      const lSlug = loc.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      return `https://www.naukri.com/${rSlug}-jobs-in-${lSlug}?experience=0&jobAge=7`;
    }
  },
  {
    id: 'linkedin',
    name: 'LinkedIn Jobs',
    region: 'India & Remote',
    applyType: 'Easy Apply & external',
    note: 'Pre-filtered for past week openings; use Easy Apply filter inside LinkedIn.',
    buildUrl: (role, loc) =>
      `https://www.linkedin.com/jobs/search/?keywords=${encodeURIComponent(role)}&location=${encodeURIComponent(loc)}&f_TPR=r604800`
  },
  {
    id: 'indeed_in',
    name: 'Indeed India',
    region: 'India',
    applyType: 'Indeed Apply',
    note: 'Sorted by date for recent Data Analyst and BI vacancies.',
    buildUrl: (role, loc) =>
      `https://in.indeed.com/jobs?q=${encodeURIComponent(role)}&l=${encodeURIComponent(loc)}&sort=date&fromage=7`
  },
  {
    id: 'internshala',
    name: 'Internshala',
    region: 'India',
    applyType: '1-click portal apply',
    note: 'Entry-level Data Analytics jobs and internships across India and Work From Home.',
    buildUrl: (role) => {
      const rSlug = role.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      return `https://internshala.com/jobs/${rSlug}-jobs/`;
    }
  },
  {
    id: 'foundit',
    name: 'Foundit',
    region: 'India',
    applyType: 'Portal login',
    note: 'Formerly Monster India; strong NCR and Bengaluru analytics listings.',
    buildUrl: (role, loc) =>
      `https://www.foundit.in/srp/results?query=${encodeURIComponent(role)}&locations=${encodeURIComponent(loc)}&experienceRanges=0~2`
  },
  {
    id: 'wellfound',
    name: 'Wellfound',
    region: 'Startups & Remote',
    applyType: 'Direct founder apply',
    note: 'Startup Data Analyst roles with transparent salary ranges and direct notes.',
    buildUrl: (role) =>
      `https://wellfound.com/jobs?q=${encodeURIComponent(role)}`
  },
  {
    id: 'instahyre',
    name: 'Instahyre',
    region: 'India Tech',
    applyType: 'Curated 1-click',
    note: 'High-response product company roles matched to SQL, Python, and Power BI.',
    buildUrl: () => 'https://www.instahyre.com/candidate/opportunities/'
  },
  {
    id: 'glassdoor',
    name: 'Glassdoor India',
    region: 'India',
    applyType: 'Easy Apply & external',
    note: 'Openings paired with company salary bands and interview questions.',
    buildUrl: (role, loc) =>
      `https://www.glassdoor.co.in/Job/jobs.htm?sc.keyword=${encodeURIComponent(role + ' ' + loc)}`
  },
  {
    id: 'cutshort',
    name: 'Cutshort',
    region: 'India Tech',
    applyType: 'Direct recruiter match',
    note: 'Fast-track Indian tech and fintech analytics hiring.',
    buildUrl: (role) =>
      `https://cutshort.io/jobs/${role.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-jobs`
  },
  {
    id: 'hirist',
    name: 'Hirist',
    region: 'India Tech',
    applyType: 'Portal login',
    note: 'Tech and data-focused Indian job board with 0-3 year analytics listings.',
    buildUrl: (role) =>
      `https://www.hirist.tech/search/${encodeURIComponent(role)}`
  }
];

function ensureStore() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    const initial = {
      profile: DEFAULT_PROFILE,
      rules: DEFAULT_RULES,
      feeds: DEFAULT_FEEDS,
      jobs: [],
      applications: [],
      scanLog: []
    };
    fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(STORE_PATH, 'utf8'));
    return {
      profile: { ...DEFAULT_PROFILE, ...(parsed.profile || {}) },
      rules: { ...DEFAULT_RULES, ...(parsed.rules || {}) },
      feeds: Array.isArray(parsed.feeds) && parsed.feeds.length ? parsed.feeds : DEFAULT_FEEDS,
      jobs: Array.isArray(parsed.jobs) ? parsed.jobs : [],
      applications: Array.isArray(parsed.applications) ? parsed.applications : [],
      scanLog: Array.isArray(parsed.scanLog) ? parsed.scanLog : []
    };
  } catch {
    const fallback = {
      profile: DEFAULT_PROFILE,
      rules: DEFAULT_RULES,
      feeds: DEFAULT_FEEDS,
      jobs: [],
      applications: [],
      scanLog: []
    };
    fs.writeFileSync(STORE_PATH, JSON.stringify(fallback, null, 2), 'utf8');
    return fallback;
  }
}

let store = ensureStore();

function saveStore() {
  fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), 'utf8');
}

function stripHtml(html) {
  return String(html || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function makeJobId(source, url, title, company) {
  return crypto
    .createHash('sha1')
    .update(`${source}|${url || ''}|${title || ''}|${company || ''}`)
    .digest('hex')
    .slice(0, 12);
}

function scoreJob(job, profile, rules) {
  const titleLower = (job.title || '').toLowerCase();
  const descLower = `${job.title || ''} ${job.description || ''} ${(job.tags || []).join(' ')}`.toLowerCase();
  const locLower = (job.location || '').toLowerCase();

  // Check exclusions
  const excluded = (rules.excludedKeywords || []).find(
    (kw) => kw && titleLower.includes(kw.toLowerCase())
  );

  // Role match (up to 45 points)
  let rolePoints = 0;
  const roleMatches = [];
  for (const r of profile.targetRoles || []) {
    const rl = r.toLowerCase();
    if (titleLower.includes(rl)) {
      rolePoints = Math.max(rolePoints, 45);
      roleMatches.push(r);
    }
  }
  if (rolePoints === 0) {
    const partialRoleTerms = ['data analyst', 'analytics', 'business intelligence', 'bi ', 'power bi', 'sql', 'reporting', 'data science', 'data '];
    for (const term of partialRoleTerms) {
      if (titleLower.includes(term)) {
        rolePoints = Math.max(rolePoints, term === 'data analyst' ? 45 : 32);
        break;
      }
    }
  }

  // Skill match (up to 40 points)
  const matchedSkills = [];
  for (const skill of profile.skills || []) {
    const sl = skill.toLowerCase();
    if (sl.length <= 2) continue;
    const escaped = sl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i');
    if (re.test(descLower)) {
      matchedSkills.push(skill);
    }
  }
  const skillPoints = Math.min(40, matchedSkills.length * 8);

  // Location / work mode match (up to 15 points)
  let locPoints = 5;
  if (job.workMode === 'Remote' || locLower.includes('remote') || locLower.includes('anywhere') || locLower.includes('worldwide')) {
    locPoints = 15;
  } else if ((profile.targetLocations || []).some((l) => locLower.includes(l.toLowerCase()))) {
    locPoints = 15;
  }

  let total = Math.min(99, Math.max(5, rolePoints + skillPoints + locPoints));
  if (excluded) {
    total = Math.max(5, total - 35);
  }

  return {
    matchScore: total,
    matchedSkills: matchedSkills.slice(0, 6),
    excludedReason: excluded || ''
  };
}

function generateApplicationPacket(job, profile) {
  const topSkills = (job.matchedSkills && job.matchedSkills.length)
    ? job.matchedSkills.slice(0, 4).join(', ')
    : 'Power BI, SQL, Python, and Excel';

  const coverLetter = [
    `Dear ${job.company} Hiring Team,`,
    '',
    `I am writing to apply for the ${job.title} role at ${job.company}. I am a Data Analyst with a B.Tech in Computer Science (Data Science Specialization) and currently pursuing an MBA in Business Analytics at NMIMS, with hands-on experience in ${topSkills}.`,
    '',
    `In recent work, I analysed 5.2M+ Indian Railway records to build a delay-prediction model (0.843 ROC-AUC) and interactive Power BI dashboards, delivered a 300K-transaction financial analytics report for PhonePe, and built a 40.5K-booking OLA ride analytics suite using SQL, DAX, and Excel. At Ikaai India and Skillfied Mentor, I have audited field survey data, run Python EDA pipelines, and shipped production reporting tools.`,
    '',
    `I have attached my resume (${profile.resumeFile}) and portfolio (${profile.portfolio}) for your review. I would welcome the chance to contribute to your analytics team.`,
    '',
    `Best regards,`,
    `${profile.fullName}`,
    `${profile.email} | ${profile.phone}`
  ].join('\n');

  const quickAnswers = {
    'Why this role?': `Strong overlap with my daily stack (${topSkills}) and prior end-to-end dashboard and SQL/Python analytics work across fintech, mobility, and large-scale operational datasets.`,
    'Relevant project': `Indian Railway Delay Analysis (5.2M+ rows, Python, SQL, Power BI, 0.843 ROC-AUC) and PhonePe Financial Analytics (300K transactions, DAX, SQL).`,
    'Notice period & location': `Immediate availability for ${job.workMode === 'Remote' ? 'remote' : 'onsite/hybrid'} work from ${profile.location} (open to Delhi NCR and relocation).`,
    'Portfolio & Resume': `${profile.portfolio} (${profile.resumeFile})`
  };

  return { coverLetter, quickAnswers };
}

async function fetchJsonWithTimeout(url, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'RoleDesk-PersonalJobPortal/1.0',
        Accept: 'application/json'
      }
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

function isDataRelevant(title, category = '', tags = []) {
  const hay = `${title} ${category} ${(tags || []).join(' ')}`.toLowerCase();
  const positive = [
    'data analyst', 'analytics', 'business analyst', 'bi ', 'power bi',
    'tableau', 'sql', 'data scientist', 'data science', 'reporting',
    'mis ', 'insights', 'business intelligence', 'data engineer'
  ];
  return positive.some((k) => hay.includes(k));
}

async function fetchRemotive() {
  const data = await fetchJsonWithTimeout('https://remotive.com/api/remote-jobs?category=data&limit=35');
  const rows = Array.isArray(data.jobs) ? data.jobs : [];
  return rows.map((j) => ({
    sourceId: 'remotive',
    portal: 'Remotive',
    title: j.title || 'Data Role',
    company: j.company_name || 'Company',
    location: j.candidate_required_location || 'Remote',
    workMode: 'Remote',
    salary: j.salary || '',
    postedAt: j.publication_date || new Date().toISOString(),
    url: j.url || '',
    tags: Array.isArray(j.tags) ? j.tags : [],
    description: stripHtml(j.description).slice(0, 1200)
  }));
}

async function fetchArbeitnow() {
  const data = await fetchJsonWithTimeout('https://www.arbeitnow.com/api/job-board-api?page=1');
  const rows = Array.isArray(data.data) ? data.data : [];
  return rows
    .filter((j) => isDataRelevant(j.title, '', j.tags))
    .slice(0, 30)
    .map((j) => ({
      sourceId: 'arbeitnow',
      portal: 'Arbeitnow',
      title: j.title || 'Data Role',
      company: j.company_name || 'Company',
      location: j.location || (j.remote ? 'Remote' : 'Unspecified'),
      workMode: j.remote ? 'Remote' : 'Onsite',
      salary: '',
      postedAt: j.created_at ? new Date(j.created_at * 1000).toISOString() : new Date().toISOString(),
      url: j.url || '',
      tags: Array.isArray(j.tags) ? j.tags : [],
      description: stripHtml(j.description).slice(0, 1200)
    }));
}

async function fetchJobicy() {
  const data = await fetchJsonWithTimeout('https://jobicy.com/api/v2/remote-jobs?count=30&tag=data');
  const rows = Array.isArray(data.jobs) ? data.jobs : [];
  return rows.map((j) => ({
    sourceId: 'jobicy',
    portal: 'Jobicy',
    title: j.jobTitle || 'Data Role',
    company: j.companyName || 'Company',
    location: j.jobGeo || 'Remote',
    workMode: 'Remote',
    salary: j.annualSalaryMin ? `${j.annualSalaryMin}-${j.annualSalaryMax} ${j.salaryCurrency || ''}`.trim() : '',
    postedAt: j.pubDate || new Date().toISOString(),
    url: j.url || '',
    tags: Array.isArray(j.jobIndustry) ? j.jobIndustry : [],
    description: stripHtml(j.jobExcerpt || j.jobDescription).slice(0, 1200)
  }));
}

async function fetchHimalayas() {
  const data = await fetchJsonWithTimeout('https://himalayas.app/jobs/api?limit=40');
  const rows = Array.isArray(data.jobs) ? data.jobs : [];
  return rows
    .filter((j) => isDataRelevant(j.title, (j.categories || []).join(' '), j.categories || []))
    .slice(0, 25)
    .map((j) => ({
      sourceId: 'himalayas',
      portal: 'Himalayas',
      title: j.title || 'Data Role',
      company: j.companyName || 'Company',
      location: Array.isArray(j.locationRestrictions) && j.locationRestrictions.length ? j.locationRestrictions.join(', ') : 'Remote',
      workMode: 'Remote',
      salary: j.minSalary ? `${j.minSalary}-${j.maxSalary || j.minSalary} ${j.currency || ''}`.trim() : '',
      postedAt: j.pubDate ? new Date(j.pubDate * 1000).toISOString() : new Date().toISOString(),
      url: j.applicationLink || j.guid || '',
      tags: Array.isArray(j.categories) ? j.categories : [],
      description: stripHtml(j.description || j.excerpt).slice(0, 1200)
    }));
}

async function fetchGreenhouseBoards() {
  const boards = ['razorpay', 'postman', 'browserstack', 'databricks', 'stripe'];
  const results = [];
  await Promise.all(
    boards.map(async (slug) => {
      try {
        const data = await fetchJsonWithTimeout(`https://boards-api.greenhouse.io/v1/boards/${slug}/jobs?content=true`, 6500);
        const rows = Array.isArray(data.jobs) ? data.jobs : [];
        const matched = rows
          .filter((j) => isDataRelevant(j.title))
          .slice(0, 8)
          .map((j) => {
            const loc = (j.location && j.location.name) || 'Unspecified';
            return {
              sourceId: 'greenhouse',
              portal: `Greenhouse (${slug})`,
              title: j.title,
              company: slug.charAt(0).toUpperCase() + slug.slice(1),
              location: loc,
              workMode: loc.toLowerCase().includes('remote') ? 'Remote' : 'Hybrid',
              salary: '',
              postedAt: j.updated_at || new Date().toISOString(),
              url: j.absolute_url || '',
              tags: ['Direct ATS'],
              description: stripHtml(j.content).slice(0, 1200)
            };
          });
        results.push(...matched);
      } catch {
        // Ignore individual board failures so other boards still return
      }
    })
  );
  return results;
}

async function fetchAdzunaIndia(rules) {
  if (!rules.adzunaAppId || !rules.adzunaAppKey) {
    return [];
  }
  const url = `https://api.adzuna.com/v1/api/jobs/in/search/1?app_id=${encodeURIComponent(rules.adzunaAppId)}&app_key=${encodeURIComponent(rules.adzunaAppKey)}&results_per_page=25&what=${encodeURIComponent('data analyst')}`;
  const data = await fetchJsonWithTimeout(url, 8000);
  const rows = Array.isArray(data.results) ? data.results : [];
  return rows.map((j) => ({
    sourceId: 'adzuna_in',
    portal: 'Adzuna India',
    title: j.title || 'Data Analyst',
    company: (j.company && j.company.display_name) || 'Company',
    location: (j.location && j.location.display_name) || 'India',
    workMode: String(j.title || '').toLowerCase().includes('remote') ? 'Remote' : 'Onsite',
    salary: j.salary_min ? `${Math.round(j.salary_min)}-${Math.round(j.salary_max || j.salary_min)} INR` : '',
    postedAt: j.created || new Date().toISOString(),
    url: j.redirect_url || '',
    tags: [j.category && j.category.label].filter(Boolean),
    description: stripHtml(j.description).slice(0, 1200)
  }));
}

let isScanning = false;

async function runPortalScan() {
  if (isScanning) {
    return { skipped: true, reason: 'Scan already in progress' };
  }
  isScanning = true;
  const startedAt = new Date().toISOString();
  const fetcherMap = {
    remotive: () => fetchRemotive(),
    arbeitnow: () => fetchArbeitnow(),
    jobicy: () => fetchJobicy(),
    himalayas: () => fetchHimalayas(),
    greenhouse: () => fetchGreenhouseBoards(),
    adzuna_in: () => fetchAdzunaIndia(store.rules)
  };

  let added = 0;
  let autoQueued = 0;
  const existingById = new Map(store.jobs.map((j) => [j.id, j]));
  const appByJobId = new Map(store.applications.map((a) => [a.jobId, a]));

  try {
    await Promise.all(
      store.feeds.map(async (feed) => {
        if (!feed.enabled) {
          feed.status = 'disabled';
          return;
        }
        if (feed.id === 'adzuna_in' && (!store.rules.adzunaAppId || !store.rules.adzunaAppKey)) {
          feed.status = 'needs_key';
          feed.error = 'Add Adzuna App ID and Key in Profile & Rules to enable India API feed.';
          return;
        }
        const fn = fetcherMap[feed.id];
        if (!fn) return;
        try {
          const fetched = await fn();
          feed.lastScan = new Date().toISOString();
          feed.lastCount = fetched.length;
          feed.status = 'ok';
          feed.error = '';

          for (const raw of fetched) {
            if (!raw.url && !raw.title) continue;
            const id = makeJobId(raw.sourceId, raw.url, raw.title, raw.company);
            const scored = scoreJob(raw, store.profile, store.rules);
            const existing = existingById.get(id);
            const record = {
              id,
              ...raw,
              matchScore: scored.matchScore,
              matchedSkills: scored.matchedSkills,
              excludedReason: scored.excludedReason,
              firstSeenAt: existing ? existing.firstSeenAt : startedAt,
              lastSeenAt: startedAt
            };
            if (!existing) added += 1;
            existingById.set(id, record);

            // Auto-queue if rule enabled and score meets threshold
            if (
              store.rules.autoQueueEnabled &&
              !scored.excludedReason &&
              scored.matchScore >= store.rules.minMatchScore &&
              !appByJobId.has(id)
            ) {
              const packet = generateApplicationPacket(record, store.profile);
              const appRecord = {
                id: `app_${id}`,
                jobId: id,
                title: record.title,
                company: record.company,
                portal: record.portal,
                url: record.url,
                location: record.location,
                workMode: record.workMode,
                matchScore: record.matchScore,
                matchedSkills: record.matchedSkills,
                status: 'queued',
                dispatchMode: store.rules.applyWebhookUrl ? 'Webhook ready' : 'Assisted 1-click',
                coverLetter: packet.coverLetter,
                quickAnswers: packet.quickAnswers,
                notes: '',
                createdAt: startedAt,
                updatedAt: startedAt,
                history: [{ at: startedAt, event: `Auto-queued at ${record.matchScore}% match` }]
              };
              appByJobId.set(id, appRecord);
              autoQueued += 1;
            }
          }
        } catch (err) {
          feed.lastScan = new Date().toISOString();
          feed.status = 'error';
          feed.error = err.message || 'Request failed';
        }
      })
    );

    store.jobs = Array.from(existingById.values())
      .sort((a, b) => b.matchScore - a.matchScore || String(b.postedAt).localeCompare(String(a.postedAt)))
      .slice(0, 250);
    store.applications = Array.from(appByJobId.values()).sort((a, b) =>
      String(b.updatedAt).localeCompare(String(a.updatedAt))
    );
    store.scanLog.unshift({
      at: startedAt,
      totalJobs: store.jobs.length,
      added,
      autoQueued
    });
    store.scanLog = store.scanLog.slice(0, 20);
    saveStore();
    return { ok: true, startedAt, totalJobs: store.jobs.length, added, autoQueued };
  } finally {
    isScanning = false;
  }
}

async function runAutoApplyBatch() {
  const now = new Date().toISOString();
  const queued = store.applications.filter((a) => a.status === 'queued');
  let processed = 0;
  let dispatched = 0;
  let prepared = 0;

  for (const app of queued) {
    const job = store.jobs.find((j) => j.id === app.jobId) || app;
    const packet = generateApplicationPacket(job, store.profile);
    app.coverLetter = packet.coverLetter;
    app.quickAnswers = packet.quickAnswers;
    app.updatedAt = now;

    if (store.rules.applyWebhookUrl) {
      try {
        const res = await fetch(store.rules.applyWebhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            candidate: store.profile,
            job: {
              title: app.title,
              company: app.company,
              portal: app.portal,
              url: app.url,
              matchScore: app.matchScore
            },
            coverLetter: app.coverLetter,
            quickAnswers: app.quickAnswers
          })
        });
        if (res.ok) {
          app.status = 'applied';
          app.dispatchMode = 'Webhook dispatched';
          app.history.unshift({ at: now, event: 'Dispatched via configured webhook' });
          dispatched += 1;
        } else {
          app.status = 'ready';
          app.dispatchMode = 'Assisted 1-click';
          app.history.unshift({ at: now, event: `Webhook returned HTTP ${res.status}; packet ready for manual submit` });
          prepared += 1;
        }
      } catch {
        app.status = 'ready';
        app.dispatchMode = 'Assisted 1-click';
        app.history.unshift({ at: now, event: 'Webhook unreachable; packet ready for 1-click portal submit' });
        prepared += 1;
      }
    } else {
      app.status = 'ready';
      app.dispatchMode = 'Assisted 1-click';
      app.history.unshift({ at: now, event: 'Tailored cover letter and screening packet prepared' });
      prepared += 1;
    }
    processed += 1;
  }

  saveStore();
  return { ok: true, processed, dispatched, prepared, at: now };
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1024 * 1024) {
        reject(new Error('Body too large'));
      }
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function getExternalPortalsPayload() {
  const role = (store.profile.targetRoles && store.profile.targetRoles[0]) || store.profile.primaryRole || 'Data Analyst';
  const loc = (store.profile.targetLocations && store.profile.targetLocations[0]) || 'Delhi NCR';
  return EXTERNAL_PORTALS.map((p) => ({
    id: p.id,
    name: p.name,
    region: p.region,
    applyType: p.applyType,
    note: p.note,
    searchUrl: p.buildUrl(role, loc)
  }));
}

const server = http.createServer(async (req, res) => {
  const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = parsedUrl.pathname;

  try {
    // API Routes
    if (pathname === '/api/state' && req.method === 'GET') {
      return sendJson(res, 200, {
        profile: store.profile,
        rules: store.rules,
        feeds: store.feeds,
        externalPortals: getExternalPortalsPayload(),
        jobs: store.jobs,
        applications: store.applications,
        scanLog: store.scanLog,
        isScanning,
        hasResumePdf: fs.existsSync(RESUME_PATH)
      });
    }

    if (pathname === '/api/resume' && req.method === 'GET') {
      if (!fs.existsSync(RESUME_PATH)) {
        return sendJson(res, 404, { error: 'Resume PDF not found in workspace' });
      }
      res.writeHead(200, {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `inline; filename="${store.profile.resumeFile || 'Resume-AkshayTiwari.pdf'}"`
      });
      return fs.createReadStream(RESUME_PATH).pipe(res);
    }

    if (pathname === '/api/scan' && req.method === 'POST') {
      const result = await runPortalScan();
      return sendJson(res, 200, result);
    }

    if (pathname === '/api/auto-apply/run' && req.method === 'POST') {
      const result = await runAutoApplyBatch();
      return sendJson(res, 200, result);
    }

    if (pathname === '/api/jobs' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const title = String(body.title || '').trim();
      const company = String(body.company || '').trim();
      const url = String(body.url || '').trim();
      const portal = String(body.portal || 'Manual import').trim();
      const location = String(body.location || store.profile.location).trim();
      const workMode = String(body.workMode || 'Hybrid').trim();
      const description = String(body.description || '').trim();

      if (!title || !company) {
        return sendJson(res, 400, { error: 'Role title and company are required.' });
      }

      const id = makeJobId('manual', url, title, company);
      const now = new Date().toISOString();
      const raw = {
        id,
        sourceId: 'manual',
        portal,
        title,
        company,
        location,
        workMode,
        salary: String(body.salary || '').trim(),
        postedAt: now,
        url,
        tags: ['Imported'],
        description,
        firstSeenAt: now,
        lastSeenAt: now
      };
      const scored = scoreJob(raw, store.profile, store.rules);
      const jobRecord = { ...raw, ...scored };
      store.jobs = [jobRecord, ...store.jobs.filter((j) => j.id !== id)];

      const packet = generateApplicationPacket(jobRecord, store.profile);
      const appRecord = {
        id: `app_${id}`,
        jobId: id,
        title: jobRecord.title,
        company: jobRecord.company,
        portal: jobRecord.portal,
        url: jobRecord.url,
        location: jobRecord.location,
        workMode: jobRecord.workMode,
        matchScore: jobRecord.matchScore,
        matchedSkills: jobRecord.matchedSkills,
        status: 'ready',
        dispatchMode: 'Assisted 1-click',
        coverLetter: packet.coverLetter,
        quickAnswers: packet.quickAnswers,
        notes: '',
        createdAt: now,
        updatedAt: now,
        history: [{ at: now, event: `Imported from ${portal} with tailored packet` }]
      };
      store.applications = [appRecord, ...store.applications.filter((a) => a.jobId !== id)];
      saveStore();
      return sendJson(res, 201, { job: jobRecord, application: appRecord });
    }

    if (pathname === '/api/applications' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const jobId = String(body.jobId || '').trim();
      const status = String(body.status || 'ready').trim();
      const notes = body.notes !== undefined ? String(body.notes) : undefined;
      const coverLetter = body.coverLetter !== undefined ? String(body.coverLetter) : undefined;
      const now = new Date().toISOString();

      let app = store.applications.find((a) => a.jobId === jobId || a.id === body.id);
      if (!app) {
        const job = store.jobs.find((j) => j.id === jobId);
        if (!job) {
          return sendJson(res, 404, { error: 'Vacancy not found' });
        }
        const packet = generateApplicationPacket(job, store.profile);
        app = {
          id: `app_${job.id}`,
          jobId: job.id,
          title: job.title,
          company: job.company,
          portal: job.portal,
          url: job.url,
          location: job.location,
          workMode: job.workMode,
          matchScore: job.matchScore,
          matchedSkills: job.matchedSkills,
          status,
          dispatchMode: 'Assisted 1-click',
          coverLetter: coverLetter || packet.coverLetter,
          quickAnswers: packet.quickAnswers,
          notes: notes || '',
          createdAt: now,
          updatedAt: now,
          history: [{ at: now, event: `Marked ${status}` }]
        };
        store.applications.unshift(app);
      } else {
        if (status && status !== app.status) {
          app.status = status;
          app.history.unshift({ at: now, event: `Status changed to ${status}` });
        }
        if (notes !== undefined) app.notes = notes;
        if (coverLetter !== undefined) app.coverLetter = coverLetter;
        app.updatedAt = now;
      }
      saveStore();
      return sendJson(res, 200, { application: app });
    }

    if (pathname.startsWith('/api/applications/') && req.method === 'DELETE') {
      const id = decodeURIComponent(pathname.replace('/api/applications/', ''));
      const removed = store.applications.find((a) => a.id === id || a.jobId === id);
      if (!removed) {
        return sendJson(res, 404, { error: 'Application not found' });
      }
      store.applications = store.applications.filter((a) => a.id !== removed.id);
      saveStore();
      return sendJson(res, 200, { deleted: removed });
    }

    if (pathname === '/api/feeds/toggle' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const feed = store.feeds.find((f) => f.id === body.id);
      if (!feed) return sendJson(res, 404, { error: 'Feed not found' });
      feed.enabled = Boolean(body.enabled);
      feed.status = feed.enabled ? 'idle' : 'disabled';
      saveStore();
      return sendJson(res, 200, { feed });
    }

    if (pathname === '/api/profile' && req.method === 'PUT') {
      const body = await readJsonBody(req);
      store.profile = {
        ...store.profile,
        fullName: String(body.fullName || store.profile.fullName).trim(),
        primaryRole: String(body.primaryRole || store.profile.primaryRole).trim(),
        location: String(body.location || store.profile.location).trim(),
        email: String(body.email || store.profile.email).trim(),
        phone: String(body.phone || store.profile.phone).trim(),
        portfolio: String(body.portfolio || store.profile.portfolio).trim(),
        targetRoles: Array.isArray(body.targetRoles)
          ? body.targetRoles.map((s) => String(s).trim()).filter(Boolean)
          : store.profile.targetRoles,
        targetLocations: Array.isArray(body.targetLocations)
          ? body.targetLocations.map((s) => String(s).trim()).filter(Boolean)
          : store.profile.targetLocations,
        skills: Array.isArray(body.skills)
          ? body.skills.map((s) => String(s).trim()).filter(Boolean)
          : store.profile.skills
      };
      // Re-score existing jobs with updated profile
      store.jobs = store.jobs
        .map((j) => ({ ...j, ...scoreJob(j, store.profile, store.rules) }))
        .sort((a, b) => b.matchScore - a.matchScore);
      saveStore();
      return sendJson(res, 200, { profile: store.profile, externalPortals: getExternalPortalsPayload() });
    }

    if (pathname === '/api/rules' && req.method === 'PUT') {
      const body = await readJsonBody(req);
      store.rules = {
        ...store.rules,
        autoQueueEnabled: body.autoQueueEnabled !== undefined ? Boolean(body.autoQueueEnabled) : store.rules.autoQueueEnabled,
        minMatchScore: body.minMatchScore !== undefined ? Math.max(10, Math.min(95, Number(body.minMatchScore) || 45)) : store.rules.minMatchScore,
        autoScanMinutes: body.autoScanMinutes !== undefined ? Math.max(5, Math.min(240, Number(body.autoScanMinutes) || 30)) : store.rules.autoScanMinutes,
        excludedKeywords: Array.isArray(body.excludedKeywords)
          ? body.excludedKeywords.map((s) => String(s).trim()).filter(Boolean)
          : store.rules.excludedKeywords,
        applyWebhookUrl: body.applyWebhookUrl !== undefined ? String(body.applyWebhookUrl).trim() : store.rules.applyWebhookUrl,
        adzunaAppId: body.adzunaAppId !== undefined ? String(body.adzunaAppId).trim() : store.rules.adzunaAppId,
        adzunaAppKey: body.adzunaAppKey !== undefined ? String(body.adzunaAppKey).trim() : store.rules.adzunaAppKey
      };
      // Enable Adzuna feed automatically if keys were provided
      const adzunaFeed = store.feeds.find((f) => f.id === 'adzuna_in');
      if (adzunaFeed && store.rules.adzunaAppId && store.rules.adzunaAppKey) {
        adzunaFeed.enabled = true;
      }
      saveStore();
      return sendJson(res, 200, { rules: store.rules });
    }

    // Static files
    const safePath = pathname === '/' ? '/index.html' : pathname;
    const filePath = path.normalize(path.join(PUBLIC_DIR, safePath));
    if (!filePath.startsWith(PUBLIC_DIR)) {
      res.writeHead(403);
      return res.end('Forbidden');
    }
    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
      return fs.createReadStream(filePath).pipe(res);
    }

    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
  } catch (err) {
    sendJson(res, 500, { error: err.message || 'Internal server error' });
  }
});

// Background auto-scan scheduler
let scanTimer = null;
function scheduleNextScan() {
  if (scanTimer) clearTimeout(scanTimer);
  const ms = Math.max(5, Number(store.rules.autoScanMinutes) || 30) * 60 * 1000;
  scanTimer = setTimeout(async () => {
    try {
      await runPortalScan();
    } catch {
      // Keep scheduler alive
    }
    scheduleNextScan();
  }, ms);
}

server.listen(PORT, '127.0.0.1', () => {
  console.log(`RoleDesk running at http://127.0.0.1:${PORT}`);
  scheduleNextScan();
});
