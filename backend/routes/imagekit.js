import express from 'express';
import ImageKit from 'imagekit';

const router = express.Router();

router.get('/auth', (_req, res) => {
  const { IMAGEKIT_PUBLIC_KEY, IMAGEKIT_PRIVATE_KEY, IMAGEKIT_URL_ENDPOINT } = process.env;
  if (!IMAGEKIT_PUBLIC_KEY || !IMAGEKIT_PRIVATE_KEY || !IMAGEKIT_URL_ENDPOINT) {
    return res.status(503).json({
      error: 'ImageKit credentials are not configured yet. Add IMAGEKIT_* keys in backend/.env.',
    });
  }
  const ik = new ImageKit({
    publicKey: IMAGEKIT_PUBLIC_KEY,
    privateKey: IMAGEKIT_PRIVATE_KEY,
    urlEndpoint: IMAGEKIT_URL_ENDPOINT,
  });
  return res.json(ik.getAuthenticationParameters());
});

export default router;
