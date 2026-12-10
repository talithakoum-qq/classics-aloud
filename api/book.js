const allowed = new Set([11,1661,49010,17396,55,1232,1497,1404,829,996,1524,3207,8800,34901]);

module.exports = async function handler(request, response) {
  const id = Number(request.query.id);
  if (!allowed.has(id)) return response.status(400).send('Unknown book');

  const sources = [
    `https://www.gutenberg.org/cache/epub/${id}/pg${id}.txt`,
    `https://www.gutenberg.org/files/${id}/${id}-0.txt`,
    `https://www.gutenberg.org/files/${id}/${id}.txt`
  ];
  for (const url of sources) {
    try {
      const source = await fetch(url, { signal: AbortSignal.timeout(8000) });
      if (!source.ok) continue;
      const text = await source.text();
      if (text.length < 1000 || !/PROJECT GUTENBERG EBOOK/i.test(text)) continue;
      response.setHeader('Content-Type', 'text/plain; charset=utf-8');
      response.setHeader('Cache-Control', 'public, s-maxage=86400, stale-while-revalidate=604800');
      return response.status(200).send(text);
    } catch {
      // A different official text URL may still be available.
    }
  }
  return response.status(502).send('Gutenberg text unavailable');
};
