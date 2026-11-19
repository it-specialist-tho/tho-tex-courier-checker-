# THO TEX — Courier Fraud Checker (প্রতারক চিনুন)

বাংলাদেশি মোবাইল নম্বর দিয়ে কুরিয়ার ফ্রড চেক করার ওয়েব প্যানেল।
A web panel to check courier fraud using a Bangladeshi mobile number.

- Pathao, SteadFast, RedX, PaperFly, ParcelDex, CarryBee — মোট পার্সেল, সফল ও বাতিলের হিসাব
- বাতিলের হার ৪০%+ হলে bKash ৫০০ টাকা অগ্রিম মডিউল
- ডেমো চিপ: fraud / VIP / warning / new

## Live demo

https://tho-tex-courier-checker.vercel.app/

## নিজের API key দিয়ে চালানো (Run it with your own API key)

এই কোডে **কোনো API key নেই** — key কখনোই repo-তে রাখা হয় না।
There is **no API key in this code** — the key is never committed to the repo.

1. [BD Courier](https://api.bdcourier.com) থেকে নিজের API key নিন। / Get your own API key from BD Courier.
2. `.env.example` কপি করে `.env` বানান, key বসান। / Copy `.env.example` to `.env` and put your key there:

```bash
cp .env.example .env
# .env-এ লিখুন: BDCOURIER_API_KEY=আপনার_key_এখানে
```

3. Vercel-এ deploy করুন, Environment Variable হিসেবে `BDCOURIER_API_KEY` সেট করুন।
   Deploy on Vercel and set `BDCOURIER_API_KEY` as an Environment Variable.

কোডটি `process.env.BDCOURIER_API_KEY` থেকে key পড়ে (`api/check.js`) — key ছাড়া চেক কাজ করবে না।
The code reads the key from `process.env.BDCOURIER_API_KEY` (`api/check.js`) — checking will not work without a key.

## ফাইল

- `index.html` — ফ্রন্টএন্ড (বাংলা UI)
- `api/check.js` — Vercel serverless function (BD Courier API proxy)
- `vercel.json` — `/api.php` → `/api/check` rewrite
- `assets/` — THO TEX লোগো (ব্র্যান্ড অ্যাসেট)

## License

GNU General Public License v3.0 (GPL-3.0) — নিজের key দিয়ে ব্যবহার করুন। / Use it with your own key. See `LICENSE`.
