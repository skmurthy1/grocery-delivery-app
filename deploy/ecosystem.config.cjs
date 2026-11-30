// Grocery (Mandi Direct) — pm2 service definition for the Hostinger VPS.
//
// cwd is the `current` symlink, never a release directory: `pm2 reload`
// re-spawns from this path string, so flipping the symlink is what changes the
// running code. Same zero-downtime trick as the nexora app on this box.
//
// One instance only. better-sqlite3 opens the SQLite file in WAL mode from this
// process, so cluster mode would have two workers fighting over one file.
//
// Port 3100, not 3000: 3000 is Nexora Books on this machine. Both bind the
// docker0 bridge (172.17.0.1) only, so Caddy reaches them through
// host.docker.internal and no public interface ever exposes the app.
//
// SESSION_SECRET is what makes a session cookie unforgeable. This file reads it
// from the private secrets file the first deploy generated, so a `pm2 resurrect`
// after a reboot comes back with the same secret — an env var exported by a
// shell would not survive that.
const fs = require("fs");
const path = require("path");

const APP_ROOT = process.env.APP_ROOT || "/root/grocery";
const BIND_HOST = process.env.APP_BIND_HOST || "172.17.0.1";
const PORT = process.env.APP_PORT || "3100";
const SECRETS_FILE = process.env.GROCERY_SECRETS || path.join(APP_ROOT, "data", "deployment-secrets.txt");

function readSecrets(file) {
  const out = {};
  try {
    for (const line of fs.readFileSync(file, "utf8").split("\n")) {
      const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (m) out[m[1]] = m[2].trim();
    }
  } catch {
    /* missing file: the app refuses to sign a session, which is the safe answer */
  }
  return out;
}

const secrets = readSecrets(SECRETS_FILE);

module.exports = {
  apps: [
    {
      name: process.env.APP_NAME || "grocery",
      cwd: `${APP_ROOT}/current`,
      // Called directly, with an explicit bind address: `-H, --hostname`
      // defaults to 0.0.0.0, so leaving it out would put the app on every
      // interface of a machine that has a public IP.
      // interpreter:'none' makes pm2 exec node itself, so signals reach Next
      // without an npm-shim layer in between.
      script: "node",
      args: `node_modules/next/dist/bin/next start -H ${BIND_HOST} -p ${PORT}`,
      interpreter: "none",
      instances: 1,
      exec_mode: "fork",

      env: {
        // NODE_ENV=production is what makes the session cookie secure:true.
        NODE_ENV: "production",
        // Outside the release tree: deploys and rollbacks can never wipe the
        // database or the order history.
        DATABASE_URL: process.env.DATABASE_URL || `${APP_ROOT}/data/mandi.db`,
        // Receipt photos, outside the release tree for the same reason as the
        // database. Also the only way they are readable at all: `next start`
        // serves public/ from the build snapshot, so runtime uploads go through
        // src/app/uploads/[name]/route.ts, which reads this directory.
        UPLOAD_DIR: process.env.UPLOAD_DIR || `${APP_ROOT}/shared/uploads`,
        SESSION_SECRET: secrets.SESSION_SECRET || "",
      },

      // Give SQLite a chance to checkpoint and close on reload/restart.
      wait_ready: false,
      kill_timeout: 10000,
      listen_timeout: 15000,
      restart_delay: 2000,
      max_restarts: 10,
      min_uptime: "10s",

      // This box also runs Nexora Books, WordPress and the money-tracker.
      max_memory_restart: "600M",

      error_file: `${APP_ROOT}/logs/app-error.log`,
      out_file: `${APP_ROOT}/logs/app-out.log`,
      log_date_format: "YYYY-MM-DD HH:mm:ss Z",
      merge_logs: true,
    },
  ],
};
