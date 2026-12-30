# Visitor dashboard

- `dashboard/`: the private page at www.gloriaeastbaygoliver.com/dashboard/ (raise the `?v=` numbers in its index.html when a file changes)
- `js/track.js`: counts visits, clicks and time on the public pages
- `backend/worker.js` and `schema.sql`: the Cloudflare Worker `eastbayg-visitors` and its D1 database of the same name, bound as `DB`. The secret `DASHBOARD_PASSWORD` is set in Cloudflare; nobody can sign in until it exists.

The owner's visits are never counted: signing in to the dashboard marks that browser, and skips the internet connection it was opened from for a week at a time. To deploy a Worker change, paste `worker.js` into the Worker's editor in Cloudflare. Changing the password signs every browser out.

To check what is stored, open the D1 database's Console in Cloudflare and run `SELECT * FROM visits ORDER BY id DESC LIMIT 20`.
