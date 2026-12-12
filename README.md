# Deco My Tree — phase 1

Static app: index.html + 44.html (store) + images/. Data is in localStorage for now (demo mode).

## Deploy (new Vercel project)
    npm i -g vercel
    git init && git add . && git commit -m "deco my tree"
    git remote add origin <your-repo-url> && git push -u origin main
    vercel login
    vercel            # link/create the project, answer the prompts
    vercel --prod     # production deploy
(Or just import the GitHub repo at vercel.com/new — every push to main redeploys.)

## Phase 2 (database + admin), when you're ready
    vercel link
    # Storage tab in the dashboard -> add Neon Postgres + Blob, then:
    vercel env pull .env.local
    npm i @neondatabase/serverless @vercel/blob
