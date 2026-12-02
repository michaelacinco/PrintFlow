import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import bcrypt from 'bcryptjs';
import multer from 'multer';
import PDFDocument from 'pdfkit';
import { MongoClient, ObjectId } from 'mongodb';

const root = path.dirname(fileURLToPath(import.meta.url));
const dataDirectory = path.join(root, 'data');
const dataFile = process.env.PRINTFLOW_DATA_FILE || path.join(dataDirectory, 'printflow.json');
const storageDirectory = path.dirname(dataFile);
const accountsFile = path.join(storageDirectory, 'accounts.json');
const uploadDirectory = path.join(storageDirectory, 'uploads');
const auditFile = path.join(storageDirectory, 'activity-log.json');
const sessionsFile = path.join(storageDirectory, 'sessions.json');
const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/printflow';
const port = Number(process.env.PORT || 4173);
const sessionLifetimeMs = 30 * 24 * 60 * 60 * 1000;
const app = express();
let mongoClient;
let mongoCollections;
let mongoMetadata;
let mongoWriteQueue = Promise.resolve();

fs.mkdirSync(dataDirectory, { recursive: true });
fs.mkdirSync(uploadDirectory, { recursive: true });

function dateKey(offset = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

const demoCustomerPool = [
  { id: 'demo-customer-06', name: 'Sofia Reyes', contact: 'sofia.reyes@example.test', phone: '0917 201 4506', orders: 0, last: '—', status: 'Active' },
  { id: 'demo-customer-07', name: 'Gabriel Tan', contact: 'gabriel.tan@example.test', phone: '0918 302 5707', orders: 2, last: 'Yesterday', status: 'Active' },
  { id: 'demo-customer-08', name: 'Isabella Flores', contact: 'isabella.flores@example.test', phone: '0919 403 6808', orders: 1, last: 'Today', status: 'Active' },
  { id: 'demo-customer-09', name: 'Mateo Garcia', contact: 'mateo.garcia@example.test', phone: '0920 504 7909', orders: 4, last: 'Nov 24, 2026', status: 'Active' },
  { id: 'demo-customer-10', name: 'Chloe Bautista', contact: 'chloe.bautista@example.test', phone: '0921 605 8010', orders: 0, last: '—', status: 'Inactive' },
  { id: 'demo-customer-11', name: 'Liam Mendoza', contact: 'liam.mendoza@example.test', phone: '0922 706 8111', orders: 3, last: 'Nov 25, 2026', status: 'Active' },
  { id: 'demo-customer-12', name: 'Amara Villanueva', contact: 'amara.villanueva@example.test', phone: '0923 807 8212', orders: 1, last: 'Nov 26, 2026', status: 'Active' },
  { id: 'demo-customer-13', name: 'Ethan Navarro', contact: 'ethan.navarro@example.test', phone: '0924 908 8313', orders: 0, last: '—', status: 'Active' },
  { id: 'demo-customer-14', name: 'Maya Castillo', contact: 'maya.castillo@example.test', phone: '0925 109 8414', orders: 5, last: 'Nov 27, 2026', status: 'Active' },
  { id: 'demo-customer-15', name: 'Lucas Dela Cruz', contact: 'lucas.delacruz@example.test', phone: '0926 210 8515', orders: 2, last: 'Nov 28, 2026', status: 'Inactive' },
];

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
    ...demoCustomerPool.slice(0, 5),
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

function queueMongoWrite(operation) {
  const result = mongoWriteQueue.then(operation);
  mongoWriteQueue = result.catch(() => {});
  return result;
}

function withoutMongoId(document) {
  if (!document) return null;
  const { _id, ...record } = document;
  return record;
}

async function replaceRecords(collection, records, getId = (record) => record.id) {
  const documents = records.map((record) => ({ ...record, _id: getId(record) }));
  if (documents.length) {
    await collection.bulkWrite(documents.map((document) => ({
      replaceOne: { filter: { _id: document._id }, replacement: document, upsert: true },
    })));
  }
  await collection.deleteMany({ _id: { $nin: documents.map((document) => document._id) } });
}

async function persistDataSnapshot(snapshot) {
  await replaceRecords(mongoCollections.orders, snapshot.orders);
  await replaceRecords(mongoCollections.inventory, snapshot.inventory);
  await replaceRecords(mongoCollections.customers, snapshot.customers);
  const sales = snapshot.sales.map(({ order, ...sale }) => ({ ...sale, orderId: order }));
  await replaceRecords(mongoCollections.sales, sales, (sale) => sale.id);
  await replaceRecords(mongoCollections.rates, snapshot.rates, (rate) => rate.name);
  await mongoCollections.settings.replaceOne(
    { _id: 'business' },
    { ...snapshot.settings, _id: 'business' },
    { upsert: true },
  );
}

async function saveData() {
  if (process.env.NODE_ENV === 'test') {
    fs.writeFileSync(dataFile, JSON.stringify(data, null, 2));
    return;
  }
  if (!mongoCollections) throw new Error('MongoDB is not connected.');
  const snapshot = structuredClone(data);
  await queueMongoWrite(() => persistDataSnapshot(snapshot));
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

const inventoryRateByName = {
  'a4 paper': 'Black & White Printing',
  'bond paper': 'Photocopy',
  'ink cartridge': 'Color Printing',
  'photo paper': 'Photo Printing',
  'glossy paper': 'Photo Printing',
  'vinyl sticker': 'Paper Cutting',
};

function mappedInventoryUnitCost(item) {
  const rateName = inventoryRateByName[String(item.name || '').trim().toLowerCase()];
  const rate = rateName && data.rates.find((candidate) => candidate.name === rateName);
  return rate && Number.isFinite(Number(rate.price)) ? Number(rate.price) : null;
}

function syncInventoryUnitCostsFromRates() {
  let changed = false;
  for (const item of data.inventory) {
    const cost = mappedInventoryUnitCost(item);
    if (cost !== null && Number(item.unitCost) !== cost) {
      item.unitCost = cost;
      changed = true;
    }
  }
  return changed;
}

ensureInventoryUnitCosts(data);

function validData(value) {
  return value && ['orders', 'inventory', 'customers', 'sales', 'rates', 'settings'].every((key) => Object.prototype.hasOwnProperty.call(value, key));
}

const testAccounts = process.env.NODE_ENV === 'test' ? [
  { id: 'test-admin', email: 'admin@printflow.test', username: 'test.admin', phone: '', passwordHash: bcrypt.hashSync('test-only-password', 10), role: 'admin', name: 'Test Administrator', active: true },
  { id: 'test-customer', email: 'mia.santos@email.com', username: 'mia.santos', phone: '', passwordHash: bcrypt.hashSync('test-only-password', 10), role: 'customer', name: 'Mia Santos', active: true },
  { id: 'test-staff', email: 'staff@printflow.test', username: 'test.staff', phone: '', passwordHash: bcrypt.hashSync('test-only-password', 10), role: 'staff', name: 'Test Staff', active: true },
] : [];
let accounts = fs.existsSync(accountsFile) ? JSON.parse(fs.readFileSync(accountsFile, 'utf8')) : testAccounts;
if (!Array.isArray(accounts) || accounts.some((account) => !account.email || !account.passwordHash || !account.role || !account.name)) {
  throw new Error('The saved customer account data is invalid.');
}
function normalizeAccounts() {
  for (const account of accounts) {
    if (!account.id) account.id = crypto.randomUUID();
    if (!account.username) account.username = account.email.split('@')[0];
    if (!account.phone) account.phone = '';
    delete account.verified;
    delete account.fontSize;
    if (typeof account.active !== 'boolean') account.active = true;
    if (!account.createdAt) account.createdAt = new Date().toISOString();
  }
}
normalizeAccounts();
let activityLog = fs.existsSync(auditFile) ? JSON.parse(fs.readFileSync(auditFile, 'utf8')) : [];
if (!Array.isArray(activityLog)) throw new Error('The saved activity log is invalid.');
let activityIdsChanged = false;
for (const entry of activityLog) {
  if (!entry.id) {
    entry.id = crypto.randomUUID();
    activityIdsChanged = true;
  }
}
if (activityIdsChanged) fs.writeFileSync(auditFile, JSON.stringify(activityLog, null, 2));
for (const order of data.orders) {
  if (order.customerEmail) continue;
  const customer = data.customers.find((item) => item.name === order.customer);
  const account = customer && accounts.find((item) => item.role === 'customer' && item.email === customer.contact.toLowerCase());
  if (account) order.customerEmail = account.email;
}
const sessions = new Map();
if (fs.existsSync(sessionsFile)) {
  try {
    const savedSessions = JSON.parse(fs.readFileSync(sessionsFile, 'utf8'));
    for (const [tokenHash, session] of savedSessions) {
      if (session?.accountId && Number(session.expiresAt) > Date.now()) sessions.set(tokenHash, session);
    }
    fs.writeFileSync(sessionsFile, JSON.stringify([...sessions]));
  } catch {
    fs.writeFileSync(sessionsFile, '[]');
  }
}

function saveSessions() {
  fs.writeFileSync(sessionsFile, JSON.stringify([...sessions]));
}

function sessionForToken(token) {
  if (!token) return null;
  const key = crypto.createHash('sha256').update(token).digest('hex');
  const session = sessions.get(key);
  if (!session) return null;
  if (session.expiresAt <= Date.now()) {
    sessions.delete(key);
    saveSessions();
    return null;
  }
  return session;
}

function revokeAccountSessions(accountId) {
  for (const [key, session] of sessions) if (session.accountId === accountId) sessions.delete(key);
  saveSessions();
}

app.use(express.json({ limit: '2mb' }));

app.get('/api/health', async (req, res) => {
  if (!mongoClient || !mongoCollections) {
    return res.status(503).json({ connected: false, database: null, error: 'MongoDB is not initialized.' });
  }
  try {
    await mongoClient.db().command({ ping: 1 });
    return res.json({ connected: true, database: mongoClient.db().databaseName });
  } catch (error) {
    return res.status(503).json({ connected: false, database: mongoClient.db().databaseName, error: error.message });
  }
});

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
  limits: { fileSize: 25 * 1024 * 1024, files: 1, fields: 10 },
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

async function saveAccounts() {
  if (process.env.NODE_ENV === 'test') {
    fs.writeFileSync(accountsFile, JSON.stringify(accounts, null, 2));
    return;
  }
  if (!mongoCollections) throw new Error('MongoDB is not connected.');
  const snapshot = structuredClone(accounts);
  await queueMongoWrite(() => replaceRecords(mongoCollections.users, snapshot));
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
  };
  if (!fields.name || fields.name.length > 80) return { error: 'Name must be between 1 and 80 characters.' };
  if (!validEmail(fields.email)) return { error: 'Enter a valid email address.' };
  if (!/^[a-z0-9._-]{3,30}$/.test(fields.username)) return { error: 'Username must be 3–30 letters, numbers, dots, underscores, or hyphens.' };
  if (fields.phone && !validPhone(fields.phone)) return { error: 'Enter a valid contact number.' };
  if (accounts.some((item) => item.id !== account.id && (item.email === fields.email || item.username.toLowerCase() === fields.username))) {
    return { error: 'That email or username is already in use.' };
  }
  if (fields.email !== account.email && data.customers.some((item) => item.contact?.toLowerCase() === fields.email && item.contact.toLowerCase() !== account.email)) {
    return { error: 'That email address is already associated with another customer record.' };
  }
  return { fields };
}

async function updateAccount(account, fields, actor, action = 'profile.updated') {
  const previousEmail = account.email;
  const changes = Object.keys(fields).filter((key) => account[key] !== fields[key]);
  if (changes.length === 0) return changes;
  Object.assign(account, fields);
  if (previousEmail !== account.email) {
    for (const order of data.orders) {
      if (order.customerEmail === previousEmail) order.customerEmail = account.email;
    }
  }
  const customer = account.role === 'customer'
    ? data.customers.find((item) => item.contact?.toLowerCase() === previousEmail)
    : null;
  if (customer) {
    customer.contact = account.email;
    customer.name = account.name;
    customer.phone = account.phone;
  }
  if (previousEmail !== account.email || (customer && changes.some((key) => ['name', 'phone'].includes(key)))) {
    await saveData();
  }
  await saveAccounts();
  await logActivity(actor, account, action, changes);
  return changes;
}

function publicAccount(account) {
  const { id, name, email, username, phone, role, active, createdAt } = account;
  return { id, name, email, username, phone, role, active, createdAt };
}

async function logActivity(actor, target, action, changes) {
  const entry = {
    id: crypto.randomUUID(),
    at: new Date().toISOString(),
    actor: { id: actor.id, email: actor.email, role: actor.role },
    target: { id: target.id, email: target.email },
    action,
    changes,
  };
  if (process.env.NODE_ENV === 'test') {
    activityLog.unshift(entry);
    activityLog.length = Math.min(activityLog.length, 1000);
    fs.writeFileSync(auditFile, JSON.stringify(activityLog, null, 2));
    return;
  }
  if (!mongoCollections) throw new Error('MongoDB is not connected.');
  await queueMongoWrite(() => mongoCollections.activity_logs.insertOne({
    _id: entry.id,
    actor: entry.actor,
    target: entry.target,
    action: entry.action,
    changedFields: entry.changes,
    createdAt: new Date(entry.at),
  }));
  activityLog.unshift(entry);
  activityLog.length = Math.min(activityLog.length, 1000);
}

function validatePrintFlowState(state) {
  if (!validData(state.data)) throw new Error('The saved PrintFlow data is invalid.');
  if (!Array.isArray(state.accounts) || state.accounts.some((account) => !account.email || !account.passwordHash || !account.role || !account.name)) {
    throw new Error('The saved customer account data is invalid.');
  }
  if (!Array.isArray(state.activityLog)) throw new Error('The saved activity log is invalid.');
}

function normalizePrintFlowState() {
  let changed = ensureInventoryUnitCosts(data);
  normalizeAccounts();
  for (const order of data.orders) {
    const customer = data.customers.find((item) => item.id === order.customerId)
      || data.customers.find((item) => item.contact?.toLowerCase() === order.customerEmail?.toLowerCase())
      || data.customers.find((item) => item.name?.toLowerCase() === order.customer?.toLowerCase());
    if (!customer) continue;
    if (order.customerId !== customer.id || order.customer !== customer.name || order.customerEmail?.toLowerCase() !== customer.contact?.toLowerCase()) changed = true;
    order.customerId = customer.id;
    order.customer = customer.name;
    order.customerEmail = customer.contact?.toLowerCase();
  }
  for (const sale of data.sales) {
    if (sale.type !== 'Sale' || !sale.order) continue;
    const order = data.orders.find((item) => item.id === sale.order);
    if (!order) continue;
    const product = data.inventory.find((item) => item.id === order.stockId);
    if (sale.quantity === undefined && Number.isFinite(Number(order.quantity))) { sale.quantity = Number(order.quantity); changed = true; }
    if (!sale.productId && order.stockId) { sale.productId = order.stockId; changed = true; }
    if (!sale.productName && product?.name) { sale.productName = product.name; changed = true; }
  }
  return changed;
}

function addMissingDemoCustomers() {
  const contacts = new Set(data.customers.map((customer) => customer.contact?.toLowerCase()).filter(Boolean));
  const ids = new Set(data.customers.map((customer) => customer.id));
  let added = false;
  for (const customer of demoCustomerPool) {
    if (data.customers.length >= 10) break;
    if (ids.has(customer.id) || contacts.has(customer.contact.toLowerCase())) continue;
    data.customers.push({ ...customer });
    ids.add(customer.id);
    contacts.add(customer.contact.toLowerCase());
    added = true;
  }
  return added;
}

async function persistLegacyActivityLog(entries) {
  const operations = entries.map((entry, index) => {
    const fingerprint = crypto.createHash('sha256').update(`${index}:${JSON.stringify(entry)}`).digest('hex');
    entry.id = entry.id || `legacy-${fingerprint}`;
    const document = {
      _id: entry.id,
      actor: entry.actor,
      target: entry.target,
      action: entry.action,
      changedFields: entry.changes,
      createdAt: new Date(entry.at),
    };
    return { replaceOne: { filter: { _id: document._id }, replacement: document, upsert: true } };
  });
  if (operations.length) await mongoCollections.activity_logs.bulkWrite(operations);
}

async function loadMongoState() {
  const [orders, inventory, customers, sales, rates, settings, users, logs] = await Promise.all([
    mongoCollections.orders.find({}).toArray(),
    mongoCollections.inventory.find({}).toArray(),
    mongoCollections.customers.find({}).toArray(),
    mongoCollections.sales.find({}).toArray(),
    mongoCollections.rates.find({}).toArray(),
    mongoCollections.settings.findOne({ _id: 'business' }),
    mongoCollections.users.find({}).toArray(),
    mongoCollections.activity_logs.find({}).sort({ createdAt: -1 }).limit(1000).toArray(),
  ]);
  data = {
    orders: orders.map(withoutMongoId),
    inventory: inventory.map(withoutMongoId),
    customers: customers.map(withoutMongoId),
    sales: sales.map((document) => {
      const { orderId, ...sale } = withoutMongoId(document);
      return { ...sale, order: orderId };
    }),
    rates: rates.map(withoutMongoId),
    settings: withoutMongoId(settings) || structuredClone(seed.settings),
  };
  accounts = users.map(withoutMongoId);
  activityLog = logs.map((document) => ({
    id: String(document._id),
    at: new Date(document.createdAt).toISOString(),
    actor: document.actor,
    target: document.target,
    action: document.action,
    changes: document.changedFields || [],
  }));
}

async function initializeMongo() {
  mongoClient = new MongoClient(mongoUri);
  await mongoClient.connect();
  const db = mongoClient.db();
  mongoCollections = {
    users: db.collection('users'),
    customers: db.collection('customers'),
    inventory: db.collection('inventory'),
    rates: db.collection('rates'),
    settings: db.collection('settings'),
    orders: db.collection('orders'),
    sales: db.collection('sales'),
    activity_logs: db.collection('activity_logs'),
  };
  mongoMetadata = db.collection('printflow_meta');

  await Promise.all([
    mongoCollections.users.createIndex({ email: 1 }, { unique: true }),
    mongoCollections.users.createIndex({ username: 1 }, { unique: true }),
    mongoCollections.customers.createIndex({ contact: 1 }, { unique: true }),
    mongoCollections.rates.createIndex({ name: 1 }, { unique: true }),
    mongoCollections.activity_logs.createIndex({ createdAt: -1 }),
  ]);

  const migrationId = 'native-collections-v1';
  let migration = await mongoMetadata.findOne({ _id: migrationId });
  let normalizedRecordsChanged = false;
  if (migration?.status === 'ready') {
    await loadMongoState();
    if (!validData(data) || !Array.isArray(accounts) || !Array.isArray(activityLog)) {
      throw new Error('The PrintFlow collections in MongoDB are invalid.');
    }
    normalizedRecordsChanged = normalizePrintFlowState() || normalizedRecordsChanged;
  } else {
    if (migration?.status === 'migrating') {
      ({ data, accounts, activityLog } = migration.snapshot);
      for (const entry of activityLog) if (!entry.id) entry.id = crypto.randomUUID();
    } else {
      const saved = await db.collection('app_state').findOne({ _id: 'primary' });
      if (saved) {
        const state = { data: saved.data, accounts: saved.accounts, activityLog: saved.activityLog };
        validatePrintFlowState(state);
        ({ data, accounts, activityLog } = state);
      } else {
        const existingCounts = await Promise.all(
          Object.values(mongoCollections).map((collection) => collection.countDocuments()),
        );
        if (existingCounts.some((count) => count > 0)) {
          throw new Error('PrintFlow MongoDB collections already contain data without a migration marker; refusing to overwrite it.');
        }
      }

      const state = { data, accounts, activityLog };
      validatePrintFlowState(state);
      normalizedRecordsChanged = normalizePrintFlowState() || normalizedRecordsChanged;
      migration = {
        _id: migrationId,
        status: 'migrating',
        snapshot: structuredClone({ data, accounts, activityLog }),
        startedAt: new Date(),
      };
      await mongoMetadata.replaceOne({ _id: migrationId }, migration, { upsert: true });
    }

    validatePrintFlowState({ data, accounts, activityLog });
    normalizedRecordsChanged = normalizePrintFlowState() || normalizedRecordsChanged;
    await persistDataSnapshot(structuredClone(data));
    await replaceRecords(mongoCollections.users, structuredClone(accounts));
    await persistLegacyActivityLog(activityLog);
    await mongoMetadata.updateOne(
      { _id: migrationId },
      { $set: { status: 'ready', migratedAt: new Date() }, $unset: { snapshot: '' } },
    );
  }

  const demoCustomersAdded = addMissingDemoCustomers();
  const inventoryCostsUpdated = syncInventoryUnitCostsFromRates();
  if (normalizedRecordsChanged || demoCustomersAdded || inventoryCostsUpdated) await saveData();
  console.log(`PrintFlow connected to MongoDB database "${db.databaseName}" using separate collections.`);
}

function createSession(account, res) {
  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  sessions.set(tokenHash, { accountId: account.id, expiresAt: Date.now() + sessionLifetimeMs });
  saveSessions();
  const cookieName = account.role === 'customer' ? 'printflow_customer_session' : 'printflow_admin_session';
  res.setHeader('Set-Cookie', `${cookieName}=${token}; HttpOnly; Path=/; SameSite=Strict; Max-Age=${Math.floor(sessionLifetimeMs / 1000)}`);
  return res.json(publicAccount(account));
}

function parseCookies(header = '') {
  return Object.fromEntries(header.split(';').filter(Boolean).map((part) => {
    const index = part.indexOf('=');
    return [decodeURIComponent(part.slice(0, index).trim()), decodeURIComponent(part.slice(index + 1).trim())];
  }));
}

function requestSessionToken(req) {
  const cookies = parseCookies(req.headers.cookie);
  const portal = String(req.headers['x-printflow-portal'] || '').toLowerCase();
  if (portal === 'admin') return cookies.printflow_admin_session || null;
  if (portal === 'customer') return cookies.printflow_customer_session || null;
  return cookies.printflow_session || cookies.printflow_admin_session || cookies.printflow_customer_session || null;
}

function requireAuth(req, res, next) {
  const token = requestSessionToken(req);
  const session = sessionForToken(token);
  const account = session ? accounts.find((item) => item.id === session.accountId) : null;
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
  const portal = String(req.body.portal || '').trim().toLowerCase();
  if (portal === 'admin' && account.role !== 'admin') {
    return res.status(403).json({ error: 'Administrator access is required for this portal.' });
  }
  if (portal === 'customer' && account.role !== 'customer') {
    return res.status(403).json({ error: 'This portal is for customer accounts only.' });
  }
  return createSession(account, res);
});

app.post('/api/auth/register', async (req, res) => {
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
  const account = { id: crypto.randomUUID(), email, username, phone, passwordHash: bcrypt.hashSync(password, 10), role: 'customer', name, active: true, createdAt: new Date().toISOString() };
  accounts.push(account);
  await saveAccounts();

  let customer = data.customers.find((item) => item.contact?.toLowerCase() === email);
  if (customer) {
    customer.name = name;
    customer.phone = phone;
  } else {
    customer = { id: `c${Date.now()}`, name, contact: email, phone, orders: 0, last: 'Today', status: 'Active' };
    data.customers.unshift(customer);
  }
  await saveData();
  await logActivity(account, account, 'account.created', ['name', 'email', 'username', 'phone', 'role']);
  return createSession(account, res);
});

app.post('/api/auth/logout', requireAuth, (req, res) => {
  const token = requestSessionToken(req);
  if (token) sessions.delete(crypto.createHash('sha256').update(token).digest('hex'));
  saveSessions();
  const cookieName = req.session.role === 'customer' ? 'printflow_customer_session' : 'printflow_admin_session';
  res.setHeader('Set-Cookie', [
    `${cookieName}=; HttpOnly; Path=/; SameSite=Strict; Max-Age=0`,
    'printflow_session=; HttpOnly; Path=/; SameSite=Strict; Max-Age=0',
  ]);
  return res.json({ ok: true });
});

app.get('/api/auth/me', (req, res) => {
  const token = requestSessionToken(req);
  const session = sessionForToken(token);
  const account = session ? accounts.find((item) => item.id === session.accountId) : null;
  if (!account || !account.active) return res.json(null);
  return res.json(publicAccount(account));
});

app.put('/api/auth/profile', requireAuth, async (req, res) => {
  const result = profileFields(req.body, req.session);
  if (result.error) return res.status(400).json({ error: result.error });
  await updateAccount(req.session, result.fields, req.session);
  return res.json(publicAccount(req.session));
});

app.post('/api/auth/password', requireAuth, async (req, res) => {
  const currentPassword = String(req.body.currentPassword || '');
  const newPassword = String(req.body.newPassword || '');
  if (!bcrypt.compareSync(currentPassword, req.session.passwordHash)) return res.status(400).json({ error: 'Current password is incorrect.' });
  const passwordBytes = Buffer.byteLength(newPassword, 'utf8');
  if (passwordBytes < 8 || passwordBytes > 72) return res.status(400).json({ error: 'Choose a password between 8 and 72 bytes.' });
  req.session.passwordHash = bcrypt.hashSync(newPassword, 10);
  await saveAccounts();
  await logActivity(req.session, req.session, 'password.changed', ['password']);
  revokeAccountSessions(req.session.id);
  return createSession(req.session, res);
});

app.get('/api/users', requireAuth, requireAdmin, (req, res) => res.json(accounts.map(publicAccount)));

app.post('/api/users', requireAuth, requireAdmin, async (req, res) => {
  const name = String(req.body.name || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const username = String(req.body.username || makeUsername(email)).trim().toLowerCase();
  const phone = String(req.body.phone || '').trim();
  const role = String(req.body.role || 'customer').trim().toLowerCase();
  const password = String(req.body.password || '');
  const active = req.body.active === undefined ? true : req.body.active;
  if (!name || name.length > 80 || !validEmail(email)) return res.status(400).json({ error: 'Enter a name and a valid email address.' });
  if (!/^[a-z0-9._-]{3,30}$/.test(username)) return res.status(400).json({ error: 'Username must be 3–30 letters, numbers, dots, underscores, or hyphens.' });
  if (phone && !validPhone(phone)) return res.status(400).json({ error: 'Enter a valid contact number.' });
  if (!['admin', 'staff', 'customer'].includes(role)) return res.status(400).json({ error: 'Choose a valid account role.' });
  if (typeof active !== 'boolean') return res.status(400).json({ error: 'Account status must be active or inactive.' });
  if (Buffer.byteLength(password, 'utf8') < 8 || Buffer.byteLength(password, 'utf8') > 72) return res.status(400).json({ error: 'Choose a password between 8 and 72 bytes.' });
  if (accounts.some((account) => account.email === email || account.username.toLowerCase() === username)) return res.status(409).json({ error: 'That email or username is already in use.' });

  const account = { id: crypto.randomUUID(), name, email, username, phone, role, active, passwordHash: bcrypt.hashSync(password, 10), createdAt: new Date().toISOString() };
  accounts.push(account);
  if (role === 'customer') {
    const customer = data.customers.find((item) => item.contact?.toLowerCase() === email);
    if (customer) Object.assign(customer, { name, phone, status: active ? 'Active' : 'Inactive' });
    else data.customers.unshift({ id: `c${crypto.randomUUID()}`, name, contact: email, phone, orders: 0, last: 'Today', status: active ? 'Active' : 'Inactive' });
    await saveData();
  }
  await saveAccounts();
  await logActivity(req.session, account, 'account.created', ['name', 'email', 'username', 'phone', 'role', 'active']);
  return res.status(201).json(publicAccount(account));
});

app.put('/api/users/:id', requireAuth, requireAdmin, async (req, res) => {
  const account = accounts.find((item) => item.id === req.params.id);
  if (!account) return res.status(404).json({ error: 'Account not found.' });
  const fields = {
    name: String(req.body.name ?? account.name).trim(),
    email: String(req.body.email ?? account.email).trim().toLowerCase(),
    username: String(req.body.username ?? account.username).trim().toLowerCase(),
    phone: String(req.body.phone ?? account.phone ?? '').trim(),
    role: String(req.body.role ?? account.role).trim().toLowerCase(),
    active: req.body.active === undefined ? account.active : req.body.active,
  };
  const password = String(req.body.password || '');
  if (!fields.name || fields.name.length > 80 || !validEmail(fields.email)) return res.status(400).json({ error: 'Enter a name and a valid email address.' });
  if (!/^[a-z0-9._-]{3,30}$/.test(fields.username)) return res.status(400).json({ error: 'Username must be 3–30 letters, numbers, dots, underscores, or hyphens.' });
  if (fields.phone && !validPhone(fields.phone)) return res.status(400).json({ error: 'Enter a valid contact number.' });
  if (!['admin', 'staff', 'customer'].includes(fields.role)) return res.status(400).json({ error: 'Choose a valid account role.' });
  if (typeof fields.active !== 'boolean') return res.status(400).json({ error: 'Account status must be active or inactive.' });
  if (password && (Buffer.byteLength(password, 'utf8') < 8 || Buffer.byteLength(password, 'utf8') > 72)) return res.status(400).json({ error: 'Choose a password between 8 and 72 bytes.' });
  if (accounts.some((item) => item.id !== account.id && (item.email === fields.email || item.username.toLowerCase() === fields.username))) return res.status(409).json({ error: 'That email or username is already in use.' });
  if (account.id === req.session.id && (fields.role !== 'admin' || !fields.active)) {
    // Administrators may edit their own role or status.
  } else if (account.role === 'admin' && account.active && (fields.role !== 'admin' || !fields.active) && accounts.filter((item) => item.role === 'admin' && item.active).length <= 1) {
    return res.status(409).json({ error: 'The last active administrator cannot be deactivated or changed to another role.' });
  }

  const previousEmail = account.email;
  const previousRole = account.role;
  let customer = data.customers.find((item) => item.contact?.toLowerCase() === previousEmail);
  if ((fields.role === 'customer' || previousRole === 'customer') && data.customers.some((item) => item.id !== customer?.id && item.contact?.toLowerCase() === fields.email)) {
    return res.status(409).json({ error: 'That email address already belongs to another customer record.' });
  }
  const changes = Object.keys(fields).filter((key) => account[key] !== fields[key]);
  if (password) changes.push('password');
  Object.assign(account, fields);
  if (password) account.passwordHash = bcrypt.hashSync(password, 10);
  if (previousEmail !== account.email) {
    for (const order of data.orders) if (order.customerEmail === previousEmail) order.customerEmail = account.email;
  }

  if (!customer && fields.role === 'customer') customer = data.customers.find((item) => item.contact?.toLowerCase() === fields.email);
  if (fields.role === 'customer' || (previousRole === 'customer' && customer)) {
    if (customer) Object.assign(customer, { name: fields.name, contact: fields.email, phone: fields.phone, status: fields.active ? 'Active' : 'Inactive' });
    else data.customers.unshift({ id: `c${crypto.randomUUID()}`, name: fields.name, contact: fields.email, phone: fields.phone, orders: 0, last: 'Today', status: fields.active ? 'Active' : 'Inactive' });
  }

  if (changes.length) {
    await saveData();
    await saveAccounts();
    if (!fields.active || password || fields.role !== previousRole) revokeAccountSessions(account.id);
    await logActivity(req.session, account, 'account.updated', changes);
  }
  return res.json(publicAccount(account));
});
app.delete('/api/users/:id', requireAuth, requireAdmin, async (req, res) => {
  const account = accounts.find((item) => item.id === req.params.id);
  if (!account) return res.status(404).json({ error: 'Account not found.' });
  if (account.id === req.session.id) {
    // Administrators may delete their own account.
  } else if (account.role === 'admin' && account.active && accounts.filter((item) => item.role === 'admin' && item.active).length <= 1) {
    return res.status(409).json({ error: 'The last active administrator cannot be deleted.' });
  }

  const linkedCustomer = account.role === 'customer'
    ? data.customers.find((item) => item.contact?.toLowerCase() === account.email)
    : null;
  accounts = accounts.filter((item) => item.id !== account.id);
  if (linkedCustomer) {
    data.customers = data.customers.filter((item) => item.id !== linkedCustomer.id);
    await saveData();
  }
  await saveAccounts();
  revokeAccountSessions(account.id);
  await logActivity(req.session, account, 'account.deleted', ['account']);
  return res.json({ ok: true });
});

app.get('/api/audit', requireAuth, requireAdmin, (req, res) => res.json(activityLog.slice(0, 250)));

app.delete('/api/audit/:id', requireAuth, requireAdmin, async (req, res) => {
  const index = activityLog.findIndex((entry) => String(entry.id) === req.params.id);
  if (index === -1) return res.status(404).json({ error: 'Activity record not found.' });
  const entry = activityLog[index];

  if (process.env.NODE_ENV === 'test') {
    activityLog = activityLog.filter((item) => item.id !== entry.id);
    fs.writeFileSync(auditFile, JSON.stringify(activityLog, null, 2));
  } else {
    if (!mongoCollections) throw new Error('MongoDB is not connected.');
    const id = ObjectId.isValid(req.params.id) ? new ObjectId(req.params.id) : req.params.id;
    const result = await queueMongoWrite(() => mongoCollections.activity_logs.deleteOne({ _id: id }));
    if (result.deletedCount !== 1) return res.status(404).json({ error: 'Activity record not found.' });
    activityLog.splice(index, 1);
  }

  await logActivity(req.session, { id: entry.target.id, email: entry.target.email }, 'activity.deleted', ['entry']);
  return res.json({ ok: true });
});

app.get('/api/data', requireAuth, requireAdmin, (req, res) => res.json(data));
app.get('/api/staff/workspace', requireAuth, requireOrderManager, (req, res) => res.json({
  orders: data.orders.map(({ id, customer, item, due, pickupTime, status, fileName }) => ({ id, customer, item, due, pickupTime, status, fileName })),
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
  const document = new PDFDocument({ size: 'A5', margin: 38, bufferPages: true });
  const chunks = [];
  document.on('data', (chunk) => chunks.push(chunk));
  const pdf = new Promise((resolve, reject) => {
    document.on('end', () => resolve(Buffer.concat(chunks)));
    document.on('error', reject);
  });
  const navy = '#17264f';
  const blue = '#3157d5';
  const ink = '#24324a';
  const muted = '#6b778b';
  const line = '#dfe5ee';
  const pageWidth = document.page.width - document.page.margins.left - document.page.margins.right;

  document.roundedRect(document.page.margins.left, 38, 46, 46, 8).fillAndStroke('#edf2ff', blue);
  document.fontSize(22).fillColor(blue).text('PF', document.page.margins.left, 51, { width: 46, align: 'center' });

  document.fontSize(20).fillColor(navy).text(data.settings.businessName || 'PrintFlow', document.page.margins.left + 58, 40);
  document.fontSize(8).fillColor(muted).text('PRINT & SERVICES', document.page.margins.left + 58, 64);
  document.fontSize(13).fillColor(ink).text('OFFICIAL RECEIPT', document.page.margins.left + 58, 78);

  document.moveTo(document.page.margins.left, 98).lineTo(document.page.margins.left + pageWidth, 98).strokeColor(line).lineWidth(1).stroke();

  document.moveDown(0.3).fontSize(9).fillColor(muted);
  document.text(`Receipt No.`, document.page.margins.left, 112, { continued: true }).fillColor(ink).text(`  ${order.id}`);
  document.text(`Date`, document.page.margins.left, 128, { continued: true }).fillColor(ink).text(`  ${order.completedAt || order.due}`);
  document.text(`Customer`, document.page.margins.left, 144, { continued: true }).fillColor(ink).text(`  ${req.session.name}`);
  document.text(`Pickup`, document.page.margins.left, 160, { continued: true }).fillColor(ink).text(`  ${order.due || '—'}${order.pickupTime ? ` at ${order.pickupTime}` : ''}`);

  document.moveDown(1).fontSize(10).fillColor(navy).text('ORDER SUMMARY', document.page.margins.left, 172);
  document.moveTo(document.page.margins.left, 188).lineTo(document.page.margins.left + pageWidth, 188).strokeColor(navy).lineWidth(1).stroke();

  document.fontSize(9).fillColor(muted);
  document.text('DESCRIPTION', document.page.margins.left, 198);
  document.text('AMOUNT', document.page.margins.left + pageWidth - 72, 198, { width: 72, align: 'right' });
  document.moveTo(document.page.margins.left, 214).lineTo(document.page.margins.left + pageWidth, 214).strokeColor(line).stroke();

  document.fontSize(11).fillColor(ink).text(order.item, document.page.margins.left, 226, { width: pageWidth - 90 });
  document.text(`PHP ${Number(order.amount || 0).toFixed(2)}`, document.page.margins.left + pageWidth - 82, 226, { width: 82, align: 'right' });
  document.fontSize(9).fillColor(muted).text(`Quantity: ${order.quantity || 1}${order.paper ? `  |  Paper: ${order.paper}` : ''}`, document.page.margins.left, 244);
  document.moveTo(document.page.margins.left, 263).lineTo(document.page.margins.left + pageWidth, 263).strokeColor(line).stroke();

  document.fontSize(9).fillColor(muted).text('Payment method', document.page.margins.left, 276, { continued: true }).fillColor(ink).text(`  ${order.paymentMethod || 'Cash'}`);
  document.text('Payment status', document.page.margins.left, 292, { continued: true }).fillColor(order.paymentStatus === 'Paid' ? '#138b67' : '#b67a10').text(`  ${order.paymentStatus || 'Unpaid'}`);
  if (order.paidAt) document.text('Paid on', document.page.margins.left, 308, { continued: true }).fillColor(ink).text(`  ${order.paidAt}`);

  const totalY = order.paidAt ? 332 : 316;
  document.roundedRect(document.page.margins.left, totalY, pageWidth, 52, 6).fill('#f4f6fb');
  document.fontSize(10).fillColor(muted).text('TOTAL PAID', document.page.margins.left + 14, totalY + 18);
  document.fontSize(17).fillColor(navy).text(`PHP ${Number(order.amount || 0).toFixed(2)}`, document.page.margins.left + 14, totalY + 31, { width: pageWidth - 28, align: 'right' });

  document.moveDown().fontSize(9).fillColor(muted).text('Thank you for your business!', document.page.margins.left, totalY + 76, { width: pageWidth, align: 'center' });
  document.fontSize(8).text('Please keep this receipt for your records.', document.page.margins.left, totalY + 91, { width: pageWidth, align: 'center' });
  document.end();
  const contents = await pdf;
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="receipt-${order.id}.pdf"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  return res.send(contents);
});

app.post('/api/customer/requests', requireAuth, requireCustomer, receivePrintFile, async (req, res) => {
  const instructions = String(req.body.item || '').trim();
  const quantity = Number(req.body.quantity);
  const paymentMethod = String(req.body.paymentMethod || '');
  const pickupDate = String(req.body.pickupDate || '').trim();
  const pickupTime = String(req.body.pickupTime || '').trim();
  const rate = data.rates.find((item) => item.name === req.body.rateName);
  if (!rate || !Number.isFinite(Number(rate.price)) || Number(rate.price) <= 0) {
    return res.status(400).json({ error: 'Choose a print service with a valid price.' });
  }
  const validPickupDate = /^\d{4}-\d{2}-\d{2}$/.test(pickupDate) && !Number.isNaN(new Date(`${pickupDate}T00:00:00`).getTime()) && pickupDate >= dateKey(0);
  const validPickupTime = /^([01]\d|2[0-3]):[0-5]\d$/.test(pickupTime);
  if (instructions.length > 200 || !Number.isSafeInteger(quantity) || quantity < 1 || !req.file || !['Cash', 'GCash'].includes(paymentMethod) || !validPickupDate || !validPickupTime) {
    return res.status(400).json({ error: 'Enter valid print instructions, quantity, payment method, pickup date and time, and attach a print file.' });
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
    customerId: data.customers.find((item) => item.contact?.toLowerCase() === req.session.email.toLowerCase())?.id,
    item: `${String(req.body.paper || 'A4')} · ${rate.name}${instructions ? ` · ${instructions}` : ''} · ${quantity} pcs`,
    due: pickupDate,
    pickupTime,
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
    fs.mkdirSync(uploadDirectory, { recursive: true });
    fs.writeFileSync(filePath, req.file.buffer, { flag: 'wx' });
    data.orders.unshift(order);
    await saveData();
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
  orders: ['customer', 'item', 'due', 'pickupTime', 'status', 'amount', 'stockId', 'quantity', 'paymentMethod', 'paymentStatus'],
};

for (const [collection, allowed] of Object.entries(collectionFields)) {
  app.post(`/api/${collection}`, requireAuth, requireAdmin, async (req, res) => {
    const record = Object.fromEntries(allowed.map((key) => [key, req.body[key]]));
    if (collection === 'inventory') {
      record.stock = Number(record.stock);
      record.capacity = Number(record.capacity);
      record.unitCost = mappedInventoryUnitCost(record) ?? Number(record.unitCost);
      if (!record.name?.trim() || record.stock < 0 || record.capacity <= 0 || !Number.isFinite(record.unitCost) || record.unitCost <= 0) return res.status(400).json({ error: 'Enter valid product details and a positive unit cost.' });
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
      if (customer) {
        record.customer = customer.name;
        record.customerId = customer.id;
        record.customerEmail = customer.contact?.toLowerCase();
      }
      else return res.status(400).json({ error: 'Customer not found.' });
    }
    try {
      const snapshot = structuredClone(data);
      snapshot[collection].push(record);
      await saveData();
      await logActivity(req.session, record, `${collection.slice(0, -1)}.created`, Object.keys(record));
      return res.status(201).json(record);
    } catch (error) {
      return res.status(500).json({ error: 'Failed to save data.' });
    }
  });

  app.put(`/api/${collection}/:id`, requireAuth, requireAdmin, async (req, res) => {
    const record = data[collection].find((item) => String(item.id) === req.params.id);
    if (!record) return res.status(404).json({ error: 'Record not found.' });
    const fields = Object.fromEntries(allowed.map((key) => [key, req.body[key] ?? record[key]]));
    if (collection === 'inventory') {
      fields.stock = Number(fields.stock); fields.capacity = Number(fields.capacity);
      fields.unitCost = mappedInventoryUnitCost(fields) ?? Number(fields.unitCost);
      if (!String(fields.name).trim() || fields.stock < 0 || fields.capacity <= 0 || !Number.isFinite(fields.unitCost) || fields.unitCost <= 0) return res.status(400).json({ error: 'Enter valid product details and a positive unit cost.' });
    } else if (collection === 'customers') {
      fields.name = String(fields.name).trim(); fields.contact = String(fields.contact).trim().toLowerCase(); fields.phone = String(fields.phone || '').trim();
      if (!fields.name || !validEmail(fields.contact) || (fields.phone && !validPhone(fields.phone))) return res.status(400).json({ error: 'Enter valid customer details.' });
      if (data.customers.some((item) => item.id !== record.id && item.contact?.toLowerCase() === fields.contact)) return res.status(409).json({ error: 'That email already belongs to another customer.' });
      const linked = accounts.find((account) => account.role === 'customer' && account.email === record.contact);
      if (linked && accounts.some((account) => account.id !== linked.id && account.email === fields.contact)) return res.status(409).json({ error: 'That email already belongs to another account.' });
      if (linked) { linked.name = fields.name; linked.email = fields.contact; linked.phone = fields.phone; }
      for (const order of data.orders) if (order.customerId === record.id || order.customer === record.name) { order.customer = fields.name; if (order.customerEmail === record.contact) order.customerEmail = fields.contact; order.customerId = record.id; }
    } else {
      fields.amount = Number(fields.amount); fields.quantity = Number(fields.quantity);
      if (!String(fields.customer).trim() || !String(fields.item).trim() || !Number.isFinite(fields.amount) || fields.amount < 0 || !Number.isInteger(fields.quantity) || fields.quantity < 0) return res.status(400).json({ error: 'Enter valid order details.' });
      if (!data.inventory.some((item) => item.id === fields.stockId)) return res.status(400).json({ error: 'Choose a valid inventory item.' });
      if (!['Pending', 'Printing', 'Completed', 'Cancelled'].includes(req.body.status ?? record.status)) return res.status(400).json({ error: 'Invalid order status.' });
      fields.status = req.body.status ?? record.status;
      fields.paymentMethod = req.body.paymentMethod ?? record.paymentMethod;
      if (req.body.paymentStatus !== undefined) fields.paymentStatus = req.body.paymentStatus;
      if (!['Cash', 'GCash'].includes(fields.paymentMethod)) return res.status(400).json({ error: 'Choose a valid payment method.' });
      if (!['Paid', 'Unpaid'].includes(fields.paymentStatus || 'Unpaid')) return res.status(400).json({ error: 'Choose a valid payment status.' });
      const customer = data.customers.find((item) => item.name === fields.customer);
      if (!customer) return res.status(400).json({ error: 'Customer not found.' });
      fields.customer = customer.name;
      fields.customerId = customer.id;
      fields.customerEmail = customer.contact?.toLowerCase();
    }
    const changed = Object.keys(fields).filter((key) => record[key] !== fields[key]);
    Object.assign(record, fields);
    if (collection === 'inventory') syncInventoryUnitCostsFromRates();
    if (collection === 'customers') { await saveAccounts(); }
    await saveData();
    await logActivity(req.session, record, `${collection.slice(0, -1)}.updated`, changed);
    return res.json(record);
  });

  app.delete(`/api/${collection}/:id`, requireAuth, requireAdmin, async (req, res) => {
    const record = data[collection].find((item) => String(item.id) === req.params.id);
    if (!record) return res.status(404).json({ error: 'Record not found.' });
    data[collection] = data[collection].filter((item) => item !== record);
    if (collection === 'customers') {
      accounts = accounts.filter((account) => !(account.role === 'customer' && account.email === record.contact));
      for (const order of data.orders) if (order.customerId === record.id) delete order.customerId;
      await saveAccounts();
    }
    await saveData();
    await logActivity(req.session, record, `${collection.slice(0, -1)}.deleted`, ['record']);
    return res.json({ ok: true });
  });
}

app.put('/api/settings', requireAuth, requireAdmin, async (req, res) => {
  if (Array.isArray(req.body.rates)) {
    if (req.body.rates.length !== data.rates.length) return res.status(400).json({ error: 'Keep the existing pricing matrix services.' });
    const nextRates = [];
    for (const current of data.rates) {
      const submitted = req.body.rates.find((item) => item.name === current.name);
      const price = Number(submitted?.price);
      if (!submitted || !Number.isFinite(price) || price <= 0) return res.status(400).json({ error: `Enter a positive price for ${current.name}.` });
      nextRates.push({ ...current, price });
    }
    const changed = nextRates.filter((rate, index) => rate.price !== data.rates[index].price).map((rate) => rate.name);
    data.rates = nextRates;
    const costsChanged = syncInventoryUnitCostsFromRates();
    await saveData();
    if (changed.length || costsChanged) await logActivity(req.session, { id: 'pricing-matrix', email: req.session.email }, 'rates.updated', changed);
    return res.json({ rates: data.rates });
  }

  const fields = ['businessName', 'owner', 'currency', 'timezone'];
  const updated = {};
  for (const field of fields) {
    const value = String(req.body[field] ?? data.settings[field] ?? '').trim();
    if (!value || value.length > 120) return res.status(400).json({ error: `Enter a valid ${field}.` });
    updated[field] = value;
  }
  const changed = fields.filter((field) => updated[field] !== data.settings[field]);
  data.settings = { ...data.settings, ...updated };
  await saveData();
  if (changed.length) await logActivity(req.session, { id: 'settings', email: req.session.email }, 'settings.updated', changed);
  return res.json(data.settings);
});

app.put('/api/orders/:id/status', requireAuth, requireOrderManager, async (req, res) => {
  const order = data.orders.find((item) => item.id === req.params.id);
  if (!order) return res.status(404).json({ error: 'Order not found.' });
  const status = String(req.body.status || '').trim();
  if (!['Pending', 'Printing', 'Completed', 'Cancelled'].includes(status)) {
    return res.status(400).json({ error: 'Invalid order status.' });
  }
  order.status = status;
  if (status === 'Completed' && !order.completedAt) {
    order.completedAt = new Date().toISOString();
  }
  await saveData();
  await logActivity(req.session, order, 'order.updated', ['status']);
  return res.json(order);
});

app.post('/api/orders/:id/advance', requireAuth, requireOrderManager, async (req, res) => {
  const order = data.orders.find((item) => item.id === req.params.id);
  if (!order) return res.status(404).json({ error: 'Order not found.' });
  if (order.status === 'Pending') order.status = 'Printing';
  else if (order.status === 'Printing') {
    if (!Number.isFinite(Number(order.amount)) || Number(order.amount) <= 0) return res.status(409).json({ error: 'Set a positive order total before completion.' });
    order.status = 'Completed';
    order.completedAt = order.completedAt || new Date().toISOString();
  } else return res.status(409).json({ error: `An order with ${order.status} status cannot be advanced.` });
  await saveData();
  await logActivity(req.session, order, 'order.updated', ['status']);
  return res.json(order);
});

app.post('/api/orders/:id/payment', requireAuth, requireAdmin, async (req, res) => {
  const order = data.orders.find((item) => item.id === req.params.id);
  if (!order) return res.status(404).json({ error: 'Order not found.' });
  if (order.paymentStatus === 'Paid') return res.status(409).json({ error: 'Payment has already been recorded.' });
  if (!Number.isFinite(Number(order.amount)) || Number(order.amount) <= 0) return res.status(409).json({ error: 'Set a positive order total before recording payment.' });
  const now = new Date();
  order.paymentStatus = 'Paid';
  order.paidAt = now.toISOString();
  const product = data.inventory.find((item) => item.id === order.stockId);
  const saleDetails = { name: order.item, productId: order.stockId, productName: product?.name || '', quantity: Number(order.quantity || 1), date: now.toISOString().slice(0, 10), amount: Number(order.amount), type: 'Sale' };
  const sale = data.sales.find((item) => item.order === order.id);
  if (sale) Object.assign(sale, saleDetails);
  else data.sales.unshift({ id: `sale-${order.id}`, ...saleDetails, order: order.id });
  await saveData();
  await logActivity(req.session, order, 'payment.recorded', ['paymentStatus', 'paidAt']);
  return res.json(order);
});

app.get('/api/reports/sales', requireAuth, requireAdmin, (req, res) => {
  const { from, to } = req.query;
  const fromDate = new Date(from);
  const toDate = new Date(to);
  if (Number.isNaN(fromDate.getTime()) || Number.isNaN(toDate.getTime())) {
    return res.status(400).json({ error: 'Invalid date range.' });
  }
  const filteredSales = data.sales.filter((sale) => {
    const date = new Date(sale.date);
    return date >= fromDate && date <= toDate;
  });
  const totalAmount = filteredSales.reduce((sum, sale) => sum + (sale.amount || 0), 0);
  return res.json({ sales: filteredSales, totalAmount });
});

app.get('/api/reports/orders', requireAuth, requireAdmin, (req, res) => {
  const { from, to } = req.query;
  const fromDate = new Date(from);
  const toDate = new Date(to);
  if (Number.isNaN(fromDate.getTime()) || Number.isNaN(toDate.getTime())) {
    return res.status(400).json({ error: 'Invalid date range.' });
  }
  const filteredOrders = data.orders.filter((order) => {
    const date = new Date(order.due);
    return date >= fromDate && date <= toDate;
  });
  const totalAmount = filteredOrders.reduce((sum, order) => sum + (order.amount || 0), 0);
  return res.json({ orders: filteredOrders, totalAmount });
});

app.get('/api/reports/customers', requireAuth, requireAdmin, (req, res) => {
  const { from, to } = req.query;
  const fromDate = new Date(from);
  const toDate = new Date(to);
  if (Number.isNaN(fromDate.getTime()) || Number.isNaN(toDate.getTime())) {
    return res.status(400).json({ error: 'Invalid date range.' });
  }
  const filteredCustomers = data.customers.filter((customer) => {
    const date = new Date(customer.createdAt);
    return date >= fromDate && date <= toDate;
  });
  return res.json({ customers: filteredCustomers });
});

app.get('/api/reports/inventory', requireAuth, requireAdmin, (req, res) => {
  const { lowStock } = req.query;
  const threshold = Number(lowStock) || 0;
  const filteredInventory = data.inventory.filter((item) => item.stock <= threshold);
  return res.json({ inventory: filteredInventory });
});

app.get('/api/reports/activity', requireAuth, requireAdmin, (req, res) => {
  const { from, to } = req.query;
  const fromDate = new Date(from);
  const toDate = new Date(to);
  if (Number.isNaN(fromDate.getTime()) || Number.isNaN(toDate.getTime())) {
    return res.status(400).json({ error: 'Invalid date range.' });
  }
  const filteredActivity = activityLog.filter((entry) => {
    const date = new Date(entry.at);
    return date >= fromDate && date <= toDate;
  });
  return res.json({ activity: filteredActivity });
});

app.get('/api/exports/data', requireAuth, requireAdmin, (req, res) => {
  const json = JSON.stringify({ data, accounts, activityLog }, null, 2);
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const fileName = `printflow-data-${timestamp}.json`;
  const filePath = path.join(uploadDirectory, fileName);
  fs.writeFileSync(filePath, json);
  return res.download(filePath, (err) => {
    if (err) {
      console.error('Error sending file:', err);
      return res.status(500).json({ error: 'Failed to export data.' });
    }
    fs.unlinkSync(filePath);
  });
});

app.post('/api/import/data', requireAuth, requireAdmin, express.json({ limit: '10mb' }), async (req, res) => {
  const { data: importedData, accounts: importedAccounts, activityLog: importedActivityLog } = req.body;
  if (!validData(importedData)) return res.status(400).json({ error: 'Invalid data format.' });
  if (!Array.isArray(importedAccounts) || importedAccounts.some((account) => !account.email || !account.passwordHash || !account.role || !account.name)) {
    return res.status(400).json({ error: 'Invalid account data format.' });
  }
  if (!Array.isArray(importedActivityLog)) return res.status(400).json({ error: 'Invalid activity log data format.' });

  const existingCounts = await Promise.all(
    Object.values(mongoCollections).map((collection) => collection.countDocuments()),
  );
  if (existingCounts.some((count) => count > 0)) {
    return res.status(409).json({ error: 'Cannot import data into non-empty collections.' });
  }

  await Promise.all([
    replaceRecords(mongoCollections.orders, importedData.orders),
    replaceRecords(mongoCollections.inventory, importedData.inventory),
    replaceRecords(mongoCollections.customers, importedData.customers),
    replaceRecords(mongoCollections.sales, importedData.sales, (sale) => sale.id),
    replaceRecords(mongoCollections.rates, importedData.rates, (rate) => rate.name),
    mongoCollections.settings.replaceOne(
      { _id: 'business' },
      { ...importedData.settings, _id: 'business' },
      { upsert: true },
    ),
    replaceRecords(mongoCollections.users, importedAccounts),
    queueMongoWrite(() => mongoCollections.activity_logs.bulkWrite(
      importedActivityLog.map((entry) => ({
        insertOne: {
          document: {
            _id: entry.id,
            actor: entry.actor,
            target: entry.target,
            action: entry.action,
            changedFields: entry.changes,
            createdAt: new Date(entry.at),
          },
        },
      })),
    )),
  ]);
  data = structuredClone(importedData);
  accounts = structuredClone(importedAccounts);
  activityLog = structuredClone(importedActivityLog);
  return res.json({ ok: true });
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error.' });
});

async function startServer() {
  if (process.env.NODE_ENV !== 'test') await initializeMongo();
  app.listen(port, () => {
    console.log(`PrintFlow API server running at http://localhost:${port}`);
    if (process.env.NODE_ENV !== 'production') {
      console.log('Data directory:', dataDirectory);
      console.log('Accounts file:', accountsFile);
      console.log('Uploads directory:', uploadDirectory);
      console.log('Audit file:', auditFile);
      console.log('Sessions file:', sessionsFile);
    }
    if (mongoUri.startsWith('mongodb://')) {
      console.log('MongoDB URI:', mongoUri);
    } else {
      console.log('MongoDB URI: [PROTECTED]');
    }
  });
}

startServer().catch((error) => {
  console.error('PrintFlow could not start:', error.message);
  process.exitCode = 1;
});
