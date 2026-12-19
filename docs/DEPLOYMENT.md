# Deployment (Ubuntu VPS + Nginx)

This guide assumes Ubuntu 22.04/24.04, a domain pointing at the server, and a sudo user.
Nothing in this repository deploys automatically; every step below is run by you.

## 1. System packages

```bash
sudo apt update && sudo apt install -y nginx ffmpeg rsync git
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt install -y nodejs
```

Install MongoDB Community from the official repository (https://www.mongodb.com/docs/manual/administration/install-on-linux/),
then enable authentication and create an application user with access only to the `zakiya` database:

```bash
mongosh admin --eval 'db.createUser({user:"siteAdmin",pwd:passwordPrompt(),roles:["userAdminAnyDatabase"]})'
# /etc/mongod.conf → security: { authorization: enabled }, net: { bindIp: 127.0.0.1 }
sudo systemctl restart mongod
mongosh -u siteAdmin admin --eval 'db.getSiblingDB("zakiya").createUser({user:"zakiya",pwd:passwordPrompt(),roles:[{role:"readWrite",db:"zakiya"}]})'
```

Keep MongoDB bound to `127.0.0.1`; it should never be reachable from the internet.

## 2. Application user and code

```bash
sudo adduser --system --group --home /srv/zakiya zakiya
sudo -u zakiya git clone <your repository URL> /srv/zakiya   # or copy the project folder
cd /srv/zakiya
sudo -u zakiya npm ci
sudo -u zakiya npm run build
```

## 3. Configuration

```bash
sudo -u zakiya cp server/.env.example server/.env
sudo -u zakiya chmod 600 server/.env
```

Set at least:

| Variable | Production value |
|---|---|
| `NODE_ENV` | `production` |
| `MONGODB_URI` | `mongodb://zakiya:<password>@127.0.0.1:27017/zakiya?authSource=zakiya` |
| `PUBLIC_ORIGIN` | `https://example.org` (your domain, no trailing slash) |
| `SESSION_SECRET` | 48+ random bytes (`openssl rand -hex 48`). The server refuses to start in production without it. |
| `COOKIE_SECURE` | `true` |
| `TRUST_PROXY` | `1` (one Nginx hop) |
| `VIDEO_MAX_MB` | Not more than Nginx `client_max_body_size` |

Never commit `server/.env`.

## 4. First run

```bash
cd /srv/zakiya
sudo -u zakiya npm run seed
sudo -u zakiya npm run create-admin -- --email you@example.org --name "Your Name"
```

`seed` only adds what is missing; it never overwrites content edited in the CMS.

## 5. Service

```bash
sudo cp deploy/zakiya.service /etc/systemd/system/
sudo systemctl daemon-reload && sudo systemctl enable --now zakiya
journalctl -u zakiya -f      # expect: [server] listening on http://localhost:4000 (production, storage=local)
```

The video worker starts with the server when FFmpeg is available, and resumes unfinished jobs after a restart.

## 6. Nginx and HTTPS

```bash
sudo cp deploy/nginx.conf /etc/nginx/sites-available/zakiya
sudo sed -i 's/example.org/YOUR.DOMAIN/g' /etc/nginx/sites-available/zakiya
sudo ln -s /etc/nginx/sites-available/zakiya /etc/nginx/sites-enabled/
sudo apt install -y certbot python3-certbot-nginx
sudo certbot certonly --nginx -d YOUR.DOMAIN -d www.YOUR.DOMAIN
sudo nginx -t && sudo systemctl reload nginx
```

Notes on the config:

- `/media/` is proxied to Node, not served from disk by Nginx, so draft and archived videos stay private and byte-range requests work.
- Uploads are streamed to Node without buffering (`proxy_request_buffering off`) and may take up to an hour.
- Firewall: `sudo ufw allow OpenSSH && sudo ufw allow 'Nginx Full' && sudo ufw enable`.

## 7. Updating

```bash
cd /srv/zakiya
sudo -u zakiya git pull
sudo -u zakiya npm ci && sudo -u zakiya npm run build
sudo systemctl restart zakiya
```

Take a backup first (below). Content lives in MongoDB and `server/storage`, so code updates do not touch it.

## Backup and recovery

What to back up:

1. **MongoDB**: all content, drafts, revisions, users, feedback and analytics.
2. **`server/storage/`**: uploaded images, documents, video renditions and thumbnails.
3. **`server/.env`**: keep a copy in a password manager, not with the backups.

Automated nightly backup (keeps 14 days by default):

```bash
sudo mkdir -p /var/backups/zakiya && sudo chown zakiya /var/backups/zakiya
sudo chmod +x /srv/zakiya/deploy/backup.sh
sudo -u zakiya crontab -e
# 30 2 * * * /srv/zakiya/deploy/backup.sh >> /var/backups/zakiya/backup.log 2>&1
```

Copy `/var/backups/zakiya` off the server as well (for example with `rclone` to cloud storage). A backup on the same disk does not survive losing the server.

Restore:

```bash
sudo systemctl stop zakiya
mongorestore --uri="$MONGODB_URI" --gzip --archive=/var/backups/zakiya/db-YYYYMMDD-HHMMSS.archive.gz --drop
sudo rsync -a --delete /var/backups/zakiya/media-YYYYMMDD-HHMMSS/ /srv/zakiya/server/storage/
sudo chown -R zakiya:zakiya /srv/zakiya/server/storage
sudo systemctl start zakiya
```

`--drop` replaces the current database with the backup. Test a restore on a separate machine or database before you need it.

Inside the CMS, every publish keeps a revision (the last 50 per item), so a wrong edit can usually be undone from **Revisions** without restoring a backup.

## Object storage (optional, not tested)

`STORAGE_DRIVER=s3` stores media in an S3-compatible bucket (after `npm i -w server @aws-sdk/client-s3`).
This driver is implemented but **has not been tested** against a real bucket. Use the default local storage unless you can test it first.
