import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

process.env.NODE_ENV = 'test';
const testDataDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'printflow-test-'));
process.env.PRINTFLOW_DATA_FILE = path.join(testDataDirectory, 'printflow.json');
const { app } = await import('../server.mjs');

let server;
let baseUrl;
let adminCookie;

test.before(async () => {
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
  fs.rmSync(testDataDirectory, { recursive: true, force: true });
});

async function request(path, options = {}) {
  const headers = { ...options.headers };
  if (!(options.body instanceof FormData) && !headers['Content-Type']) headers['Content-Type'] = 'application/json';
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers,
  });
  const body = await response.json().catch(() => ({}));
  return { response, body };
}

test('rejects invalid credentials and accepts configured admin credentials', async () => {
  const invalid = await request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'admin@printflow.test', password: 'wrong' }),
  });
  assert.equal(invalid.response.status, 401);

  const valid = await request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'admin@printflow.test', password: 'test-only-password' }),
  });
  assert.equal(valid.response.status, 200);
  assert.equal(valid.body.role, 'admin');
  adminCookie = valid.response.headers.get('set-cookie').split(';')[0];
});

test('login portals reject accounts outside their allowed role', async () => {
  const customerLogin = await request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'mia.santos@email.com', password: 'test-only-password', portal: 'admin' }),
  });
  assert.equal(customerLogin.response.status, 403);

  const adminLogin = await request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'admin@printflow.test', password: 'test-only-password', portal: 'admin' }),
  });
  assert.equal(adminLogin.response.status, 200);

  const wrongCustomerPortal = await request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'admin@printflow.test', password: 'test-only-password', portal: 'customer' }),
  });
  assert.equal(wrongCustomerPortal.response.status, 403);
});

test('requires authentication for workspace data', async () => {
  const session = await request('/api/auth/me');
  assert.equal(session.response.status, 200);
  assert.equal(session.body, null);

  const unauthenticated = await request('/api/data');
  assert.equal(unauthenticated.response.status, 401);

  const workspace = await request('/api/data', { headers: { Cookie: adminCookie } });
  assert.equal(workspace.response.status, 200);
  assert.equal(workspace.body.customers.length, 10);
  assert.equal(new Set(workspace.body.customers.map((customer) => customer.contact)).size, 10);
});

test('inventory supports create, read, update, and delete while validating stock capacity', async () => {
  const invalid = await request('/api/inventory', {
    method: 'POST',
    headers: { Cookie: adminCookie },
    body: JSON.stringify({ name: 'Test Paper', category: 'Paper', stock: 10, capacity: 0, unit: 'sheets' }),
  });
  assert.equal(invalid.response.status, 400);

  const invalidCost = await request('/api/inventory', {
    method: 'POST',
    headers: { Cookie: adminCookie },
    body: JSON.stringify({ name: 'Test Paper', category: 'Paper', stock: 10, capacity: 100, unit: 'sheets', unitCost: -1 }),
  });
  assert.equal(invalidCost.response.status, 400);

  const created = await request('/api/inventory', {
    method: 'POST',
    headers: { Cookie: adminCookie },
    body: JSON.stringify({ name: 'Test Paper', category: 'Paper', stock: 10, capacity: 100, unit: 'sheets', unitCost: 11.25 }),
  });
  assert.equal(created.response.status, 201);
  assert.equal(created.body.unitCost, 11.25);

  const read = await request('/api/data', { headers: { Cookie: adminCookie } });
  assert.equal(read.response.status, 200);
  assert.equal(read.body.inventory.find((item) => item.id === created.body.id).unitCost, 11.25);

  const updated = await request(`/api/inventory/${created.body.id}`, {
    method: 'PUT',
    headers: { Cookie: adminCookie },
    body: JSON.stringify({ ...created.body, stock: 8, unitCost: 9.5 }),
  });
  assert.equal(updated.response.status, 200);
  assert.equal(updated.body.stock, 8);
  assert.equal(updated.body.unitCost, 9.5);

  const removed = await request(`/api/inventory/${created.body.id}`, {
    method: 'DELETE',
    headers: { Cookie: adminCookie },
  });
  assert.equal(removed.response.status, 200);
  const afterDelete = await request('/api/data', { headers: { Cookie: adminCookie } });
  assert.ok(!afterDelete.body.inventory.some((item) => item.id === created.body.id));
});

test('customer login can create an order and order completion updates inventory', async () => {
  const customerLogin = await request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'mia.santos@email.com', password: 'test-only-password' }),
  });
  assert.equal(customerLogin.response.status, 200);
  const customerCookie = customerLogin.response.headers.get('set-cookie').split(';')[0];

  const serviceRates = await request('/api/customer/rates', { headers: { Cookie: customerCookie } });
  assert.equal(serviceRates.response.status, 200);
  assert.equal(serviceRates.body.find((rate) => rate.name === 'Color Printing').price, 12);

  const form = new FormData();
  form.set('item', 'Test color copies');
  form.set('rateName', 'Color Printing');
  form.set('quantity', '10');
  form.set('paper', 'A4');
  form.set('paymentMethod', 'GCash');
  form.set('pickupDate', '2026-12-01');
  form.set('pickupTime', '10:30');
  form.set('file', new Blob(['%PDF-1.7\nCustomer order test'], { type: 'application/pdf' }), 'test.pdf');
  const requestResult = await request('/api/customer/requests', {
    method: 'POST',
    headers: { Cookie: customerCookie },
    body: form,
  });
  assert.equal(requestResult.response.status, 201, JSON.stringify(requestResult.body));
  assert.equal(requestResult.body.order.amount, 120);
  assert.equal(requestResult.body.order.due, '2026-12-01');
  assert.equal(requestResult.body.order.pickupTime, '10:30');

  const customerOrders = await request('/api/customer/orders', { headers: { Cookie: customerCookie } });
  assert.equal(customerOrders.response.status, 200);
  assert.ok(customerOrders.body.some((order) => order.id === requestResult.body.order.id));

  const workspace = await request('/api/data', { headers: { Cookie: adminCookie } });
  assert.equal(workspace.response.status, 200);
  const record = workspace.body.orders.find((order) => order.id === requestResult.body.order.id);

  await request(`/api/orders/${record.id}/advance`, {
    method: 'POST',
    headers: { Cookie: adminCookie },
  });
  const unavailableReceipt = await fetch(`${baseUrl}/api/customer/orders/${record.id}/receipt`, { headers: { Cookie: customerCookie } });
  assert.equal(unavailableReceipt.status, 409);

  const customerPayment = await request(`/api/orders/${record.id}/payment`, {
    method: 'POST',
    headers: { Cookie: customerCookie },
  });
  assert.equal(customerPayment.response.status, 403);
  const recordedPayment = await request(`/api/orders/${record.id}/payment`, {
    method: 'POST',
    headers: { Cookie: adminCookie },
  });
  assert.equal(recordedPayment.body.paymentStatus, 'Paid');
  assert.equal(recordedPayment.body.paymentMethod, 'GCash');

  const priced = await request(`/api/orders/${record.id}`, {
    method: 'PUT',
    headers: { Cookie: adminCookie },
    body: JSON.stringify({ ...record, amount: 120 }),
  });
  assert.equal(priced.body.amount, 120);
  const advance = await request(`/api/orders/${record.id}/advance`, {
    method: 'POST',
    headers: { Cookie: adminCookie },
  });
  assert.equal(advance.response.status, 200);
  assert.equal(advance.body.status, 'Completed');
  const receipt = await fetch(`${baseUrl}/api/customer/orders/${record.id}/receipt`, { headers: { Cookie: customerCookie } });
  assert.equal(receipt.status, 200);
  assert.match(receipt.headers.get('content-type'), /application\/pdf/);
  const receiptContents = Buffer.from(await receipt.arrayBuffer());
  assert.ok(receiptContents.length > 100);
  assert.equal(receiptContents.subarray(0, 4).toString(), '%PDF');

  const beforeDelete = await request('/api/data', { headers: { Cookie: adminCookie } });
  const linkedSale = beforeDelete.body.sales.find((sale) => sale.order === record.id);
  assert.ok(linkedSale);
  const deleted = await request(`/api/orders/${record.id}`, {
    method: 'DELETE',
    headers: { Cookie: adminCookie },
  });
  assert.equal(deleted.response.status, 200);
  const afterDelete = await request('/api/data', { headers: { Cookie: adminCookie } });
  assert.ok(!afterDelete.body.orders.some((order) => order.id === record.id));
  assert.equal(afterDelete.body.sales.find((sale) => sale.id === linkedSale.id).order, null);
});

test('orders without a total cannot be completed', async () => {
  const created = await request('/api/orders', {
    method: 'POST',
    headers: { Cookie: adminCookie },
    body: JSON.stringify({ customer: 'Mia Santos', item: 'Unpriced test order', due: '2026-12-01', amount: 0, stockId: 'a4', quantity: 1, paymentMethod: 'Cash' }),
  });
  assert.equal(created.response.status, 201, JSON.stringify(created.body));

  const printing = await request(`/api/orders/${created.body.id}/advance`, {
    method: 'POST',
    headers: { Cookie: adminCookie },
  });
  assert.equal(printing.body.status, 'Printing');
  const complete = await request(`/api/orders/${created.body.id}/advance`, {
    method: 'POST',
    headers: { Cookie: adminCookie },
  });
  assert.equal(complete.response.status, 409);

  await request(`/api/orders/${created.body.id}`, { method: 'DELETE', headers: { Cookie: adminCookie } });
});

test('customers can register, upload print files, and shop admins can download them', async () => {
  const registration = await request('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ name: 'Print Customer', email: 'print.customer@example.com', password: 'securepass123' }),
  });
  assert.equal(registration.response.status, 200);
  assert.equal(registration.body.role, 'customer');
  const customerCookie = registration.response.headers.get('set-cookie').split(';')[0];
  const savedAccount = JSON.parse(fs.readFileSync(path.join(testDataDirectory, 'accounts.json'), 'utf8'))
    .find((account) => account.email === 'print.customer@example.com');
  assert.match(savedAccount.passwordHash, /^\$2/);
  assert.equal('password' in savedAccount, false);

  const duplicate = await request('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ name: 'Print Customer', email: 'PRINT.CUSTOMER@example.com', password: 'securepass123' }),
  });
  assert.equal(duplicate.response.status, 409);

  const form = new FormData();
  form.set('item', 'Color poster');
  form.set('rateName', 'Color Printing');
  form.set('quantity', '2');
  form.set('paper', 'A3');
  form.set('paymentMethod', 'Cash');
  form.set('pickupDate', '2026-12-02');
  form.set('pickupTime', '14:15');
  form.set('file', new Blob(['%PDF-1.7\nPrintFlow test file'], { type: 'application/pdf' }), 'poster.pdf');
  fs.rmSync(path.join(testDataDirectory, 'uploads'), { recursive: true, force: true });
  const created = await request('/api/customer/requests', {
    method: 'POST',
    headers: { Cookie: customerCookie },
    body: form,
  });
  assert.equal(created.response.status, 201);
  assert.equal(created.body.order.fileName, 'poster.pdf');
  assert.equal(created.body.order.amount, 24);

  const orders = await request('/api/customer/orders', { headers: { Cookie: customerCookie } });
  assert.ok(orders.body.some((order) => order.id === created.body.order.id));
  assert.equal('fileId' in orders.body.find((order) => order.id === created.body.order.id), false);

  const secondRegistration = await request('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ name: 'Another Customer', email: 'another.customer@example.com', password: 'securepass123' }),
  });
  assert.equal(secondRegistration.response.status, 200);
  const secondCookie = secondRegistration.response.headers.get('set-cookie').split(';')[0];
  const otherOrders = await request('/api/customer/orders', { headers: { Cookie: secondCookie } });
  assert.deepEqual(otherOrders.body, []);
  const foreignReceipt = await fetch(`${baseUrl}/api/customer/orders/${created.body.order.id}/receipt`, { headers: { Cookie: secondCookie } });
  assert.equal(foreignReceipt.status, 404);

  const customerDownload = await fetch(`${baseUrl}/api/orders/${created.body.order.id}/file`, { headers: { Cookie: customerCookie } });
  assert.equal(customerDownload.status, 403);

  const shopDownload = await fetch(`${baseUrl}/api/orders/${created.body.order.id}/file`, { headers: { Cookie: adminCookie } });
  assert.equal(shopDownload.status, 200);
  assert.match(shopDownload.headers.get('content-disposition'), /poster\.pdf/);
  assert.match(await shopDownload.text(), /PrintFlow test file/);

  const invalidForm = new FormData();
  invalidForm.set('item', 'Unsupported file');
  invalidForm.set('quantity', '1');
  invalidForm.set('file', new Blob(['not a print document']), 'program.exe');
  const rejected = await request('/api/customer/requests', {
    method: 'POST',
    headers: { Cookie: customerCookie },
    body: invalidForm,
  });
  assert.equal(rejected.response.status, 400);

  const login = await request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'print.customer@example.com', password: 'securepass123' }),
  });
  assert.equal(login.response.status, 200);
});

test('profiles validate and update account details, passwords, and audit history', async () => {
  const registration = await request('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ name: 'Profile Customer', email: 'profile.customer@example.com', password: 'securepass123' }),
  });
  assert.equal(registration.response.status, 200);
  const cookie = registration.response.headers.get('set-cookie').split(';')[0];

  const invalidPhone = await request('/api/auth/profile', {
    method: 'PUT',
    headers: { Cookie: cookie },
    body: JSON.stringify({ phone: 'not-a-number' }),
  });
  assert.equal(invalidPhone.response.status, 400);

  const updated = await request('/api/auth/profile', {
    method: 'PUT',
    headers: { Cookie: cookie },
    body: JSON.stringify({ name: 'Updated Profile', email: 'updated.profile@example.com', username: 'updated.profile', phone: '+639171234567', fontSize: 20 }),
  });
  assert.equal(updated.response.status, 200);
  assert.equal(updated.body.fontSize, 20);
  assert.equal(updated.body.verified, false);

  const invalidPassword = await request('/api/auth/password', {
    method: 'POST',
    headers: { Cookie: cookie },
    body: JSON.stringify({ currentPassword: 'wrong-password', newPassword: 'newsecure123' }),
  });
  assert.equal(invalidPassword.response.status, 400);
  const changedPassword = await request('/api/auth/password', {
    method: 'POST',
    headers: { Cookie: cookie },
    body: JSON.stringify({ currentPassword: 'securepass123', newPassword: 'newsecure123' }),
  });
  assert.equal(changedPassword.response.status, 200);
  assert.equal(changedPassword.body.email, 'updated.profile@example.com');

  const usernameLogin = await request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username: 'updated.profile', password: 'newsecure123' }),
  });
  assert.equal(usernameLogin.response.status, 200);
  const audit = await request('/api/audit', { headers: { Cookie: adminCookie } });
  assert.equal(audit.response.status, 200);
  assert.ok(audit.body.some((entry) => entry.action === 'profile.updated' && entry.target.email === 'updated.profile@example.com'));
  assert.ok(audit.body.some((entry) => entry.action === 'password.changed'));
  const profileActivity = audit.body.find((entry) => entry.action === 'profile.updated' && entry.target.email === 'updated.profile@example.com');
  assert.ok(profileActivity.id);
  const deletedActivity = await request(`/api/audit/${encodeURIComponent(profileActivity.id)}`, {
    method: 'DELETE',
    headers: { Cookie: adminCookie },
  });
  assert.equal(deletedActivity.response.status, 200);
  const auditAfterDelete = await request('/api/audit', { headers: { Cookie: adminCookie } });
  assert.ok(!auditAfterDelete.body.some((entry) => entry.id === profileActivity.id));
  assert.ok(auditAfterDelete.body.some((entry) => entry.action === 'activity.deleted'));
});

test('deleting an inactive customer with no orders removes its linked account and sessions', async () => {
  const registered = await request('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ name: 'Chloe Bautista', email: 'chloe.bautista@example.test', password: 'securepass123' }),
  });
  assert.equal(registered.response.status, 200);
  const customerCookie = registered.response.headers.get('set-cookie').split(';')[0];

  const data = await request('/api/data', { headers: { Cookie: adminCookie } });
  const customer = data.body.customers.find((item) => item.id === 'demo-customer-10');
  assert.ok(customer);
  assert.equal(customer.orders, 0);
  assert.equal(customer.status, 'Inactive');

  const deleted = await request(`/api/customers/${customer.id}`, {
    method: 'DELETE',
    headers: { Cookie: adminCookie },
  });
  assert.equal(deleted.response.status, 200);

  const after = await request('/api/data', { headers: { Cookie: adminCookie } });
  assert.ok(!after.body.customers.some((item) => item.id === customer.id));
  const users = await request('/api/users', { headers: { Cookie: adminCookie } });
  assert.ok(!users.body.some((account) => account.email === 'chloe.bautista@example.test'));
  assert.equal((await request('/api/auth/me', { headers: { Cookie: customerCookie } })).body, null);
});

test('administrators cannot create or edit customer records and backups preserve customer deletions', async () => {
  const before = await request('/api/data', { headers: { Cookie: adminCookie } });
  const customer = before.body.customers.find((item) => item.id === 'c1');
  assert.ok(customer);

  const created = await request('/api/customers', {
    method: 'POST',
    headers: { Cookie: adminCookie },
    body: JSON.stringify({ name: 'CRUD Customer', contact: 'crud.customer@example.com', phone: '+639171112222', status: 'Active' }),
  });
  assert.equal(created.response.status, 403);

  const updated = await request('/api/customers/c1', {
    method: 'PUT',
    headers: { Cookie: adminCookie },
    body: JSON.stringify({ ...customer, name: 'Updated CRUD Customer', status: 'Inactive' }),
  });
  assert.equal(updated.response.status, 403);

  const backup = await request('/api/backup', { headers: { Cookie: adminCookie } });
  backup.body.customers[0].name = 'Backup Attempt';
  const imported = await request('/api/backup/import', {
    method: 'POST',
    headers: { Cookie: adminCookie },
    body: JSON.stringify(backup.body),
  });
  assert.equal(imported.response.status, 200);

  const after = await request('/api/data', { headers: { Cookie: adminCookie } });
  assert.deepEqual(after.body.customers.find((item) => item.id === 'c1'), customer);
  assert.ok(!after.body.customers.some((item) => item.id === 'demo-customer-10'));
});

test('administrator cannot create or edit user accounts; staff cannot use admin APIs or record payments', async () => {
  const created = await request('/api/users', {
    method: 'POST',
    headers: { Cookie: adminCookie },
    body: JSON.stringify({ name: 'Print Staff', email: 'staff@example.com', username: 'print.staff', phone: '', role: 'staff', password: 'temporary123' }),
  });
  assert.equal(created.response.status, 403);

  const before = await request('/api/users', { headers: { Cookie: adminCookie } });
  const testCustomer = before.body.find((account) => account.id === 'test-customer');
  const updated = await request(`/api/users/${testCustomer.id}`, {
    method: 'PUT',
    headers: { Cookie: adminCookie },
    body: JSON.stringify({ name: 'Changed by admin', active: false, verified: true }),
  });
  assert.equal(updated.response.status, 403);

  const staffLogin = await request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username: 'test.staff', password: 'test-only-password' }),
  });
  assert.equal(staffLogin.response.status, 200);
  const staffCookie = staffLogin.response.headers.get('set-cookie').split(';')[0];
  assert.equal((await request('/api/data', { headers: { Cookie: staffCookie } })).response.status, 403);
  assert.equal((await request('/api/staff/workspace', { headers: { Cookie: staffCookie } })).response.status, 200);
  assert.equal((await request('/api/users', { headers: { Cookie: staffCookie } })).response.status, 403);
  assert.equal((await request('/api/users/test-staff', { method: 'DELETE', headers: { Cookie: staffCookie } })).response.status, 403);
  assert.equal((await request('/api/customers/c3', { method: 'DELETE', headers: { Cookie: staffCookie } })).response.status, 403);
  assert.equal((await request('/api/audit/activity-id', { method: 'DELETE', headers: { Cookie: staffCookie } })).response.status, 403);
  assert.equal((await request('/api/orders/PF-2024/payment', {
    method: 'POST',
    headers: { Cookie: staffCookie },
  })).response.status, 403);

  const lastAdmin = await request('/api/users/test-admin', {
    method: 'PUT',
    headers: { Cookie: adminCookie },
    body: JSON.stringify({ active: false }),
  });
  assert.equal(lastAdmin.response.status, 403);
  const selfDelete = await request('/api/users/test-admin', {
    method: 'DELETE',
    headers: { Cookie: adminCookie },
  });
  assert.equal(selfDelete.response.status, 403);
});

test('blocked admin customer edits preserve linked account details and order ownership', async () => {
  const updated = await request('/api/customers/c1', {
    method: 'PUT',
    headers: { Cookie: adminCookie },
    body: JSON.stringify({ name: 'Mia Updated', contact: 'mia.updated@example.com', phone: '+639171234567' }),
  });
  assert.equal(updated.response.status, 403);

  const originalOrder = (await request('/api/data', { headers: { Cookie: adminCookie } })).body.orders.find((order) => order.id === 'PF-2024');
  const changedOrder = await request(`/api/orders/${originalOrder.id}`, {
    method: 'PUT',
    headers: { Cookie: adminCookie },
    body: JSON.stringify({ ...originalOrder, paymentMethod: originalOrder.paymentMethod || 'Cash', customer: 'Another Customer', customerEmail: 'another@example.com' }),
  });
  assert.equal(changedOrder.response.status, 200);
  assert.equal(changedOrder.body.customer, originalOrder.customer);
  assert.equal(changedOrder.body.customerEmail, originalOrder.customerEmail);

  const users = await request('/api/users', { headers: { Cookie: adminCookie } });
  const account = users.body.find((item) => item.email === 'mia.santos@email.com');
  assert.equal(account.name, 'Mia Santos');

  const login = await request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'mia.santos@email.com', password: 'test-only-password' }),
  });
  assert.equal(login.response.status, 200);
  const customerCookie = login.response.headers.get('set-cookie').split(';')[0];
  const orders = await request('/api/customer/orders', { headers: { Cookie: customerCookie } });
  assert.ok(orders.body.some((order) => order.id === 'PF-2024'));
});

test('customer deletion is blocked unless the customer is inactive and has no orders', async () => {
  const before = await request('/api/data', { headers: { Cookie: adminCookie } });
  const originalOrder = before.body.orders.find((order) => order.id === 'PF-2024');
  const activeCustomer = before.body.customers.find((customer) => customer.id === 'c1');
  const inactiveCustomerWithOrders = before.body.customers.find((customer) => customer.id === 'c5');
  const activeCustomerWithoutOrders = before.body.customers.find((customer) => customer.id === 'demo-customer-06');
  assert.ok(activeCustomer);
  assert.ok(inactiveCustomerWithOrders);
  assert.ok(activeCustomerWithoutOrders);

  const login = await request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'mia.santos@email.com', password: 'test-only-password' }),
  });
  assert.equal(login.response.status, 200);
  const customerCookie = login.response.headers.get('set-cookie').split(';')[0];

  for (const customer of [activeCustomer, inactiveCustomerWithOrders, activeCustomerWithoutOrders]) {
    const deleted = await request(`/api/customers/${customer.id}`, {
      method: 'DELETE',
      headers: { Cookie: adminCookie },
    });
    assert.equal(deleted.response.status, 409);
    assert.match(deleted.body.error, /Only inactive customers with no orders/);
  }

  const after = await request('/api/data', { headers: { Cookie: adminCookie } });
  assert.ok(after.body.customers.some((customer) => customer.id === 'c1'));
  assert.ok(after.body.customers.some((customer) => customer.id === 'c5'));
  assert.deepEqual(after.body.orders.find((order) => order.id === 'PF-2024'), originalOrder);
  const users = await request('/api/users', { headers: { Cookie: adminCookie } });
  assert.ok(users.body.some((account) => account.id === 'test-customer'));
  assert.equal((await request('/api/auth/me', { headers: { Cookie: customerCookie } })).body.id, 'test-customer');
});

test('business profile settings can be edited and reject invalid values', async () => {
  const before = await request('/api/data', { headers: { Cookie: adminCookie } });
  const invalid = await request('/api/settings', {
    method: 'PUT',
    headers: { Cookie: adminCookie },
    body: JSON.stringify({ businessName: ' ' }),
  });
  assert.equal(invalid.response.status, 400);

  const saved = await request('/api/settings', {
    method: 'PUT',
    headers: { Cookie: adminCookie },
    body: JSON.stringify({ businessName: 'Test Print Studio', owner: 'Test Owner' }),
  });
  assert.equal(saved.response.status, 200);

  const after = await request('/api/data', { headers: { Cookie: adminCookie } });
  assert.equal(after.body.settings.businessName, 'Test Print Studio');
  assert.equal(after.body.settings.owner, 'Test Owner');
  assert.equal(after.body.settings.currency, before.body.settings.currency);
  assert.equal(after.body.settings.timezone, before.body.settings.timezone);
});

test('administrator can delete staff accounts and revokes their sessions', async () => {
  const login = await request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username: 'test.staff', password: 'test-only-password' }),
  });
  assert.equal(login.response.status, 200);
  const staffCookie = login.response.headers.get('set-cookie').split(';')[0];

  const deleted = await request('/api/users/test-staff', {
    method: 'DELETE',
    headers: { Cookie: adminCookie },
  });
  assert.equal(deleted.response.status, 200);
  const users = await request('/api/users', { headers: { Cookie: adminCookie } });
  assert.ok(!users.body.some((account) => account.id === 'test-staff'));
  assert.equal((await request('/api/auth/me', { headers: { Cookie: staffCookie } })).body, null);
});
