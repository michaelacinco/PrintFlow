import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import bcrypt from 'bcryptjs';
import multer from 'multer';
import PDFDocument from 'pdfkit';

const root = path.dirname(fileURLToPath(import.meta.url));
const dataDirectory = path.join(root, 'data');
const dataFile = process.env.PRINTFLOW_DATA_FILE || path.join(dataDirectory, 'printflow.json');
const storageDirectory = path.dirname(dataFile);
const accountsFile = path.join(storageDirectory, 'accounts.json');
const uploadDirectory = path.join(storageDirectory, 'uploads');
const auditFile = path.join(storageDirectory, 'activity-log.json');
const port = Number(process.env.PORT || 4173);
const app = express();

fs.mkdirSync(dataDirectory, { recursive: true });
fs.mkdirSync(uploadDirectory, { recursive: true });

function dateKey(offset = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

const seed = {
  orders: [
    { id: 'PF-2024', customer: 'Mia Santos', item: 'A4 Color Copies · 120 pcs', due: dateKey(0), status: 'Printing', amount: 1440, stockId: 'a4', quantity: 120 },
    { id: 'PF-2023', customer: 'Alex Rivera', item: 'Business Cards · 500 pcs', due: dateKey(1), status: 'Pending', amount: 1850, stockId: 'photo', quantity: 40 },
    { id: 'PF-2022', customer: 'The Daily Grind', item: 'Menu Prints · 40 pcs', due: dateKey(1), status: 'Printing', amount: 960, stockId: 'a4', quantity: 40 },
    { id: 'PF-2021', customer: 'Noah Lim', item: 'Photo Prints · 20 pcs', due: dateKey(2), status: 'Pending', amount: 500, stockId: 'glossy', quantity: 20 },
    { id: 'PF-2020', customer: 'Ella Cruz', item: 'A3 Poster · 5 pcs', due: dateKey(-1), status: 'Completed', amount: 750, stockId: 'photo', quantity: 5 },
  ],
  inventory: [
    { id: 'a4', name: 'A4 Paper', category: 'Paper', stock: 740, capacity: 1000, unit: 'sheets', unitCost: 0 },
    { id: 'bond', name: 'Bond Paper', category: 'Paper', stock: 180, capacity: 500, unit: 'sheets', unitCost: 0 },
    { id: 'ink', name: 'Ink Cartridge', category: 'Ink', stock: 8, capacity: 20, unit: 'pcs', unitCost: 0 },
    { id: 'photo', name: 'Photo Paper', category: 'Paper', stock: 32, capacity: 200, unit: 'sheets', unitCost: 0 },
    { id: 'vinyl', name: 'Vinyl Sticker', category: 'Material', stock: 0, capacity: 100, unit: 'sheets', unitCost: 0 },
    { id: 'glossy', name: 'Glossy Paper', category: 'Paper', stock: 24, capacity: 100, unit: 'sheets', unitCost: 0 },
  ],
  customers: [
    { id: 'c1', name: 'Mia Santos', contact: 'mia.santos@email.com', phone: '0917 555 0142', orders: 12, last: 'Today', status: 'Active' },
    { id: 'c2', name: 'Alex Rivera', contact: 'alex.r@email.com', phone: '0920 441 0198', orders: 8, last: 'Yesterday', status: 'Active' },
    { id: 'c3', name: 'The Daily Grind', contact: 'hello@dailygrind.ph', phone: '(02) 8555 0234', orders: 24, last: 'Nov 22, 2024', status: 'Active' },
    { id: 'c4', name: 'Noah Lim', contact: 'noah.lim@email.com', phone: '0918 230 8810', orders: 3, last: 'Nov 19, 2024', status: 'Active' },
    { id: 'c5', name: 'Ella Cruz', contact: 'ella.cruz@email.com', phone: '0917 885 2610', orders: 5, last: 'Oct 30, 2024', status: 'Inactive' },
  ],
  sales: [
    { id: 's0', name: 'Bulk Print Run', date: dateKey(0), amount: 6340, type: 'Sale', order: 'PF-2025' },
    { id: 's1', name: 'A4 Color Copies', date: dateKey(0), amount: 1440, type: 'Sale', order: 'PF-2024' },
    { id: 's2', name: 'Photo Prints', date: dateKey(0), amount: 680, type: 'Sale', order: 'PF-2019' },
    { id: 's3', name: 'Misprint · A4 paper', date: dateKey(0), amount: 12, type: 'Waste', order: 'PF-2024' },
    { id: 's4', name: 'Menu Prints', date: dateKey(-1), amount: 960, type: 'Sale', order: 'PF-2022' },
  ],
  rates: [
    { name: 'Black & White Printing', price: 3 },
    { name: 'Color Printing', price: 12 },
    { name: 'Photo Printing', price: 25 },
    { name: 'Photocopy', price: 2 },
    { name: 'Paper Cutting', price: 5 },
  ],
  settings: { businessName: 'PrintFlow Print Shop', owner: 'Jordan Davis', currency: 'Philippine Peso (₱)', timezone: 'Asia/Manila (GMT+8)' },
};

let data;
try {
  data = fs.existsSync(dataFile) ? JSON.parse(fs.readFileSync(dataFile, 'utf8')) : structuredClone(seed);
} catch {
  data = structuredClone(seed);
}

function saveData() {
  fs.writeFileSync(dataFile, JSON.stringify(data, null, 2));
}

function ensureInventoryUnitCosts(value) {
  let changed = false;
  for (const item of value.inventory) {
    if (!item || typeof item !== 'object') continue;
    const unitCost = Number(item.unitCost);
    if (!Number.isFinite(unitCost) || unitCost < 0) {
      item.unitCost = 0;
      changed = true;
    } else if (typeof item.unitCost !== 'number') {
      item.unitCost = unitCost;
      changed = true;
    }
  }
  return changed;
}

if (ensureInventoryUnitCosts(data) && fs.existsSync(dataFile)) saveData();

function validData(value) {
  return value && ['orders', 'inventory', 'customers', 'sales', 'rates', 'settings'].every((key) => Object.prototype.hasOwnProperty.call(value, key));
}

const demoAccounts = [
  { id: 'admin-demo', email: 'admin@printflow.demo', username: 'jordan.davis', phone: '09175550142', passwordHash: bcrypt.hashSync('admin123', 10), role: 'admin', name: 'Jordan Davis', verified: true, active: true, fontSize: 16 },
  { id: 'customer-mia', email: 'mia.santos@email.com', username: 'mia.santos', phone: '09175550142', passwordHash: bcrypt.hashSync('print123', 10), role: 'customer', name: 'Mia Santos', verified: false, active: true, fontSize: 16 },
];
const accounts = fs.existsSync(accountsFile) ? JSON.parse(fs.readFileSync(accountsFile, 'utf8')) : demoAccounts;
if (!Array.isArray(accounts) || accounts.some((account) => !account.email || !account.passwordHash || !account.role || !account.name)) {
  throw new Error('The saved customer account data is invalid.');
}
let accountsMigrated = false;
for (const account of accounts) {
  if (!account.id) { account.id = crypto.randomUUID(); accountsMigrated = true; }
  if (!account.username) { account.username = account.email.split('@')[0]; accountsMigrated = true; }
  if (!account.phone) { account.phone = ''; accountsMigrated = true; }
  if (typeof account.verified !== 'boolean') { account.verified = false; accountsMigrated = true; }
  if (typeof account.active !== 'boolean') { account.active = true; accountsMigrated = true; }
  if (![14, 16, 18, 20].includes(account.fontSize)) { account.fontSize = 16; accountsMigrated = true; }
  if (!account.createdAt) { account.createdAt = new Date().toISOString(); accountsMigrated = true; }
}
if (accountsMigrated && fs.existsSync(accountsFile)) fs.writeFileSync(accountsFile, JSON.stringify(accounts, null, 2));
const activityLog = fs.existsSync(auditFile) ? JSON.parse(fs.readFileSync(auditFile, 'utf8')) : [];
if (!Array.isArray(activityLog)) throw new Error('The saved activity log is invalid.');
for (const order of data.orders) {
  if (order.customerEmail) continue;
  const customer = data.customers.find((item) => item.name === order.customer);
  const account = customer && accounts.find((item) => item.role === 'customer' && item.email === customer.contact.toLowerCase());
  if (account) order.customerEmail = account.email;
}
const sessions = new Map();

app.use(express.json({ limit: '2mb' }));

const allowedPrintFiles = {
  '.pdf': ['application/pdf'],
  '.jpg': ['image/jpeg'],
  '.jpeg': ['image/jpeg'],
  '.png': ['image/png'],
  '.gif': ['image/gif'],
  '.webp': ['image/webp'],
  '.tif': ['image/tiff'],
  '.tiff': ['image/tiff'],
  '.doc': ['application/msword', 'application/octet-stream'],
  '.docx': ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/octet-stream'],
  '.ppt': ['application/vnd.ms-powerpoint', 'application/octet-stream'],
  '.pptx': ['application/vnd.openxmlformats-officedocument.presentationml.presentation', 'application/octet-stream'],
  '.xls': ['application/vnd.ms-excel', 'application/octet-stream'],
  '.xlsx': ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/octet-stream'],
};
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024, files: 1, fields: 5 },
  fileFilter(req, file, callback) {
    const extension = path.extname(file.originalname).toLowerCase();
    const contentTypes = allowedPrintFiles[extension];
    if (!contentTypes || !contentTypes.includes(file.mimetype)) {
      return callback(new Error('Upload a PDF, image, or Office document in a supported format.'));
    }
    return callback(null, true);
  },
});

function receivePrintFile(req, res, next) {
  upload.single('file')(req, res, (error) => {
    if (!error) return next();
    if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ error: 'The file must be 25 MB or smaller.' });
    }
    return res.status(400).json({ error: error.message || 'The uploaded file could not be read.' });
  });
}

function saveAccounts() {
  fs.writeFileSync(accountsFile, JSON.stringify(accounts, null, 2));
}

function validPhone(value) {
  const digits = value.replace(/\D/g, '');
  return /^[+()\d\s.-]+$/.test(value) && digits.length >= 7 && digits.length <= 15;
}

function validEmail(value) {
  return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function makeUsername(email) {
  const base = email.split('@')[0].toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, 25) || 'customer';
  let username = base.length >= 3 ? base : `${base}user`;
  while (accounts.some((account) => account.username?.toLowerCase() === username)) {
    username = `${base.slice(0, 24)}${crypto.randomBytes(2).toString('hex')}`;
  }
  return username;
}

function profileFields(input, account) {
  const fields = {
    name: String(input.name ?? account.name).trim(),
    email: String(input.email ?? account.email).trim().toLowerCase(),
    username: String(input.username ?? account.username).trim().toLowerCase(),
    phone: String(input.phone ?? account.phone ?? '').trim(),
    fontSize: Number(input.fontSize ?? account.fontSize),
  };
  if (!fields.name || fields.name.length > 80) return { error: 'Name must be between 1 and 80 characters.' };
  if (!validEmail(fields.email)) return { error: 'Enter a valid email address.' };
  if (!/^[a-z0-9._-]{3,30}$/.test(fields.username)) return { error: 'Username must be 3–30 letters, numbers, dots, underscores, or hyphens.' };
  if (fields.phone && !validPhone(fields.phone)) return { error: 'Enter a valid contact number.' };
  if (![14, 16, 18, 20].includes(fields.fontSize)) return { error: 'Choose a supported font size.' };
  if (accounts.some((item) => item.id !== account.id && (item.email === fields.email || item.username.toLowerCase() === fields.username))) {
    return { error: 'That email or username is already in use.' };
  }
  if (fields.email !== account.email && data.customers.some((item) => item.contact?.toLowerCase() === fields.email && item.contact.toLowerCase() !== account.email)) {
    return { error: 'That email address is already associated with another customer record.' };
  }
  return { fields };
}

function updateAccount(account, fields, actor, action = 'profile.updated') {
  const previousEmail = account.email;
  const changes = Object.keys(fields).filter((key) => account[key] !== fields[key]);
  if (changes.length === 0) return changes;
  Object.assign(account, fields);
  if (previousEmail !== account.email) {
    for (const order of data.orders) {
      if (order.customerEmail === previousEmail) order.customerEmail = account.email;
    }
  }
  const customer = data.customers.find((item) => item.contact?.toLowerCase() === previousEmail);
  if (customer) {
    customer.contact = account.email;
    customer.name = account.name;
    customer.phone = account.phone;
  }
  if (previousEmail !== account.email || (customer && changes.some((key) => ['name', 'phone'].includes(key)))) {
    saveData();
  }
  saveAccounts();
  logActivity(actor, account, action, changes);
  return changes;
}

function publicAccount(account) {
  const { id, name, email, username, phone, role, verified, active, fontSize, createdAt } = account;
  return { id, name, email, username, phone, role, verified, active, fontSize, createdAt };
}

function logActivity(actor, target, action, changes) {
  activityLog.unshift({
    at: new Date().toISOString(),
    actor: { id: actor.id, email: actor.email, role: actor.role },
    target: { id: target.id, email: target.email },
    action,
    changes,
  });
  activityLog.length = Math.min(activityLog.length, 1000);
  fs.writeFileSync(auditFile, JSON.stringify(activityLog, null, 2));
}

function createSession(account, res) {
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, account.id);
  res.setHeader('Set-Cookie', `printflow_session=${token}; HttpOnly; Path=/; SameSite=Strict; Max-Age=28800`);
  return res.json(publicAccount(account));
}

function parseCookies(header = '') {
  return Object.fromEntries(header.split(';').filter(Boolean).map((part) => {
    const index = part.indexOf('=');
    return [decodeURIComponent(part.slice(0, index).trim()), decodeURIComponent(part.slice(index + 1).trim())];
  }));
}

function requireAuth(req, res, next) {
  const token = parseCookies(req.headers.cookie).printflow_session;
  const accountId = token ? sessions.get(token) : null;
  const account = accountId ? accounts.find((item) => item.id === accountId) : null;
  if (!account || !account.active) return res.status(401).json({ error: 'Please sign in.' });
  req.session = account;
  return next();
}

function requireAdmin(req, res, next) {
  if (req.session.role !== 'admin') return res.status(403).json({ error: 'Administrator access required.' });
  return next();
}

function requireCustomer(req, res, next) {
  if (req.session.role !== 'customer') return res.status(403).json({ error: 'Customer access required.' });
  return next();
}

function requireOrderManager(req, res, next) {
  if (!['admin', 'staff'].includes(req.session.role)) return res.status(403).json({ error: 'Staff access required.' });
  return next();
}

app.post('/api/auth/login', (req, res) => {
  const identifier = String(req.body.email || req.body.username || '').trim().toLowerCase();
  const account = accounts.find((item) => item.email === identifier || item.username.toLowerCase() === identifier);
  if (!account || !account.active || !bcrypt.compareSync(String(req.body.password || ''), account.passwordHash)) {
    return res.status(401).json({ error: 'Email or password is incorrect.' });
  }
  return createSession(account, res);
});

app.post('/api/auth/register', (req, res) => {
  const name = String(req.body.name || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const phone = String(req.body.phone || '').trim();
  const password = String(req.body.password || '');
  if (!name || name.length > 80 || !validEmail(email)) {
    return res.status(400).json({ error: 'Enter a name and a valid email address.' });
  }
  if (phone && !validPhone(phone)) return res.status(400).json({ error: 'Enter a valid contact number.' });
  if (Buffer.byteLength(password, 'utf8') < 8 || Buffer.byteLength(password, 'utf8') > 72) {
    return res.status(400).json({ error: 'Choose a password between 8 and 72 bytes.' });
  }
  if (accounts.some((account) => account.email === email)) {
    return res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
  }

  const username = String(req.body.username || makeUsername(email)).trim().toLowerCase();
  if (!/^[a-z0-9._-]{3,30}$/.test(username)) return res.status(400).json({ error: 'Username must be 3–30 letters, numbers, dots, underscores, or hyphens.' });
  if (accounts.some((account) => account.username.toLowerCase() === username)) return res.status(409).json({ error: 'That username is already in use.' });
  const account = { id: crypto.randomUUID(), email, username, phone, passwordHash: bcrypt.hashSync(password, 10), role: 'customer', name, verified: false, active: true, fontSize: 16, createdAt: new Date().toISOString() };
  accounts.push(account);
  saveAccounts();

  let customer = data.customers.find((item) => item.contact?.toLowerCase() === email);
  if (customer) {
    customer.name = name;
    customer.phone = phone;
  } else {
    customer = { id: `c${Date.now()}`, name, contact: email, phone, orders: 0, last: 'Today', status: 'Active' };
    data.customers.unshift(customer);
  }
  saveData();
  logActivity(account, account, 'account.created', ['name', 'email', 'username', 'phone', 'role']);
  return createSession(account, res);
});

app.post('/api/auth/logout', requireAuth, (req, res) => {
  const token = parseCookies(req.headers.cookie).printflow_session;
  sessions.delete(token);
  res.setHeader('Set-Cookie', 'printflow_session=; HttpOnly; Path=/; Max-Age=0');
  return res.json({ ok: true });
});

app.get('/api/auth/me', requireAuth, (req, res) => res.json(publicAccount(req.session)));

app.put('/api/auth/profile', requireAuth, (req, res) => {
  const result = profileFields(req.body, req.session);
  if (result.error) return res.status(400).json({ error: result.error });
  updateAccount(req.session, result.fields, req.session);
  return res.json(publicAccount(req.session));
});

app.post('/api/auth/password', requireAuth, (req, res) => {
  const currentPassword = String(req.body.currentPassword || '');
  const newPassword = String(req.body.newPassword || '');
  if (!bcrypt.compareSync(currentPassword, req.session.passwordHash)) return res.status(400).json({ error: 'Current password is incorrect.' });
  const passwordBytes = Buffer.byteLength(newPassword, 'utf8');
  if (passwordBytes < 8 || passwordBytes > 72) return res.status(400).json({ error: 'Choose a password between 8 and 72 bytes.' });
  req.session.passwordHash = bcrypt.hashSync(newPassword, 10);
  saveAccounts();
  logActivity(req.session, req.session, 'password.changed', ['password']);
  for (const [token, accountId] of sessions) if (accountId === req.session.id) sessions.delete(token);
  return createSession(req.session, res);
});

app.get('/api/users', requireAuth, requireAdmin, (req, res) => res.json(accounts.map(publicAccount)));

app.post('/api/users', requireAuth, requireAdmin, (req, res) => {
  const name = String(req.body.name || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const username = String(req.body.username || '').trim().toLowerCase();
  const phone = String(req.body.phone || '').trim();
  const role = String(req.body.role || '');
  const password = String(req.body.password || '');
  if (!name || name.length > 80 || !validEmail(email)) return res.status(400).json({ error: 'Enter a name and a valid email address.' });
  if (!/^[a-z0-9._-]{3,30}$/.test(username)) return res.status(400).json({ error: 'Enter a valid username (3–30 characters).' });
  if (phone && !validPhone(phone)) return res.status(400).json({ error: 'Enter a valid contact number.' });
  if (!['customer', 'staff'].includes(role)) return res.status(400).json({ error: 'Only customer and staff accounts can be created here.' });
  if (Buffer.byteLength(password, 'utf8') < 8 || Buffer.byteLength(password, 'utf8') > 72) return res.status(400).json({ error: 'Temporary password must be between 8 and 72 bytes.' });
  if (accounts.some((account) => account.email === email || account.username.toLowerCase() === username)) return res.status(409).json({ error: 'That email or username is already in use.' });

  const account = { id: crypto.randomUUID(), name, email, username, phone, passwordHash: bcrypt.hashSync(password, 10), role, verified: false, active: true, fontSize: 16, createdAt: new Date().toISOString() };
  accounts.push(account);
  saveAccounts();
  if (role === 'customer' && !data.customers.some((item) => item.contact?.toLowerCase() === email)) {
    data.customers.unshift({ id: `c${Date.now()}`, name, contact: email, phone, orders: 0, last: 'Today', status: 'Active' });
    saveData();
  }
  logActivity(req.session, account, 'account.created', ['name', 'email', 'username', 'phone', 'role']);
  return res.status(201).json(publicAccount(account));
});

app.put('/api/users/:id', requireAuth, requireAdmin, (req, res) => {
  const account = accounts.find((item) => item.id === req.params.id);
  if (!account) return res.status(404).json({ error: 'Account not found.' });
  const result = profileFields(req.body, account);
  if (result.error) return res.status(400).json({ error: result.error });
  if (req.body.role !== undefined && !['admin', 'staff', 'customer'].includes(req.body.role)) return res.status(400).json({ error: 'Choose a valid account role.' });
  if (req.body.verified !== undefined && typeof req.body.verified !== 'boolean') return res.status(400).json({ error: 'Verified status must be true or false.' });
  if (req.body.active !== undefined && typeof req.body.active !== 'boolean') return res.status(400).json({ error: 'Account status must be true or false.' });
  const fields = {
    ...result.fields,
    role: req.body.role ?? account.role,
    verified: req.body.verified ?? account.verified,
    active: req.body.active ?? account.active,
  };
  const demotingOrDisablingAdmin = account.role === 'admin' && (fields.role !== 'admin' || !fields.active);
  if (demotingOrDisablingAdmin && accounts.filter((item) => item.role === 'admin' && item.active).length <= 1) {
    return res.status(409).json({ error: 'The last active administrator cannot be disabled or demoted.' });
  }
  updateAccount(account, fields, req.session, 'account.updated');
  return res.json(publicAccount(account));
});

app.get('/api/audit', requireAuth, requireAdmin, (req, res) => res.json(activityLog.slice(0, 250)));

app.get('/api/data', requireAuth, requireAdmin, (req, res) => res.json(data));
app.get('/api/staff/workspace', requireAuth, requireOrderManager, (req, res) => res.json({
  orders: data.orders.map(({ id, customer, item, due, status, fileName }) => ({ id, customer, item, due, status, fileName })),
  inventory: data.inventory.map(({ id, name, stock, unit }) => ({ id, name, stock, unit })),
}));
app.get('/api/customer/orders', requireAuth, (req, res) => {
  if (req.session.role !== 'customer') return res.status(403).json({ error: 'Customer access required.' });
  return res.json(data.orders.filter((order) => order.customerEmail === req.session.email).map(({ fileId, ...order }) => order));
});
app.get('/api/customer/rates', requireAuth, requireCustomer, (req, res) => {
  return res.json(data.rates.map(({ name, price }) => ({ name, price: Number(price) })));
});

app.get('/api/customer/orders/:id/receipt', requireAuth, requireCustomer, async (req, res) => {
  const order = data.orders.find((item) => item.id === req.params.id && item.customerEmail === req.session.email);
  if (!order) return res.status(404).json({ error: 'Order not found.' });
  if (order.status !== 'Completed') return res.status(409).json({ error: 'A receipt is available after the order is completed.' });
  if (!Number.isFinite(Number(order.amount)) || Number(order.amount) <= 0) return res.status(409).json({ error: 'The shop must record a final order total before a receipt is available.' });
  const document = new PDFDocument({ size: 'A5', margin: 48 });
  const chunks = [];
  document.on('data', (chunk) => chunks.push(chunk));
  const pdf = new Promise((resolve, reject) => {
    document.on('end', () => resolve(Buffer.concat(chunks)));
    document.on('error', reject);
  });
  document.fontSize(21).fillColor('#17264f').text(data.settings.businessName || 'PrintFlow', { align: 'center' });
  document.moveDown(0.5).fontSize(15).fillColor('#1d2742').text('Order Completion Receipt', { align: 'center' });
  document.moveDown().fontSize(10).fillColor('#303a54');
  document.text(`Receipt: ${order.id}`);
  document.text(`Date completed: ${order.completedAt || order.due}`);
  document.text(`Customer: ${req.session.name}`);
  document.text(`Email: ${req.session.email}`);
  document.moveDown().text('Order details', { underline: true });
  document.moveDown(0.4).text(`Print item: ${order.item}`);
  document.text(`Quantity: ${order.quantity}`);
  document.text(`Payment method: ${order.paymentMethod || 'Cash'}`);
  document.text(`Payment status: ${order.paymentStatus || 'Unpaid'}`);
  if (order.paidAt) document.text(`Payment recorded: ${order.paidAt}`);
  document.moveDown().fontSize(14).text(`Total: PHP ${Number(order.amount || 0).toFixed(2)}`, { align: 'right' });
  document.moveDown().fontSize(9).fillColor('#68728a').text('Thank you for choosing PrintFlow.', { align: 'center' });
  document.end();
  const contents = await pdf;
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="receipt-${order.id}.pdf"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  return res.send(contents);
});

app.post('/api/customer/requests', requireAuth, requireCustomer, receivePrintFile, (req, res) => {
  const instructions = String(req.body.item || '').trim();
  const quantity = Number(req.body.quantity);
  const paymentMethod = String(req.body.paymentMethod || '');
  const rate = data.rates.find((item) => item.name === req.body.rateName);
  if (!rate || !Number.isFinite(Number(rate.price)) || Number(rate.price) <= 0) {
    return res.status(400).json({ error: 'Choose a print service with a valid price.' });
  }
  if (instructions.length > 200 || !Number.isSafeInteger(quantity) || quantity < 1 || !req.file || !['Cash', 'GCash'].includes(paymentMethod)) {
    return res.status(400).json({ error: 'Enter valid print instructions, quantity, payment method, and attach a print file.' });
  }
  const amount = Math.round((Number(rate.price) * quantity + Number.EPSILON) * 100) / 100;
  if (!Number.isFinite(amount) || amount <= 0) return res.status(400).json({ error: 'The service price and quantity must produce a positive total.' });
  const orderId = `PF-${Math.max(2024, ...data.orders.map((order) => Number(order.id.replace('PF-', '')) || 0)) + 1}`;
  const fileId = crypto.randomBytes(16).toString('hex');
  const fileName = path.basename(req.file.originalname.replaceAll('\\', '/'));
  const filePath = path.join(uploadDirectory, fileId);
  const order = {
    id: orderId,
    customer: req.session.name,
    customerEmail: req.session.email,
    item: `${String(req.body.paper || 'A4')} · ${rate.name}${instructions ? ` · ${instructions}` : ''} · ${quantity} pcs`,
    due: dateKey(3),
    status: 'Pending',
    amount,
    stockId: 'a4',
    quantity,
    paymentMethod,
    paymentStatus: 'Unpaid',
    fileId,
    fileName,
    fileType: req.file.mimetype,
    fileSize: req.file.size,
  };
  try {
    fs.writeFileSync(filePath, req.file.buffer, { flag: 'wx' });
    data.orders.unshift(order);
    saveData();
  } catch (error) {
    if (data.orders[0] === order) data.orders.shift();
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    throw error;
  }
  return res.status(201).json({ order: data.orders[0] });
});

const collectionFields = {
  inventory: ['name', 'category', 'stock', 'capacity', 'unit', 'unitCost'],
  customers: ['name', 'contact', 'phone', 'orders', 'status'],
  orders: ['customer', 'item', 'due', 'status', 'amount', 'stockId', 'quantity', 'paymentMethod'],
};

for (const [collection, allowed] of Object.entries(collectionFields)) {
  app.post(`/api/${collection}`, requireAuth, requireAdmin, (req, res) => {
    const record = Object.fromEntries(allowed.map((key) => [key, req.body[key]]));
    if (collection === 'inventory') {
      record.stock = Number(record.stock);
      record.capacity = Number(record.capacity);
      record.unitCost = Number(record.unitCost ?? 0);
      if (!record.name?.trim() || record.stock < 0 || record.capacity <= 0 || !Number.isFinite(record.unitCost) || record.unitCost < 0) return res.status(400).json({ error: 'Enter valid product details and a non-negative unit cost.' });
      record.id = `p${Date.now()}`;
    } else if (collection === 'customers') {
      record.orders = Number(record.orders || 0);
      record.last = 'Today';
      record.id = `c${Date.now()}`;
      record.contact = String(record.contact || '').trim().toLowerCase();
      record.phone = String(record.phone || '').trim();
      if (!record.name?.trim() || !validEmail(record.contact)) return res.status(400).json({ error: 'Enter customer name and a valid email address.' });
      if (record.phone && !validPhone(record.phone)) return res.status(400).json({ error: 'Enter a valid contact number.' });
      if (data.customers.some((item) => item.contact?.toLowerCase() === record.contact)) return res.status(409).json({ error: 'A customer with this email already exists.' });
    } else {
      record.amount = Number(record.amount);
      record.quantity = Number(record.quantity);
      record.status = 'Pending';
      record.paymentMethod = ['Cash', 'GCash'].includes(record.paymentMethod) ? record.paymentMethod : 'Cash';
      record.paymentStatus = 'Unpaid';
      record.id = `PF-${Math.max(2024, ...data.orders.map((order) => Number(order.id.replace('PF-', '')) || 0)) + 1}`;
      if (!record.customer?.trim() || !record.item?.trim() || !Number.isFinite(record.amount) || record.amount < 0 || !Number.isInteger(record.quantity) || record.quantity < 1) return res.status(400).json({ error: 'Enter valid order details.' });
      if (!data.inventory.some((item) => item.id === record.stockId)) return res.status(400).json({ error: 'Choose a valid inventory item.' });
      const customer = data.customers.find((item) => item.name === record.customer);
      if (customer) record.customerEmail = customer.contact.toLowerCase();
    }
    data[collection].unshift(record);
    saveData();
    if (collection === 'customers') logActivity(req.session, { id: record.id, email: record.contact }, 'customer.created', ['name', 'contact', 'phone']);
    return res.status(201).json(record);
  });

  app.put(`/api/${collection}/:id`, requireAuth, requireAdmin, (req, res) => {
    const index = data[collection].findIndex((record) => record.id === req.params.id);
    if (index === -1) return res.status(404).json({ error: 'Record not found.' });
    const previousRecord = data[collection][index];
    const record = { ...previousRecord };
    for (const key of allowed) if (Object.prototype.hasOwnProperty.call(req.body, key)) record[key] = req.body[key];
    if (collection === 'inventory') {
      record.stock = Number(record.stock);
      record.capacity = Number(record.capacity);
      record.unitCost = Number(record.unitCost ?? 0);
      if (record.stock < 0 || record.capacity <= 0 || !Number.isFinite(record.unitCost) || record.unitCost < 0) return res.status(400).json({ error: 'Stock cannot be negative, capacity must be positive, and unit cost cannot be negative.' });
    }
    if (collection === 'customers') {
      record.orders = Number(record.orders || 0);
      record.contact = String(record.contact || '').trim().toLowerCase();
      record.phone = String(record.phone || '').trim();
      if (!record.name?.trim() || !validEmail(record.contact)) return res.status(400).json({ error: 'Enter customer name and a valid email address.' });
      if (record.phone && !validPhone(record.phone)) return res.status(400).json({ error: 'Enter a valid contact number.' });
      if (data.customers.some((item, itemIndex) => itemIndex !== index && item.contact?.toLowerCase() === record.contact)) return res.status(409).json({ error: 'That email address already belongs to another customer.' });
    }
    const linkedAccount = collection === 'customers'
      ? accounts.find((account) => account.role === 'customer' && account.email === previousRecord.contact?.toLowerCase())
      : null;
    if (linkedAccount && record.contact !== previousRecord.contact?.toLowerCase() && accounts.some((account) => account.id !== linkedAccount.id && account.email === record.contact)) {
      return res.status(409).json({ error: 'That email address is already used by another account.' });
    }
    if (collection === 'orders') {
      record.amount = Number(record.amount);
      record.quantity = Number(record.quantity);
      record.status = previousRecord.status;
      if (record.paymentMethod !== 'Cash' && record.paymentMethod !== 'GCash') return res.status(400).json({ error: 'Choose Cash or GCash as the payment method.' });
      record.paymentStatus = previousRecord.paymentStatus || 'Unpaid';
      if (!Number.isFinite(record.amount) || record.amount < 0 || !Number.isInteger(record.quantity) || record.quantity < 1) return res.status(400).json({ error: 'Enter a valid order amount and quantity.' });
      if (!data.inventory.some((item) => item.id === record.stockId)) return res.status(400).json({ error: 'Choose a valid inventory item.' });
      if (!record.customer?.trim() || !record.item?.trim()) return res.status(400).json({ error: 'Enter a customer and print item.' });
      const customer = data.customers.find((item) => item.name === record.customer);
      if (customer) record.customerEmail = customer.contact.toLowerCase();
      else if (record.customer !== previousRecord.customer) delete record.customerEmail;
    }
    data[collection][index] = record;
    saveData();
    if (collection === 'customers') {
      const changes = ['name', 'contact', 'phone', 'status'].filter((key) => previousRecord[key] !== record[key]);
      if (linkedAccount) updateAccount(linkedAccount, { name: record.name, email: record.contact, phone: record.phone }, req.session, 'account.updated');
      logActivity(req.session, { id: record.id, email: record.contact }, 'customer.updated', changes);
    }
    return res.json(record);
  });

  app.delete(`/api/${collection}/:id`, requireAuth, requireAdmin, (req, res) => {
    const record = data[collection].find((item) => item.id === req.params.id);
    if (!record) return res.status(404).json({ error: 'Record not found.' });
    if (collection === 'orders' && /^[a-f0-9]{32}$/.test(record.fileId || '')) {
      const filePath = path.join(uploadDirectory, record.fileId);
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    }
    if (collection === 'customers') logActivity(req.session, { id: record.id, email: record.contact }, 'customer.deleted', ['name', 'contact', 'phone']);
    const before = data[collection].length;
    data[collection] = data[collection].filter((record) => record.id !== req.params.id);
    if (data[collection].length === before) return res.status(404).json({ error: 'Record not found.' });
    saveData();
    return res.json({ ok: true });
  });
}

app.get('/api/orders/:id/file', requireAuth, requireOrderManager, (req, res) => {
  const order = data.orders.find((item) => item.id === req.params.id);
  if (!order?.fileId || !/^[a-f0-9]{32}$/.test(order.fileId)) return res.status(404).json({ error: 'Print file not found.' });
  res.setHeader('X-Content-Type-Options', 'nosniff');
  return res.download(path.join(uploadDirectory, order.fileId), order.fileName, (error) => {
    if (error && !res.headersSent) {
      res.status(error.code === 'ENOENT' ? 404 : 500).json({ error: error.code === 'ENOENT' ? 'Print file not found.' : 'Could not download the print file.' });
    }
  });
});

app.post('/api/orders/:id/advance', requireAuth, requireOrderManager, (req, res) => {
  const order = data.orders.find((item) => item.id === req.params.id);
  if (!order) return res.status(404).json({ error: 'Order not found.' });
  if (order.status === 'Pending') {
    order.status = 'Printing';
  } else if (order.status === 'Printing') {
    if (!Number.isFinite(Number(order.amount)) || Number(order.amount) <= 0) return res.status(409).json({ error: 'Set a positive order total before completing this order.' });
    const material = data.inventory.find((item) => item.id === order.stockId);
    if (!material || material.stock < Number(order.quantity || 0)) return res.status(400).json({ error: 'Not enough material to complete this order.' });
    material.stock -= Number(order.quantity || 0);
    order.status = 'Completed';
    order.completedAt = dateKey(0);
    data.sales.unshift({ id: `s${Date.now()}`, name: order.item, date: dateKey(0), amount: order.amount, type: 'Sale', order: order.id });
  } else {
    return res.status(409).json({ error: 'This order is already completed.' });
  }
  saveData();
  return res.json(order);
});

app.post('/api/orders/:id/payment', requireAuth, requireAdmin, (req, res) => {
  const order = data.orders.find((item) => item.id === req.params.id);
  if (!order) return res.status(404).json({ error: 'Order not found.' });
  if (order.paymentStatus === 'Paid') return res.status(409).json({ error: 'Payment has already been recorded.' });
  order.paymentStatus = 'Paid';
  order.paidAt = dateKey(0);
  saveData();
  logActivity(req.session, { id: order.id, email: order.customerEmail || order.customer }, 'order.payment_recorded', ['paymentStatus']);
  return res.json(order);
});

app.post('/api/waste', requireAuth, requireAdmin, (req, res) => {
  const quantity = Number(req.body.amount);
  const material = data.inventory.find((item) => item.id === req.body.stockId);
  if (!material || !Number.isFinite(quantity) || quantity <= 0) return res.status(400).json({ error: 'Enter a valid waste quantity.' });
  if (material.stock < quantity) return res.status(400).json({ error: 'Not enough stock to record this waste.' });
  material.stock -= quantity;
  data.sales.unshift({ id: `s${Date.now()}`, name: req.body.name?.trim() || material.name, date: dateKey(0), amount: quantity, type: 'Waste', order: '—' });
  saveData();
  return res.status(201).json({ ok: true });
});

app.put('/api/settings', requireAuth, requireAdmin, (req, res) => {
  data.settings = { ...data.settings, ...req.body };
  if (Array.isArray(req.body.rates)) data.rates = req.body.rates.map((rate) => ({ name: String(rate.name), price: Number(rate.price) })).filter((rate) => Number.isFinite(rate.price) && rate.price >= 0);
  saveData();
  return res.json(data);
});

app.get('/api/backup', requireAuth, requireAdmin, (req, res) => {
  res.setHeader('Content-Disposition', 'attachment; filename="printflow-backup.json"');
  res.json(data);
});

app.post('/api/backup/import', requireAuth, requireAdmin, (req, res) => {
  if (!validData(req.body)) return res.status(400).json({ error: 'This is not a valid PrintFlow backup.' });
  data = req.body;
  ensureInventoryUnitCosts(data);
  saveData();
  return res.json({ ok: true });
});

app.use(express.static(path.join(root, 'dist')));
app.use((req, res) => {
  if (req.path.startsWith('/api/')) return res.status(404).json({ error: 'Endpoint not found.' });
  return res.sendFile(path.join(root, 'dist', 'index.html'));
});

if (process.env.NODE_ENV !== 'test') {
  app.listen(port, () => console.log(`PrintFlow server running on http://localhost:${port}`));
}

export { app, data, seed, saveData };
