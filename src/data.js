// Reads one year of public contributions. A token adds languages, pull requests and stars.
const QUERY = `query($login: String!) { user(login: $login) {
  contributionsCollection {
    totalCommitContributions totalIssueContributions totalPullRequestContributions totalPullRequestReviewContributions restrictedContributionsCount
    contributionCalendar { weeks { contributionDays { date contributionCount } } }
    commitContributionsByRepository(maxRepositories: 100) { contributions { totalCount } repository { primaryLanguage { name color } } }
  }
  repositories(first: 100, ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC, orderBy: { field: STARGAZERS, direction: DESC }) { nodes { stargazerCount } }
} }`;

export async function fetchYear(login, token) {
  if (!/^[a-z\d](?:[a-z\d-]{0,38})$/i.test(login)) throw new Error(`"${login}" is not a GitHub user name`);
  return token ? fromApi(login, token) : { login, days: fromPage(await page(login)) };
}

async function fromApi(login, token) {
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { authorization: `bearer ${token}`, "content-type": "application/json", "user-agent": "yearform" },
    body: JSON.stringify({ query: QUERY, variables: { login } }),
  });
  if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
  const { data, errors } = await res.json();
  if (!data?.user) throw new Error(errors?.[0]?.message ?? `no user called ${login}`);
  const c = data.user.contributionsCollection, langs = new Map();
  for (const { contributions, repository } of c.commitContributionsByRepository) {
    const l = repository.primaryLanguage;
    if (l) langs.set(l.name, { name: l.name, color: l.color ?? "#8b949e", n: (langs.get(l.name)?.n ?? 0) + contributions.totalCount });
  }
  return {
    login,
    days: c.contributionCalendar.weeks.flatMap((w) => w.contributionDays).map((d) => ({ date: d.date, n: d.contributionCount })),
    languages: [...langs.values()].sort((a, b) => b.n - a.n),
    commits: c.totalCommitContributions,
    pulls: c.totalPullRequestContributions,
    reviews: c.totalPullRequestReviewContributions,
    issues: c.totalIssueContributions,
    private: c.restrictedContributionsCount,
    stars: data.user.repositories.nodes.reduce((s, r) => s + r.stargazerCount, 0),
  };
}

async function page(login) {
  const res = await fetch(`https://github.com/users/${login}/contributions`, { headers: { "user-agent": "yearform" } });
  if (!res.ok) throw new Error(res.status === 404 ? `no user called ${login}` : `GitHub answered ${res.status}`);
  return res.text();
}

export function fromPage(html) {
  const counts = new Map([...html.matchAll(/<tool-tip[^>]*\sfor="([^"]+)"[^>]*>\s*([\d,]+|No) contribution/g)].map((m) => [m[1], m[2] === "No" ? 0 : Number(m[2].replaceAll(",", ""))]));
  const days = [...html.matchAll(/<td[^>]*data-date="([\d-]+)"[^>]*>/g)].map((m) => ({ date: m[1], n: counts.get(m[0].match(/\sid="([^"]+)"/)?.[1]) ?? 0 }));
  if (!days.length) throw new Error("no contribution calendar on the page");
  return days.sort((a, b) => (a.date < b.date ? -1 : 1));
}

export function summary(days) {
  let run = 0, streak = 0, sum = 0, top = 0;
  const week = Array(7).fill(0), months = new Map();
  for (const { date, n } of days) {
    streak = Math.max(streak, (run = n ? run + 1 : 0));
    const weekday = new Date(date).getUTCDay();
    week[(weekday + 6) % 7] += n;
    top = Math.max(top, (sum = weekday ? sum + n : n)); // the best week, from Sunday to Saturday like in the calendar on GitHub
    months.set(date.slice(0, 7), (months.get(date.slice(0, 7)) ?? 0) + n);
  }
  const best = days.reduce((a, b, i) => (b.n > days[a].n ? i : a), 0);
  return {
    total: days.reduce((s, d) => s + d.n, 0),
    active: days.filter((d) => d.n).length,
    streak, week, best, top,
    month: [...months].reduce((a, b) => (b[1] > a[1] ? b : a))[0],
  };
}
