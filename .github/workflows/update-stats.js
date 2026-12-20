
const fs = require("node:fs");

const USERNAME = "hmh2406";
const TOKEN = process.env.GH_TOKEN;
const README_PATH = "README.md";

if (!TOKEN) {
  throw new Error("GH_TOKEN is missing.");
}

const year = new Date().getUTCFullYear();

const query = `
  query($login: String!, $from: DateTime!, $to: DateTime!) {
    user(login: $login) {
      contributions: contributionCollection(
        from: $from
        to: $to
      ) {
        totalCommitContributions
      }

      repositories(
        first: 100
        after: null
        privacy: PUBLIC
        ownerAffiliations: OWNER
      ) {
        totalCount
        nodes {
          stargazerCount
        }
      }

      followers {
        totalCount
      }

      following {
        totalCount
      }
    }
  }
`;

async function fetchStats() {
  const from = `${year}-01-01T00:00:00Z`;
  const to = new Date().toISOString();

  const response = await fetch(
    "https://api.github.com/graphql",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        query,
        variables: {
          login: USERNAME,
          from,
          to,
        },
      }),
    }
  );

  if (!response.ok) {
    throw new Error(
      `GitHub API returned ${response.status}`
    );
  }

  const result = await response.json();

  if (result.errors) {
    throw new Error(
      JSON.stringify(result.errors, null, 2)
    );
  }

  const user = result.data?.user;

  if (!user) {
    throw new Error("GitHub user not found.");
  }

  const repositories = user.repositories;

  const totalStars = repositories.nodes.reduce(
    (sum, repo) => sum + repo.stargazerCount,
    0
  );

  return {
    COMMIT_YEAR: year,
    TOTAL_COMMITS:
      user.contributions.totalCommitContributions,
    PUBLIC_REPOS: repositories.totalCount,
    FOLLOWERS: user.followers.totalCount,
    FOLLOWING: user.following.totalCount,
    TOTAL_STARS: totalStars,
  };
}

function updateReadme(stats) {
  let content = fs.readFileSync(
    README_PATH,
    "utf8"
  );

  for (const [key, value] of Object.entries(stats)) {
    const pattern = new RegExp(
      `(<!-- ${key} -->)\\s*\\d+`
    );

    if (!pattern.test(content)) {
      throw new Error(
        `Marker not found: ${key}`
      );
    }

    content = content.replace(
      pattern,
      `$1${value}`
    );
  }

  fs.writeFileSync(
    README_PATH,
    content,
    "utf8"
  );
}

async function main() {
  console.log("Fetching GitHub statistics...");

  const stats = await fetchStats();

  console.log("Statistics received:");
  console.table(stats);

  updateReadme(stats);

  console.log("README.md updated successfully.");
}

main().catch((error) => {
  console.error("Update failed:", error);
  process.exit(1);
});
