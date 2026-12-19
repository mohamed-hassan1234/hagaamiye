/**
 * Creates (or resets) a CMS user. No default credentials exist.
 *
 *   npm run create-admin -- --email you@example.com --name "Your Name" [--role super_admin]
 *
 * The password is read from the ADMIN_PASSWORD environment variable or prompted for
 * (hidden input). It must be at least 12 characters with upper/lower case and a number.
 */
import readline from 'node:readline';
import { connectDb, disconnectDb } from '../db.js';
import { User, ROLES, type Role } from '../models/system.js';
import { hashPassword } from '../lib/auth.js';
import { passwordSchema } from '../lib/schemas.js';

function arg(name: string) {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

function promptHidden(q: string): Promise<string> {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    const out = process.stdout as any;
    const write = out.write.bind(out);
    let muted = false;
    out.write = (chunk: any, ...rest: any[]) => (muted ? true : write(chunk, ...rest));
    rl.question(q, (answer) => {
      out.write = write;
      process.stdout.write('\n');
      rl.close();
      resolve(answer);
    });
    muted = true;
  });
}

async function main() {
  const email = arg('email')?.toLowerCase();
  const name = arg('name') ?? 'Administrator';
  const role = (arg('role') ?? 'super_admin') as Role;
  if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('Provide --email');
  if (!ROLES.includes(role)) throw new Error(`--role must be one of ${ROLES.join(', ')}`);
  const password = process.env.ADMIN_PASSWORD || (await promptHidden('Password: '));
  const check = passwordSchema.safeParse(password);
  if (!check.success) throw new Error(check.error.issues.map((i) => i.message).join('; '));

  await connectDb();
  const passwordHash = await hashPassword(password);
  const existing = await User.findOne({ email });
  if (existing) {
    existing.passwordHash = passwordHash;
    existing.role = role;
    existing.name = name;
    existing.active = true;
    await existing.save();
    console.log(`Updated ${email} (${role}).`);
  } else {
    await User.create({ email, name, role, passwordHash });
    console.log(`Created ${email} (${role}).`);
  }
  await disconnectDb();
}

main().catch(async (e) => {
  console.error(`create-admin: ${e.message}`);
  await disconnectDb().catch(() => {});
  process.exit(1);
});
