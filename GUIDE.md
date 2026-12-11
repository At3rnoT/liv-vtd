# Your website: setup and everyday editing

## Part 1: One-time setup (about 30 minutes, free apart from your domain)

1. Create an account at https://github.com
2. Click **+** (top right) → **New repository**. Name it `livtd-web`, choose **Public**, then **Create repository**.
   Public means anyone can see the files, including unpublished drafts.
3. Upload this whole folder: on the empty repository page click **uploading an existing file**, drag in
   everything *inside* the `livtd-web` folder, then **Commit changes**.
   - Two items start with a dot and are essential: `.github` and `.pages.yml`. On a Mac press
     **Cmd + Shift + .** in Finder to see them. On Windows they are visible normally.
   - GitHub takes at most 100 files in one upload and 25 MB per file.
4. In the repository: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
5. Open the **Actions** tab → **Publish website** → **Run workflow**. After a few minutes a green tick
   appears and **Settings → Pages** shows the address of your new site.
6. Open https://app.pagescms.org, sign in with GitHub, allow it access to `livtd-web`, and open it.
   This is your editor.

## Part 2: Everyday editing (in Pages CMS)

Always press **Save** when done. The live website updates by itself in a few minutes.

| I want to… | Where |
|---|---|
| Add photos to a gallery | Portfolio galleries → open a gallery → **Photos** → upload; drag to reorder |
| Make a new gallery | Portfolio galleries → **Add entry** → name, photos, cover, **Published** on |
| Hide a gallery | Turn **Published** off |
| Write a blog story | Blog / stories → **Add entry** → text, cover, **Published** on |
| Add a recommendation to the carousel | Recommendations (carousel) → **Add** an item: name, job title, text, small photo |
| Add a certificate or school | Education & certificates → add to **Schools** (logo) or **Certificates** (photo/scan, click-to-enlarge) |
| Add a company logo | Companies & institutions → **Logos** → add name + logo (optional link) |
| Change the creative photo selection | Creative selection → **Photos** (Creative page) |
| Add illustrations / design work | Creative selection → **Illustrations and design** |
| Edit the 4 areas of my work, their texts and the photos shown when a card is opened | Areas of my work (open one area, for example Portraits) |
| Text above the last button on the home page | What I do (services) |
| Visitor counter (no cookies) | Site settings → Cloudflare Web Analytics token (free at cloudflare.com) |
| Add a LinkedIn link under a recommendation | Recommendations → open one → **Link** |
| Change the portrait on the home page | Home page → **Main portrait photo** |
| Change questions | FAQ |
| Change texts or photos on pages | Home page (introduction, large heading "The world through my eyes") / About page / Contact page |
| Change e-mail, Instagram, menu | Site settings |

**Photo tips**
- Use JPG (PNG and WEBP also work). iPhone HEIC files do not: export them as JPG first.
- Export at about 2500 px on the long side and ideally under 3 MB. Very large uploads may fail.
- The website makes smaller copies for phones automatically.

**Languages:** every text has a Slovak and an English field. If English is empty, Slovak is shown.

## Part 3: Contact form
Until you do this, the **Send** button opens the visitor's e-mail app.
1. Go to https://web3forms.com and enter your e-mail to get an *access key* (free up to 250 messages a month).
2. Paste it into **Site settings → Contact form key** and save.
3. Send yourself a test message from the live site.

**Or use your own Tally form (optional).** Create the form on tally.so, click **Share**, copy the link (it looks like `https://tally.so/r/abc123`) and paste it into **Site settings → Tally form link**. The form then appears on the Contact page instead of the built-in one, and the answers arrive in Tally as usual. Empty the field to go back to the built-in form.

## Part 4: Your domain livtd.com
Do this only when you are happy with the new site, because it replaces the old one.
1. In GitHub: **Settings → Pages → Custom domain** → `livtd.com` → **Save**.
2. Where you bought the domain, open the DNS settings. Replace the records pointing to Adobe with:
   - four **A** records for `@`: `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`
   - one **CNAME** record for `www` → `YOUR-GITHUB-USERNAME.github.io`
   - Do not touch **MX** records (they handle e-mail).
3. Wait (up to a day), then tick **Enforce HTTPS** in Settings → Pages.

Until the domain is connected, the site works at `YOUR-USERNAME.github.io/livtd-web/`.

## If something goes wrong
- Website did not change: GitHub → **Actions** tab. A red cross means the last publish failed; the
  previous version stays online. Open it to read the message, or send me a screenshot.
- Every change is saved in history, so mistakes can be undone.

## Part 4: Running the site on your own computer
1. Install Node.js 22 or newer from https://nodejs.org (once).
2. On GitHub open the repository → **Code → Download ZIP** and unpack it (or `git clone` it).
3. Open a terminal in that folder and run `npm ci` (once).
4. Run `npm run dev` and open http://localhost:8080. The site rebuilds by itself when you change files in `content/`, `media/` or `assets/`.
5. `npm run build` makes the finished site in the `dist/` folder: that folder is what you upload to your own hosting.
