export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=300');

  if (req.method === 'OPTIONS') return res.status(200).end();

  const { category = '', q = '', currency = '', page = '1' } = req.query;
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limit = 30;
  const skip = (pageNum - 1) * limit;

  const detectedCountry = (req.headers['x-vercel-ip-country'] || 'IN').toUpperCase();
  const activeCurrency = currency ? currency.toUpperCase() : (detectedCountry === 'IN' ? 'INR' : 'USD');

  const formatPrice = (usdAmount) => {
    if (activeCurrency === 'INR') {
      const inr = Math.round(usdAmount * 84);
      return '₹' + inr.toLocaleString('en-IN');
    }
    return '$' + Number(usdAmount).toFixed(2);
  };

  try {
    let warehouseProducts = [];
    const projectId = process.env.FIREBASE_PROJECT_ID;
    const apiKey = process.env.FIREBASE_API_KEY;

    if (pageNum === 1 && projectId && apiKey) {
      try {
        const fsHost = 'https://' + 'googleapis.com';
        const fsUrl = fsHost + '/v1/projects/' + projectId + '/databases/(default)/documents/products?key=' + apiKey;
        const fsRes = await fetch(fsUrl);
        if (fsRes.ok) {
          const fsData = await fsRes.json();
          if (fsData.documents && Array.isArray(fsData.documents)) {
            warehouseProducts = fsData.documents.map((doc, idx) => {
              const f = doc.fields || {};
              const usdVal = parseFloat(f.priceUsd?.stringValue || f.priceUsd?.doubleValue || '15');
              return {
                id: 'wh-' + (idx + 1),
                origin: f.origin?.stringValue || 'VEXA DIRECT • GLOBAL',
                category: (f.category?.stringValue || 'general').toLowerCase(),
                title: f.title?.stringValue || 'VEXA Exclusive Drop',
                description: f.description?.stringValue || '',
                rating: 4.9,
                price: formatPrice(usdVal),
                image: f.image?.stringValue || '',
                images: f.image?.stringValue ? [f.image.stringValue] : []
              };
            });
          }
        }
      } catch (e) {}
    }
    const apiHost = 'https://' + 'dummyjson.com';
    let apiUrl = apiHost + '/products?limit=' + limit + '&skip=' + skip;
    if (q && q.trim() !== '') apiUrl = apiHost + '/products/search?q=' + encodeURIComponent(q.trim()) + '&limit=' + limit + '&skip=' + skip;
    else if (category && category.trim() !== '') apiUrl = apiHost + '/products/category/' + encodeURIComponent(category.trim()) + '?limit=' + limit + '&skip=' + skip;

    const liveRes = await fetch(apiUrl);
    if (!liveRes.ok) throw new Error('Catalog error');
    const liveData = await liveRes.json();

    const blocked = ['groceries', 'kitchen-accessories'];
    const filtered = (liveData.products || []).filter(item => !blocked.includes((item.category || '').toLowerCase()));
    const origins = ['INDIA • BENGALURU HUB', 'JAPAN • TOKYO', 'GERMANY • BERLIN', 'USA • NEW YORK', 'SWISS • GENEVA', 'KOREA • SEOUL'];

    const liveProducts = filtered.map((item, idx) => ({
      id: 'live-' + item.id,
      origin: (item.brand ? item.brand.toUpperCase() : origins[(idx + skip) % origins.length]) + ' • ' + item.category.toUpperCase(),
      category: item.category.toLowerCase(),
      title: item.title,
      description: item.description || '',
      rating: item.rating || 4.8,
      price: formatPrice(item.price),
      image: item.images && item.images.length > 0 ? item.images[0] : item.thumbnail,
      images: item.images && item.images.length > 0 ? item.images : [item.thumbnail]
    }));

    const combined = [...warehouseProducts, ...liveProducts];

    return res.status(200).json({
      brand: 'VEXA',
      country: detectedCountry,
      currency: activeCurrency,
      page: pageNum,
      hasMore: (skip + limit) < (liveData.total || 0),
      products: combined
    });
  } catch (error) {
    return res.status(500).json({ error: error.message || 'Catalog failed' });
  }
}
