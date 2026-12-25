// Issues short-lived tokens so the browser can upload straight to Vercel Blob (files never pass through this function).
const { handleUpload } = require('@vercel/blob/client');
const L = require('./_lib'); const { route, HttpError } = L;

module.exports = route(async (req, res) => {
  if (req.method !== 'POST') throw new HttpError(405, 'Method not allowed');
  const admin = L.isAdmin(req), me = admin ? null : await L.getUser(req);
  const out = await handleUpload({
    body: req.body, request: req,
    onBeforeGenerateToken: async (pathname) => {
      if (admin) {
        if (!pathname.startsWith('collectibles/')) throw new HttpError(400, 'Bad path');
        return { allowedContentTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'], maximumSizeInBytes: 15 * 1048576, addRandomSuffix: true };
      }
      if (!me) throw new HttpError(401, 'Create an account or log in first.');
      if (!pathname.startsWith('ornaments/')) throw new HttpError(400, 'Bad path');
      if (!(await L.hit('up:' + me.id, 20, 3600))) throw new HttpError(429, 'Too many uploads. Try later.');
      if (await L.usedToday(me.id) >= L.DAILY_ORNAMENTS) throw new HttpError(429, `You can hang ${L.DAILY_ORNAMENTS} ornaments per day.`);
      return { allowedContentTypes: L.MEDIA_TYPES, maximumSizeInBytes: 100 * 1048576, addRandomSuffix: true, tokenPayload: JSON.stringify({ u: me.id }) };
    },
    onUploadCompleted: async () => {},
  });
  res.json(out);
});
