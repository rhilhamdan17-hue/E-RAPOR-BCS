let cachedApp = null;

export default async function handler(req, res) {
  try {
    if (!cachedApp) {
      const mod = await import('../server-dist/app.mjs');
      cachedApp = mod.default || mod.app;
    }
    return cachedApp(req, res);
  } catch (err) {
    console.error('Vercel serverless boot/runtime error:', err);
    const detail = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(
      JSON.stringify({
        error: `Serverless backend gagal dijalankan: ${detail}`,
      })
    );
  }
}
