export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 's-maxage=900, stale-while-revalidate=1800');

  const geo = (req.headers['x-vercel-ip-country'] || 'US').toUpperCase();

  try {
    const rssUrl = `https://google.com{encodeURIComponent(geo)}`;
    const response = await fetch(rssUrl, {
      headers: { 'User-Agent': 'Mozilla/5.0' }
    });

    if (response.ok) {
      const xml = await response.text();
      const matches = [...xml.matchAll(/<title><!\[CDATA\[(.*?)\]\]><\/title>|<title>(.*?)<\/title>/g)];
      const liveTrends = matches
        .map(m => (m[1] || m[2] || '').trim())
        .filter(t => t && !t.toLowerCase().includes('daily search trends'))
        .slice(0, 8);

      if (liveTrends.length >= 4) {
        return res.status(200).json({ source: 'google-trends', geo, trends: liveTrends });
      }
    }
  } catch (e) {}

  return res.status(200).json({
    source: 'global-ecommerce-trends',
    geo,
    trends: ['iPhone 16 Pro', 'Smart Watch', 'Wireless Earbuds', 'Sneakers', 'Luxury Perfume', 'Gaming Laptop', 'Sunglasses']
  });
}
