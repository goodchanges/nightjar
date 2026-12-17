// The test supplies a synthetic, isolated environment; do not inherit real credentials.
process.stdout.write(`${process.env.GEMINI_API_KEY} ${process.env.OTHER_SECRET} ${process.env.DISCORD_WEBHOOK_URL}`);
process.stderr.write(`${process.env.GH_TOKEN} ${process.env.SONAR_TOKEN} ${process.env.DB_PASSWORD}`);
