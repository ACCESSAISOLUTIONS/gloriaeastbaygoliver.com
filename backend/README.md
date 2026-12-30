# Visitor dashboard

- `dashboard/`: the page Gloria opens at www.gloriaeastbaygoliver.com/dashboard/ (sample numbers while `API` in `data.js` is empty)
- `js/track.js`: counts visits and clicks on the public pages (off while `COLLECT` is empty, and not yet linked from them)
- `backend/worker.js` and `schema.sql`: the Cloudflare Worker and D1 database that store the counts

To switch on: create a D1 database and run `schema.sql`; deploy `worker.js` with the database bound as `DB`; add the secret `DASHBOARD_PASSWORD` in Cloudflare; put the Worker address in `API` and `COLLECT`; add `<script src="js/track.js"></script>` to the end of `index.html` and `book.html`.
