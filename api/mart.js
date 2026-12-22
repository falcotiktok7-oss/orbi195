export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=300');

  if (req.method === 'OPTIONS') return res.status(200).end();

  const { category = '', q = '', currency = '' } = req.query;

  // Auto-detect country via Vercel Geo Header (IN -> INR, Rest of 194 Nations -> USD)
  const detectedCountry = (req.headers['x-vercel-ip-country'] || 'IN').toUpperCase();
  const activeCurrency = currency
    ? currency.toUpperCase()
    : (detectedCountry === 'IN' ? 'INR' : 'USD');

  const formatPrice = (usdAmount) => {
    if (activeCurrency === 'INR') {
      const inr = Math.round(usdAmount * 84);
      return `₹${inr.toLocaleString('en-IN')}`;
    }
    return `$${Number(usdAmount).toFixed(2)}`;
  };

  try {
    // 1. PRIORITY #1: Firebase Firestore Warehouse / Sourced Products
    let warehouseProducts = [];
    const projectId = process.env.FIREBASE_PROJECT_ID;
    const apiKey = process.env.FIREBASE_API_KEY;

    if (projectId && apiKey) {
      try {
        const fsHost = 'https://' + 'googleapis.com';
        const fsUrl = `${fsHost}/v1/projects/${projectId}/databases/(default)/documents/products?key=${apiKey}`;
        const fsRes = await fetch(fsUrl);
        if (fsRes.ok) {
          const fsData = await fsRes.json();
          if (fsData.documents && Array.isArray(fsData.documents)) {
            warehouseProducts = fsData.documents.map((doc, idx) => {
              const f = doc.fields || {};
              const usdVal = parseFloat(f.priceUsd?.stringValue || f.priceUsd?.doubleValue || '12');
              return {
                id: `wh-${idx + 1}`,
                origin: f.origin?.stringValue || 'ORBI195 DIRECT • GLOBAL',
                category: (f.category?.stringValue || 'general').toLowerCase(),
                title: f.title?.stringValue || 'ORBI195 Exclusive Drop',
                price: formatPrice(usdVal),
                image: f.image?.stringValue || ''
              };
            });
          }
        }
      } catch (e) {}
    }

    // 2. PRIORITY #2: High-Margin Global Store Catalog (No Groceries)
    const apiHost = 'https://' + 'dummyjson.com';
    let apiUrl = `${apiHost}/products?limit=60`;

    if (q && q.trim() !== '') {
      apiUrl = `${apiHost}/products/search?q=${encodeURIComponent(q.trim())}&limit=50`;
    } else if (category && category.trim() !== '') {
      apiUrl = `${apiHost}/products/category/${encodeURIComponent(category.trim())}?limit=40`;
    }

    const liveRes = await fetch(apiUrl);
    if (!liveRes.ok) throw new Error('Upstream catalog error');
    const liveData = await liveRes.json();

    // Filter out groceries so only luxury, tech, fashion & decor show up
    const blockedCategories = ['groceries'];
    const filteredRaw = (liveData.products || []).filter(
      (item) => !blockedCategories.includes((item.category || '').toLowerCase())
    );

    const origins = [
      'INDIA • BENGALURU HUB',
      'JAPAN • TOKYO STORE',
      'GERMANY • BERLIN',
      'USA • NEW YORK',
      'SWITZERLAND • GENEVA',
      'SOUTH KOREA • SEOUL',
      'ITALY • MILAN',
      'INDIA • MUMBAI DIRECT'
    ];

    const liveProducts = filteredRaw.map((item, index) => {
      const brandLabel = item.brand ? item.brand.toUpperCase() : origins[index % origins.length];
      return {
        id: `live-${item.id}`,
        origin: `${brandLabel} • ${item.category.toUpperCase()}`,
        category: item.category.toLowerCase(),
        title: item.title,
        price: formatPrice(item.price),
        image: item.images && item.images.length > 0 ? item.images[0] : item.thumbnail
      };
    });

    const combined = [...warehouseProducts, ...liveProducts];

    return res.status(200).json({
      brand: 'ORBI195',
      country: detectedCountry,
      currency: activeCurrency,
      total: combined.length,
      products: combined
    });
  } catch (error) {
    return res.status(500).json({ error: error.message || 'Catalog stream failed' });
  }
}
