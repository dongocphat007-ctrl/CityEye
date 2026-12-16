import { createApp } from './app.js';
import { createDatabase } from './db.js';
import { runAutoCloseJob } from './services/reportPolicy.js';

const PORT = Number(process.env.PORT || 4000);
const db = createDatabase(process.env.DB_PATH);

// Run auto-close on startup and every hour
runAutoCloseJob(db);
setInterval(() => {
  runAutoCloseJob(db);
}, 60 * 60 * 1000).unref();

const app = createApp(db);

app.listen(PORT, () => {
  console.log(`CityEye backend listening on http://localhost:${PORT}`);
});
