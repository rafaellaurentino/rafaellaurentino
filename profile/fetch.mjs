import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const CONFIG_PATH = resolve(__dirname, 'config.json');
const OUTPUT_PATH = resolve(__dirname, 'data', 'github.json');

const LEVEL_MAP = {
  NONE: 0,
  FIRST_QUARTILE: 1,
  SECOND_QUARTILE: 2,
  THIRD_QUARTILE: 3,
  FOURTH_QUARTILE: 4,
};

async function graphql(token, query, variables = {}) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'profile-cards-fetcher',
    },
    body: JSON.stringify({ query, variables }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`GitHub GraphQL HTTP ${res.status}: ${text}`);
  }

  const json = await res.json();
  if (json.errors && json.errors.length > 0) {
    throw new Error(`GitHub GraphQL errors: ${JSON.stringify(json.errors)}`);
  }
  return json.data;
}

export function computeStreaks(weeks) {
  const days = weeks.flat().sort((a, b) => a.date.localeCompare(b.date));
  if (days.length === 0) {
    return {
      current: { length: 0, start: null, end: null },
      longest: { length: 0, start: null, end: null, dates: [] },
    };
  }

  // Longest streak
  let bestLen = 0;
  let bestStart = null;
  let bestEnd = null;
  let bestDates = [];

  let runLen = 0;
  let runStart = null;
  let runDates = [];

  for (const d of days) {
    if (d.count > 0) {
      if (runLen === 0) runStart = d.date;
      runLen++;
      runDates.push(d.date);
      if (runLen >= bestLen) {
        bestLen = runLen;
        bestStart = runStart;
        bestEnd = d.date;
        bestDates = [...runDates];
      }
    } else {
      runLen = 0;
      runStart = null;
      runDates = [];
    }
  }

  // Current streak: start from the last day, or the day before if today has 0
  let idx = days.length - 1;
  if (idx >= 0 && days[idx].count === 0) {
    idx--;
  }
  let curLen = 0;
  let curStart = null;
  let curEnd = idx >= 0 && days[idx].count > 0 ? days[idx].date : null;
  while (idx >= 0 && days[idx].count > 0) {
    curLen++;
    curStart = days[idx].date;
    idx--;
  }

  return {
    current: { length: curLen, start: curStart, end: curEnd },
    longest: { length: bestLen, start: bestStart, end: bestEnd, dates: bestDates },
  };
}

async function main() {
  const token = process.env.GITHUB_TOKEN?.trim();
  if (!token) {
    console.log('GITHUB_TOKEN is not set. Skipping live GitHub fetch (renderer will use existing data or sample data).');
    process.exit(0);
  }

  const config = JSON.parse(await readFile(CONFIG_PATH, 'utf8'));
  const login = config.username;

  const mainQuery = `
    query ($login: String!) {
      user(login: $login) {
        login
        name
        followers { totalCount }
        pullRequests(states: [OPEN, CLOSED, MERGED]) { totalCount }
        issues(states: [OPEN, CLOSED]) { totalCount }
        contributionsCollection {
          contributionYears
          totalCommitContributions
          totalPullRequestContributions
          totalIssueContributions
          restrictedContributionsCount
          contributionCalendar {
            totalContributions
            weeks {
              contributionDays {
                date
                contributionCount
                contributionLevel
                weekday
              }
            }
          }
        }
      }
    }
  `;

  const mainData = await graphql(token, mainQuery, { login });
  const user = mainData.user;
  if (!user) {
    throw new Error(`GitHub user "${login}" not found.`);
  }

  // Fetch all owned non-fork public repositories (paginated)
  const repoQuery = `
    query ($login: String!, $cursor: String) {
      user(login: $login) {
        repositories(
          first: 100
          after: $cursor
          ownerAffiliations: OWNER
          isFork: false
          privacy: PUBLIC
          orderBy: { field: UPDATED_AT, direction: DESC }
        ) {
          totalCount
          pageInfo { hasNextPage endCursor }
          nodes {
            name
            stargazerCount
            languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
              edges {
                size
                node {
                  name
                  color
                }
              }
            }
          }
        }
      }
    }
  `;

  let cursor = null;
  let totalRepos = 0;
  const repoNodes = [];
  while (true) {
    const repoData = await graphql(token, repoQuery, { login, cursor });
    const repoConn = repoData.user.repositories;
    totalRepos = repoConn.totalCount;
    repoNodes.push(...repoConn.nodes);
    if (!repoConn.pageInfo.hasNextPage) break;
    cursor = repoConn.pageInfo.endCursor;
  }

  // Sum all-time commits across contributionYears
  const years = user.contributionsCollection.contributionYears ?? [];
  let totalCommits = user.contributionsCollection.totalCommitContributions;
  if (years.length > 0) {
    const yearAliases = years
      .map(
        (y) => `
        y${y}: contributionsCollection(from: "${y}-01-01T00:00:00Z", to: "${y}-12-31T23:59:59Z") {
          totalCommitContributions
          restrictedContributionsCount
        }
      `
      )
      .join('\n');
    const yearQuery = `query ($login: String!) { user(login: $login) { ${yearAliases} } }`;
    const yearData = await graphql(token, yearQuery, { login });
    totalCommits = years.reduce((sum, y) => {
      const col = yearData.user[`y${y}`];
      return sum + (col?.totalCommitContributions ?? 0);
    }, 0);
  }

  const stars = repoNodes.reduce((sum, r) => sum + (r.stargazerCount ?? 0), 0);

  // Aggregate languages
  const langMap = new Map();
  for (const repo of repoNodes) {
    for (const edge of repo.languages?.edges ?? []) {
      const name = edge.node.name;
      const existing = langMap.get(name) ?? { name, size: 0, color: edge.node.color || null };
      existing.size += edge.size;
      if (!existing.color && edge.node.color) existing.color = edge.node.color;
      langMap.set(name, existing);
    }
  }
  const languages = [...langMap.values()].sort((a, b) => b.size - a.size);

  const cal = user.contributionsCollection.contributionCalendar;
  const weeks = cal.weeks.map((w) =>
    w.contributionDays.map((d) => ({
      date: d.date,
      count: d.contributionCount,
      level: LEVEL_MAP[d.contributionLevel] ?? 0,
      weekday: d.weekday,
    }))
  );

  const streaks = computeStreaks(weeks);

  const payload = {
    username: user.login,
    fetchedAt: new Date().toISOString(),
    isSample: false,
    stats: {
      commits: totalCommits,
      prs: Math.max(user.pullRequests.totalCount, user.contributionsCollection.totalPullRequestContributions),
      issues: Math.max(user.issues.totalCount, user.contributionsCollection.totalIssueContributions),
      stars,
      repos: totalRepos,
      followers: user.followers.totalCount,
    },
    languages,
    calendar: {
      totalContributions: cal.totalContributions,
      weeks,
    },
    streaks,
  };

  await mkdir(dirname(OUTPUT_PATH), { recursive: true });
  await writeFile(OUTPUT_PATH, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  console.log(`Saved GitHub data for ${login} to ${OUTPUT_PATH}`);
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  main().catch((err) => {
    console.error('Failed to fetch GitHub data:', err.message);
    process.exit(1);
  });
}
