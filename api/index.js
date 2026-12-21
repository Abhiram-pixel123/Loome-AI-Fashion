// Vercel Function entry: the whole Express API (and /files) runs here.
// vercel.json rewrites /api/* and /files/* to this function; the web app is served as static files.
import { createApp } from '../server/dist/app.js';

export default createApp();
