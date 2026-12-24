# Deco My Tree — phase 1
Files: index.html (app), 44.html (store), vercel.json, images/.
- The app has all its icons, ducks and ornaments built into index.html, so it never depends on image paths.
- Product photos go in images/44store/ (44.html and the sponsored card both read from there, lower-case folder name).
- images/ducks, ornaments, icons contain the same artwork as standalone SVG files, if you want to reuse them.

## Deploy
    npm i -g vercel
    vercel login
    vercel          # create/link the project
    vercel --prod
(Or import the GitHub repo at vercel.com/new; every push to main redeploys.)

## Phase 2
    vercel link
    # dashboard > Storage: add Neon Postgres + Blob
    vercel env pull .env.local
    npm i @neondatabase/serverless @vercel/blob
