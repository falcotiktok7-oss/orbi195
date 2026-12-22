export default async function handler(req, res) {
  // CORS headers for PWA & Android APK access
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=300');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const { category = '', q = '' } = req.query;

  try {
    // =========================================================================
    // PRIORITY #1: YOUR OWN FIREBASE FIRESTORE WAREHOUSE PRODUCTS
    // Future me jab aap Firebase set up karein, Vercel Environment Variables me
    // FIREBASE_PROJECT_ID aur FIREBASE_API_KEY add karte hi ye automatically live ho jayega.
    // =========================================================================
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
                priority: 1,
                origin: f.origin?.stringValue || 'ORBI195 WAREHOUSE • INDIA',
                category: (f.category?.stringValue || 'general').toLowerCase(),
                title: f.title?.stringValue || 'ORBI195 Exclusive Product',
                price: f.price?.stringValue || '₹999',
                image: f.image?.stringValue || 'https://unsplash.com'
              };
            });
          }
        }
      } catch (fsErr) {
        console.error('Firestore fetch skipped:', fsErr.message);
      }
    }

    // =========================================================================
    // PRIORITY #2: AUTO-LISTED GLOBAL & INDIAN CURATED CATALOG
    // =========================================================================
    const globalAndIndianCatalog = [
      {
        id: 'in-101',
        priority: 2,
        origin: 'INDIA • JAIPUR CRAFT',
        category: 'indian-craft',
        title: 'Handcrafted Brass & Walnut Desk Organizer',
        price: '₹1,499',
        image: 'https://unsplash.com'
      },
      {
        id: 'gl-201',
        priority: 2,
        origin: 'JAPAN • TOKYO TECH',
        category: 'electronics',
        title: 'Minimalist ANC Wireless Studio Headphones',
        price: '₹8,999',
        image: 'https://unsplash.com'
      },
      {
        id: 'in-102',
        priority: 2,
        origin: 'INDIA • KASHMIR LOOM',
        category: 'fashion',
        title: 'Pure Merino & Pashmina Heritage Stole',
        price: '₹3,250',
        image: 'https://unsplash.com'
      },
      {
        id: 'gl-202',
        priority: 2,
        origin: 'GERMANY • BERLIN HOME',
        category: 'home',
        title: 'Matte Black Pour-Over Thermal Coffee Carafe',
        price: '₹2,799',
        image: 'https://unsplash.com'
      },
      {
        id: 'gl-203',
        priority: 2,
        origin: 'SWITZERLAND • GENEVA',
        category: 'fashion',
        title: 'Chronograph Sapphire Matte Steel Watch',
        price: '₹12,499',
        image: 'https://unsplash.com'
      },
      {
        id: 'in-103',
        priority: 2,
        origin: 'INDIA • BENGALURU LABS',
        category: 'electronics',
        title: 'GaN 100W Multi-Nation Fast Travel Charger',
        price: '₹2,499',
        image: 'https://unsplash.com'
      },
      {
        id: 'gl-204',
        priority: 2,
        origin: 'SOUTH KOREA • SEOUL',
        category: 'home',
        title: 'Ambient Smart Desk Light Bar with Touch Dimmer',
        price: '₹3,499',
        image: 'https://unsplash.com'
      },
      {
        id: 'in-104',
        priority: 2,
        origin: 'INDIA • KANPUR LEATHER',
        category: 'fashion',
        title: 'Full-Grain Vegetable Tanned Weekender Duffle',
        price: '₹5,899',
        image: 'https://unsplash.com'
      }
    ];

    // Merge Priority #1 (Firestore Warehouse) first, then Priority #2 (Global/Indian Catalog)
    let allProducts = [...warehouseProducts, ...globalAndIndianCatalog];

    // Filter by category if requested
    if (category && category.trim() !== '') {
      const catLower = category.toLowerCase();
      allProducts = allProducts.filter(item => item.category === catLower);
    }

    // Filter by search query if requested
    if (q && q.trim() !== '') {
      const queryLower = q.toLowerCase();
      allProducts = allProducts.filter(
        item =>
          item.title.toLowerCase().includes(queryLower) ||
          item.origin.toLowerCase().includes(queryLower) ||
          item.category.toLowerCase().includes(queryLower)
      );
    }

    return res.status(200).json({
      brand: 'ORBI195',
      tagline: '195 Nations • One Store',
      warehouseCount: warehouseProducts.length,
      total: allProducts.length,
      products: allProducts
    });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to load ORBI195 catalog' });
  }
}

