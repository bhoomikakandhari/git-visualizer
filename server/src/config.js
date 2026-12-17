export const config = {
  port: process.env.PORT || 4000,
  host: process.env.HOST?.trim() || undefined,
  mongoUrl: process.env.MONGO_URL || 'mongodb://localhost:27017/gitviz',
  redisUrl: process.env.REDIS_URL || 'redis://localhost:6379',
  githubToken: process.env.GITHUB_TOKEN || '',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  maxRepoKb: Number(process.env.MAX_REPO_KB || 500000),
  maxCommits: Number(process.env.MAX_COMMITS || 30000),
};