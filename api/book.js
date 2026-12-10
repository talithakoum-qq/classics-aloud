const allowed = new Set([11,1661,49010,17396,55,1232,1497,1404,829,996,1524,3207,8800,34901]);

module.exports = async function handler(request, response) {
  const id = Number(request.query.id);
  if (!allowed.has(id)) return response.status(400).send('Unknown book');

  try {
    const source = await fetch(`https://www.gutenberg.org/cache/epub/${id}/pg${id}.txt`);
    if (!source.ok) return response.status(502).send('Gutenberg text unavailable');
    response.setHeader('Content-Type', 'text/plain; charset=utf-8');
    response.setHeader('Cache-Control', 'public, s-maxage=86400, stale-while-revalidate=604800');
    return response.status(200).send((await source.text()).slice(0, 120000));
  } catch {
    return response.status(502).send('Gutenberg text unavailable');
  }
};
