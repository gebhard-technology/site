# Contact form worker

The contact form on the main page posts to this Cloudflare Worker. It checks the
form (name, email, message; a hidden spam trap; Cloudflare Turnstile), then emails
the message to Becca through Cloudflare Email Routing. Nothing is stored or logged,
and there is no tracking. Free on Cloudflare's free plan.

## One-time setup (about 15 minutes, Cloudflare dashboard)

1. **Email Routing:** Cloudflare dashboard, gebhardtechnology.com, **Email**, **Email Routing**: enable it.
   Then **Destination addresses**: add and verify becca@gebhardtechnology.com (click the link Cloudflare emails).
   If the domain's email is hosted elsewhere (for example Google Workspace), Email Routing changes the MX records;
   check with Becca before enabling, or verify a different inbox as the destination and set TO_ADDRESS to it.
2. **Turnstile:** dashboard, **Turnstile**, **Add widget**: name "Contact form", hostname gebhardtechnology.com,
   mode "Managed". Copy the **site key** (public) and the **secret key**.
3. **Deploy the worker** (from a Mac with Node installed, in this folder):

       npx wrangler login
       npx wrangler secret put TURNSTILE_SECRET     # paste the Turnstile secret key
       npx wrangler deploy

   Wrangler prints the worker's URL, for example https://gebhard-contact.<your-subdomain>.workers.dev.
4. **Point the page at it:** in `index.html`, replace both `WORKER_URL` with that URL and
   `TURNSTILE_SITE_KEY` with the site key. Commit and push; GitHub Pages republishes the site.
5. **Test:** send yourself a message from the live site.

Never commit the Turnstile secret key; it lives only in Cloudflare (`wrangler secret put`).
