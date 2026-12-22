export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Cache-Control', 's-maxage=120, stale-while-revalidate=600');

  if (req.method === 'OPTIONS') return res.status(200).end();

  const { category = '', q = '' } = req.query;

  try {
    // 1. PRIORITY #1: YOUR OWN HIGH-MARGIN WAREHOUSE / ALIBABA-SOURCED INVENTORY (FIREBASE)
    // Future me jab aap Firebase me saste sourced products + apna profit margin add karenge,
    // wo yahan se sabse upar (#1) live honge.
    let warehouseProducts = [];
    const projectId = process.env.FIREBASE_PROJECT_ID;
    const apiKey = process.env.FIREBASE_API_KEY;

    if (projectId && apiKey) {
      try {
        const fsUrl = `https://googleapis.com{projectId}/databases/(default)/documents/products?key=${apiKey}`;
        const fsRes = await fetch(fsUrl);
        if (fsRes.ok) {
          const fsData = await fsRes.json();
          if (fsData.documents && Array.isArray(fsData.documents)) {
            warehouseProducts = fsData.documents.map((doc, idx) => {
              const f = doc.fields || {};
              return {
                id: `wh-${idx + 1}`,
                origin: f.origin?.stringValue || 'ORBI195 DIRECT • GLOBAL',
                category: (f.category?.stringValue || 'general').toLowerCase(),
                title: f.title?.stringValue || 'ORBI195 Exclusive Item',
                price: f.price?.stringValue || '₹999',
                image: f.image?.stringValue || ''
              };
            });
          }
        }
      } catch (e) {}
    }

    // 2. PRIORITY #2: AUTO-LISTED LIVE CATALOG (Complete DummyJSON Endpoint)
    let apiUrl = 'https://dummyjson.com';
    if (q && q.trim() !== '') {
      apiUrl = `https://dummyjson.com{encodeURIComponent(q.trim())}&limit=40`;
    } else if (category && category.trim() !== '') {
      apiUrl = `https://dummyjson.com{encodeURIComponent(category.trim())}?limit=40`;
    }

    const liveRes = await fetch(apiUrl);
    const liveData = await liveRes.json();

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

    const liveProducts = (liveData.products || []).map((item, index) => {
      const inrPrice = Math.round(item.price * 84);
      const brandLabel = item.brand ? item.brand.toUpperCase() : origins[index % origins.length];
      return {
        id: `live-${item.id}`,
        origin: `${brandLabel} • ${item.category.toUpperCase()}`,
        category: item.category.toLowerCase(),
        title: item.title,
        price: `₹${inrPrice.toLocaleString('en-IN')}`,
        image: item.images && item.images.length > 0 ? item.images[0] : item.thumbnail
      };
    });

    const combined = [...warehouseProducts, ...liveProducts];

    return res.status(200).json({
      brand: 'ORBI195',
      total: combined.length,
      products: combined
    });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to stream live products' });
  }
}
