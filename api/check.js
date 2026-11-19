// THO TEX - Courier Fraud Checker API (Vercel Serverless Function)
// Proxies to https://api.bdcourier.com/courier-check
// API key is read from process.env.BDCOURIER_API_KEY - never hardcoded here.
const API_URL = 'https://api.bdcourier.com/courier-check';
const CHECK_URL = 'https://api.bdcourier.com/check-connection';

// Tiny in-memory cache (per warm instance only): an identical phone re-checked
// within 60s reuses the last successful upstream result. The data describes
// the phone number, not the requester, so keying by phone is safe.
const checkCache = new Map();
const CACHE_TTL_MS = 60 * 1000;

function demoData(type, phone) {
  const logos = {
    pathao: 'https://api.bdcourier.com/c-logo/pathao-logo.png',
    steadfast: 'https://api.bdcourier.com/c-logo/steadfast-logo.png',
    redx: 'https://api.bdcourier.com/c-logo/redx-logo.png',
    paperfly: 'https://api.bdcourier.com/c-logo/paperfly-logo.png',
    carrybee: 'https://api.bdcourier.com/c-logo/carrybee-logo.webp',
    parceldex: 'https://api.bdcourier.com/c-logo/parceldex-logo.png',
  };
  if (type === 'fraud' || type === 'danger') {
    return {
      status: 'success', phone, is_demo: true,
      data: {
        pathao: { name: 'Pathao', logo: logos.pathao, total_parcel: 32, success_parcel: 12, cancelled_parcel: 20, success_ratio: 37.5 },
        steadfast: { name: 'SteadFast', logo: logos.steadfast, total_parcel: 28, success_parcel: 9, cancelled_parcel: 19, success_ratio: 32.14 },
        redx: { name: 'Redx', logo: logos.redx, total_parcel: 16, success_parcel: 6, cancelled_parcel: 10, success_ratio: 37.5 },
        paperfly: { name: 'PaperFly', logo: logos.paperfly, total_parcel: 12, success_parcel: 4, cancelled_parcel: 8, success_ratio: 33.33 },
        carrybee: { name: 'CarryBee', logo: logos.carrybee, total_parcel: 8, success_parcel: 3, cancelled_parcel: 5, success_ratio: 37.5 },
        parceldex: { name: 'ParcelDex', logo: logos.parceldex, total_parcel: 0, success_parcel: 0, cancelled_parcel: 0, success_ratio: 0 },
        summary: { total_parcel: 96, success_parcel: 34, cancelled_parcel: 62, success_ratio: 35.42 },
      },
      reports: [
        { id: 'rep-01', name: 'আরিফুল ইসলাম', details: 'পার্সেল বুকিং দিয়ে ডেলিভারিম্যানের ফোন রিসিভ করে না। বারবার ডেলিভারি ডেট পিছিয়ে শেষে রিটার্ন করে।', created_at: new Date(Date.now() - 3 * 86400000).toISOString(), courierLogo: logos.steadfast, courierName: 'SteadFast' },
        { id: 'rep-02', name: 'অজ্ঞাত ক্রেতা', details: 'প্যাকেট খুলে দেখে পছন্দ হয়নি বলে ফেরত দিয়েছে। অগ্রিম টাকা না নিয়ে পার্সেল পাঠাবেন না।', created_at: new Date(Date.now() - 14 * 86400000).toISOString(), courierLogo: logos.pathao, courierName: 'Pathao' },
      ],
    };
  }
  if (type === 'vip' || type === 'good') {
    return {
      status: 'success', phone, is_demo: true,
      data: {
        pathao: { name: 'Pathao', logo: logos.pathao, total_parcel: 65, success_parcel: 62, cancelled_parcel: 3, success_ratio: 95.38 },
        steadfast: { name: 'SteadFast', logo: logos.steadfast, total_parcel: 84, success_parcel: 81, cancelled_parcel: 3, success_ratio: 96.43 },
        redx: { name: 'Redx', logo: logos.redx, total_parcel: 30, success_parcel: 29, cancelled_parcel: 1, success_ratio: 96.67 },
        paperfly: { name: 'PaperFly', logo: logos.paperfly, total_parcel: 20, success_parcel: 19, cancelled_parcel: 1, success_ratio: 95 },
        summary: { total_parcel: 199, success_parcel: 191, cancelled_parcel: 8, success_ratio: 95.98 },
      },
      reports: [],
    };
  }
  if (type === 'warning') {
    return {
      status: 'success', phone, is_demo: true,
      data: {
        pathao: { name: 'Pathao', logo: logos.pathao, total_parcel: 40, success_parcel: 27, cancelled_parcel: 13, success_ratio: 67.5 },
        steadfast: { name: 'SteadFast', logo: logos.steadfast, total_parcel: 30, success_parcel: 19, cancelled_parcel: 11, success_ratio: 63.33 },
        summary: { total_parcel: 70, success_parcel: 46, cancelled_parcel: 24, success_ratio: 65.71 },
      },
      reports: [],
    };
  }
  return {
    status: 'success', phone, is_demo: true,
    data: {
      pathao: { name: 'Pathao', logo: logos.pathao, total_parcel: 0, success_parcel: 0, cancelled_parcel: 0, success_ratio: 0 },
      steadfast: { name: 'SteadFast', logo: logos.steadfast, total_parcel: 0, success_parcel: 0, cancelled_parcel: 0, success_ratio: 0 },
      summary: { total_parcel: 0, success_parcel: 0, cancelled_parcel: 0, success_ratio: 0 },
    },
    reports: [],
  };
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const apiKey = process.env.BDCOURIER_API_KEY;
  let body = {};
  try {
    body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  } catch { body = {}; }
  const action = (req.query && req.query.action) || body.action || 'check';
  const phoneRaw = body.phone || req.query.phone || '';

  if (action === 'check-connection') {
    if (!apiKey) return res.status(500).json({ status: 'error', message: 'API key is not configured' });
    try {
      const r = await fetch(CHECK_URL, { headers: { Authorization: 'Bearer ' + apiKey, Accept: 'application/json' }, signal: AbortSignal.timeout(15000) });
      const text = await r.text();
      try { return res.status(r.status).json(JSON.parse(text)); } catch { return res.status(r.status).send(text); }
    } catch (e) {
      return res.status(500).json({ status: 'error', message: 'কানেকশন টেস্ট ব্যর্থ হয়েছে: ' + e.message });
    }
  }

  if (req.query.demo || body.demo) {
    const demoType = req.query.demo || body.demo || 'fraud';
    let clean = String(phoneRaw).replace(/[^0-9]/g, '');
    if (clean.startsWith('880')) clean = clean.slice(2);
    return res.status(200).json(demoData(demoType, clean || '01712345678'));
  }

  let cleanPhone = String(phoneRaw).replace(/[^0-9]/g, '');
  if (cleanPhone.startsWith('880')) cleanPhone = cleanPhone.slice(2);
  if (!cleanPhone || cleanPhone.length < 10) {
    return res.status(400).json({ status: 'error', message: 'দয়া করে একটি সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন (যেমন: 017xxxxxxxx)' });
  }
  if (cleanPhone.length === 10 && cleanPhone.startsWith('1')) cleanPhone = '0' + cleanPhone;
  if (!apiKey) return res.status(500).json({ status: 'error', message: 'API key is not configured' });

  const cached = checkCache.get(cleanPhone);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return res.status(200).json({ ...cached.data, phone: cleanPhone });
  }

  try {
    const r = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + apiKey, Accept: 'application/json' },
      body: JSON.stringify({ phone: cleanPhone }),
      signal: AbortSignal.timeout(20000),
    });
    const text = await r.text();
    let decoded;
    try { decoded = JSON.parse(text); } catch {
      return res.status(502).json({ status: 'error', message: 'API থেকে অপ্রত্যাশিত রেসপন্স এসেছে।', raw: text });
    }
    decoded.phone = cleanPhone;
    if (decoded && decoded.status === 'success' && r.status === 200) {
      if (checkCache.size > 200) checkCache.clear();
      checkCache.set(cleanPhone, { data: decoded, ts: Date.now() });
    }
    return res.status(r.status).json(decoded);
  } catch (e) {
    return res.status(500).json({ status: 'error', message: 'সার্ভার কানেকশন ত্রুটি: ' + e.message, phone: cleanPhone });
  }
};
