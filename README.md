# ANNIE

This week's anime, every season since 2013, and your own list. Built with
Next.js, TypeScript and Tailwind CSS, with data from AniList.

## Features

- **Home**: this week as seven days that fold and unfold, a countdown to your next episode, where you left off, the top anime of the
  season and the year, and what's coming: next season, or movies by release date.
- **Seasons**: every season from Winter 2013, with format, genre and studio filters kept in the link.
  **Swipe through** goes over one a poster at a time: right to plan, left to skip.
- **Explore**: search titles in English, romaji or Japanese as you type, whatever language they're shown in,
  plus characters, voice actors and studios. Typos are fine. So are moods and
  lengths, like "short and cozy". **Surprise me** picks something when you can't.
- **Library**: what to watch next, your list with your private notes, what you tend to watch, and
  **your year in anime**, which makes a poster to share.
- **Show sheet**: a show opens out of its artwork, over the page you're on. Pull it down to put it back.
  Long series come with a **watch order**.
- **No ratings anywhere.** Judge by art, not by numbers.
- **Works without an account**: the list is kept on the device until you sign in, then can be moved over.
- **Import** from AniList or a MyAnimeList export.
- **People** (`/admin`): the super admin makes accounts, resets passwords and removes accounts here.

## Tech Stack

- **Framework**: Next.js 14 (App Router)
- **Language**: TypeScript
- **Styling**: Tailwind CSS
- **Motion**: a small spring engine in `lib/motion.ts`
- **Icons**: Lucide React
- **Auth & Database**: Supabase (`@supabase/ssr`, `@supabase/supabase-js`)
- **Data Sources**: AniList GraphQL API, AnimeThemes API, MyAnimeList API v2

## Getting Started

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**

   Create a `.env.local` file in the project root:

   ```bash
   # Supabase (required for accounts, profiles, and tracking)
   NEXT_PUBLIC_SUPABASE_URL=your-supabase-project-url
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key

   # The super admin (optional, needed for the People page)
   ADMIN_EMAIL=the-email-you-sign-in-with
   SUPABASE_SECRET_KEY=your-supabase-secret-key

   # MyAnimeList (optional — sharper covers, and a fallback for OP/ED theme data)
   MAL_CLIENT_ID=your-mal-client-id
   ```

   AniList and AnimeThemes require no credentials. If the Supabase variables
   are missing, account features are disabled but the rest of the app still
   works. If `MAL_CLIENT_ID` is missing, theme data comes from
   AnimeThemes only, and the few covers AniList only has small stay soft.

   `SUPABASE_SECRET_KEY` opens everything in the Supabase project. It is only read on the
   server (`lib/admin.ts`): never give it a `NEXT_PUBLIC_` name, and never commit it. The older
   `service_role` key works in its place.

3. **Run the development server:**
   ```bash
   npm run dev
   ```

4. **Open your browser:**
   Navigate to [http://localhost:3000](http://localhost:3000)

The development server builds pages while you use them, so moving around in it
is slower than the real site. To see the real speed, run `npm run fast` and
open [http://localhost:3001](http://localhost:3001).

## Project Structure

```
├── app/                  # Pages and API routes
│   ├── page.tsx          # Home
│   ├── browse/           # Seasons
│   ├── search/           # Explore
│   ├── profile/          # Library
│   ├── year/             # Your year in anime
│   ├── anime/[id]/       # A show as a page of its own (shared links, refresh)
│   ├── character|staff|studio/[id]/
│   ├── settings/ import/ login/
│   ├── admin/            # People: accounts, for the super admin
│   └── api/              # week, anime, titles, tracking, profile, admin
├── components/
│   ├── Home.tsx          # The week, then the sections under it
│   ├── Week.tsx, Ranks.tsx  # The folding week and top lists, both on lib/useFold.ts
│   ├── Pages.tsx         # The glide from one page to the next
│   ├── Keep.tsx          # Lets things leave the page as smoothly as they came
│   ├── Intro.tsx         # The opening, on whichever page comes first
│   ├── Sheet.tsx         # Opens a show out of its artwork, and lands it in the next page's Back button
│   ├── BackLink.tsx      # That Back button
│   ├── Radio.tsx         # Openings and endings, seven at a time, from lib/radio.ts
│   ├── RadioScreen.tsx   # Its video: over the open leaf, or in a corner of any other page
│   ├── Annie.tsx         # Annie herself, in nineteen moods
│   ├── Friend.tsx        # Annie on a page: looks at the mouse, minds being poked, peeps over edges
│   ├── Surprise.tsx      # The spinning covers
│   ├── Year.tsx          # A year as four folding seasons
│   ├── YearPoster.tsx    # The same year as a picture, drawn by lib/poster.ts
│   ├── Tonight.tsx       # The countdown on Home
│   ├── Deck.tsx          # Swiping through a season
│   ├── WatchOrder.tsx    # A series in order, from lib/series.ts
│   ├── ShowBody.tsx      # What the sheet and the show page both contain
│   └── Cover.tsx         # Artwork and grid tiles
├── context/
│   ├── ListContext.tsx   # The user's list: Supabase, or this device
│   └── PrefsContext.tsx  # Theme, title language, time zone
└── lib/                  # AniList, moods, theme songs, Supabase, motion, time
```

## APIs

The app integrates six external services:

### AniList GraphQL API
- **Endpoint:** `https://graphql.anilist.co`
- **Auth:** None (public data)
- **Used for:** Core anime listings, search suggestions, and detail pages
- **Fetched fields:** Title (English & Romaji), cover image, description, genres,
  episodes, studio, cast, relations, broadcast schedule
- **Sort order:** Always sorted by popularity (descending)
- **Clients:** `lib/anilist.ts`, `lib/anilist-detail.ts`
- **Limit:** 30 questions a minute per connection for now, normally 90. So the 3,000 best-known titles come
  from `/api/titles`, which asks AniList once a day, and searching those (`lib/fuzzy.ts`) asks it nothing.
  `lib/titles.json` is the copy to fall back on. `lib/everything.ts` brings up to 200 works in one question.
- **Covers:** AniList's are PNG files of up to 700 KB. `lib/pic.ts` asks Netlify's image service (or Next, on
  your own PC) for small WebP copies, and falls back to AniList's own. They count as Netlify bandwidth.
- **Loading:** on the first page you open, whatever is in sight comes first and everything else waits for it
  (`lib/settled.ts`).

### Kitsu API
- **Endpoint:** `https://kitsu.io/api/edge`
- **Auth:** None
- **Used for:** Finding what a misspelled search meant. AniList needs the exact
  spelling; Kitsu doesn't, and it knows each show's AniList id
- **Client:** `lib/useSearch.ts`

### YouTube player
- **Address:** `https://www.youtube.com/iframe_api`, only loaded once the radio is opened
- **Auth:** None
- **Used for:** Playing the radio's songs. The video has to stay visible and at least 200 px high, which
  is why it follows you around in a corner
- **Songs:** `lib/songs.json`, one per line: AniList id, `OP` or `ED`, which one, title, artist, and one or
  two YouTube ids. Full versions from official channels first, the TV version where there's nothing longer.
  New songs are added by hand
- **Client:** `lib/radio.ts`

### AnimeThemes API
- **Endpoint:** `https://api.animethemes.moe`
- **Auth:** None
- **Used for:** Primary source of opening/ending (OP/ED) theme song data, including
  song titles, artists, and video links
- **Client:** `lib/jikan.ts`

### MyAnimeList API v2
- **Endpoint:** `https://api.myanimelist.net/v2`
- **Auth:** `X-MAL-CLIENT-ID` header (`MAL_CLIENT_ID` env var)
- **Used for:** Fallback source for OP/ED theme data when AnimeThemes has no match,
  and a larger copy of the artwork when AniList only has a 230 px cover
- **Clients:** `lib/jikan.ts`, `lib/sharpen.ts` (matches the two pictures and blends them)

### Supabase
- **Auth:** `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- **Used for:** User authentication, profiles, and watch tracking
- **Clients:** `lib/supabase/client.ts` (browser), `lib/supabase/server.ts` (server),
  consumed by the `app/api/profile` and `app/api/tracking` routes, and `lib/admin.ts` with
  `SUPABASE_SECRET_KEY` for `app/api/admin`

## License

MIT
