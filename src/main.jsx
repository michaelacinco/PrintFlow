import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import printFlowLogo from './assets/printflow-logo.png';
import '../styles.css';

const NAV = [
  ['dashboard', 'Dashboard'],
  ['orders', 'Orders'],
  ['schedule', 'Pickup schedule'],
  ['inventory', 'Products'],
  ['customers', 'Customers'],
  ['activity', 'Activity log'],
  ['profile', 'Profile & security'],
  ['settings', 'Settings'],
];
const NAV_ICONS = { dashboard: '▦', orders: '≡', schedule: '□', inventory: '▤', customers: '♙', activity: '◷', profile: '⚿', settings: '⚙' };

const INVENTORY_RATE_BY_NAME = {
  'a4 paper': 'Black & White Printing',
  'bond paper': 'Photocopy',
  'ink cartridge': 'Color Printing',
  'photo paper': 'Photo Printing',
  'glossy paper': 'Photo Printing',
  'vinyl sticker': 'Paper Cutting',
};

function inventoryRateName(name) {
  return INVENTORY_RATE_BY_NAME[String(name || '').trim().toLowerCase()] || '';
}

async function api(path, options = {}) {
  const portal = window.location.pathname.toLowerCase().startsWith('/user') ? 'customer' : 'admin';
  const headers = { ...options.headers, 'X-PrintFlow-Portal': portal };
  if (options.body instanceof FormData) {
    delete headers['Content-Type'];
  } else if (!headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  const response = await fetch(path, {
    ...options,
    credentials: 'same-origin',
    headers,
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(body.error || 'Request failed.');
    error.status = response.status;
    throw error;
  }
  return body;
}

function money(value) {
  return `₱${Number(value || 0).toLocaleString('en-PH', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

function pickupLabel(order) {
  if (!order?.due) return 'Not scheduled';
  const date = new Date(`${order.due}T12:00:00`);
  const dateText = date.toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' });
  return `${dateText}${order.pickupTime ? ` · ${order.pickupTime}` : ''}`;
}

function inventoryStatus(item) {
  if (Number(item.stock) <= 0) return 'Out of Stock';
  if (item.stock / item.capacity <= 0.25) return 'Low Stock';
  return 'In Stock';
}

function statusClass(value) {
  return String(value).toLowerCase().replaceAll(' ', '-');
}

function Badge({ value }) {
  return <span className={`badge ${statusClass(value)}`}>{value}</span>;
}

function RecordDetailsModal({ title, record, onClose }) {
  const entries = Object.entries(record).filter(([key, value]) => value !== undefined && !['fileId', 'fileType', 'fileSize'].includes(key));
  return (
    <Modal title={title} onClose={onClose}>
      <dl className="record-details">
        {entries.map(([key, value]) => (
          <div key={key}><dt>{key.replace(/[A-Z]/g, (letter) => ` ${letter.toLowerCase()}`)}</dt><dd>{key === 'unitCost' && Number(value) === 0 ? 'Not set' : ['amount', 'unitCost'].includes(key) ? money(value) : String(value ?? '—')}</dd></div>
        ))}
      </dl>
      <div className="form-actions"><button className="btn primary" type="button" onClick={onClose}>Close</button></div>
    </Modal>
  );
}

function LogoMark() {
  return <img className="brand-logo" src={printFlowLogo} alt="" aria-hidden="true" />;
}

function Logo({ customer = false }) {
  return (
    <div className="login-brand">
      <LogoMark />
      <span>PrintFlow<small>{customer ? 'CUSTOMER PORTAL' : 'PRINTING BUSINESS SYSTEM'}</small></span>
    </div>
  );
}

function RouteAccessDenied({ title, message, destination, buttonText, onSignOut }) {
  return (
    <main className="login-page">
      <section className="login-card">
        <Logo />
        <div className="login-heading">
          <span className="eyebrow">ACCESS RESTRICTED</span>
          <h1>{title}</h1>
          <p>{message}</p>
        </div>
        <button className="btn primary login-submit" type="button" onClick={() => {
          window.history.replaceState({}, '', destination);
          window.location.reload();
        }}>{buttonText}</button>
        <button className="btn login-submit" type="button" onClick={onSignOut}>Sign out and use another account</button>
      </section>
    </main>
  );
}

function App() {
  const [session, setSession] = useState(null);
  const [checking, setChecking] = useState(true);
  const [connectionError, setConnectionError] = useState('');
  const [darkMode, setDarkMode] = useState(() => window.localStorage.getItem('printflow-theme') === 'dark');

  useEffect(() => {
    document.documentElement.dataset.theme = darkMode ? 'dark' : 'light';
    window.localStorage.setItem('printflow-theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  async function checkSession() {
    setChecking(true);
    setConnectionError('');
    try {
      setSession(await api('/api/auth/me'));
    } catch (error) {
      if (error.status === 401) {
        setSession(null);
      } else {
        setConnectionError(error.message);
      }
    } finally {
      setChecking(false);
    }
  }

  useEffect(() => { checkSession(); }, []);

  useEffect(() => {
    if (checking || !session) return;
    const path = window.location.pathname;
    const knownRoute = path === '/admin' || path.startsWith('/admin/') || path === '/user' || path.startsWith('/user/');
    if (path === '/' || !knownRoute) window.history.replaceState({}, '', session.role === 'customer' ? '/user' : '/admin');
  }, [checking, session]);

  async function logout() {
    await api('/api/auth/logout', { method: 'POST' }).catch(() => {});
    setSession(null);
  }

  if (checking) return <main className="login-page"><p>Loading PrintFlow…</p></main>;
  if (connectionError) {
    return (
      <main className="login-page">
        <section className="login-card">
          <Logo />
          <div className="login-heading">
            <span className="eyebrow">CONNECTION ISSUE</span>
            <h1>Can’t reach PrintFlow</h1>
            <p role="alert">{connectionError} Check that the backend is running, then try again.</p>
          </div>
          <button className="btn primary login-submit" type="button" onClick={checkSession}>Try again</button>
        </section>
      </main>
    );
  }
  if (!session) {
    return <Login onLogin={(account) => {
      setSession(account);
      window.history.replaceState({}, '', account.role === 'customer' ? '/user' : '/admin');
    }} />;
  }
  const themeToggle = () => setDarkMode((current) => !current);
  const path = window.location.pathname.toLowerCase();
  const wantsAdmin = path === '/admin' || path.startsWith('/admin/');
  const wantsUser = path === '/user' || path.startsWith('/user/');
  if (wantsAdmin && session.role !== 'admin') {
    return <RouteAccessDenied title="Administrator access required" message="You’re signed in with a non-admin account. Sign out, then sign in with an administrator account." destination="/user" buttonText="Open customer portal" onSignOut={logout} />;
  }
  if (wantsUser && session.role !== 'customer') {
    return <RouteAccessDenied title="Business account" message="This area is for customer accounts." destination="/admin" buttonText="Open workspace" onSignOut={logout} />;
  }
  if (session.role === 'customer') return <CustomerPortal session={session} onLogout={logout} onSessionChange={setSession} darkMode={darkMode} onToggleDarkMode={themeToggle} />;
  if (session.role === 'staff') return <StaffPortal session={session} onLogout={logout} onSessionChange={setSession} darkMode={darkMode} onToggleDarkMode={themeToggle} />;
  return <AdminPortal session={session} onLogout={logout} onSessionChange={setSession} darkMode={darkMode} onToggleDarkMode={themeToggle} />;
}

function Login({ onLogin }) {
  const [registering, setRegistering] = useState(false);
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const path = window.location.pathname.toLowerCase();
  const adminPortal = path === '/admin' || path.startsWith('/admin/');
  const customerPortal = path === '/user' || path.startsWith('/user/');
  const portal = adminPortal ? 'admin' : customerPortal ? 'customer' : '';

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const endpoint = registering ? '/api/auth/register' : '/api/auth/login';
      const body = registering ? { name, username: username || undefined, phone, email, password } : { email, password, portal };
      onLogin(await api(endpoint, { method: 'POST', body: JSON.stringify(body) }));
    } catch (exception) {
      setError(exception.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login-page">
      <section className="login-card" aria-labelledby="login-title">
        <Logo />
        <div className="login-heading">
          <span className="eyebrow">{adminPortal ? 'ADMINISTRATOR ACCESS' : customerPortal ? 'CUSTOMER ACCESS' : 'WELCOME BACK'}</span>
          <h1 id="login-title">{adminPortal ? 'Sign in to Admin Portal' : customerPortal ? 'Sign in to Customer Portal' : 'Sign in to PrintFlow'}</h1>
          <p>{adminPortal ? 'Authorized administrator accounts only.' : customerPortal ? 'Sign in to manage your print requests.' : 'Manage print jobs or check your order progress.'}</p>
        </div>
        <form className="login-form" onSubmit={submit}>
          {registering && <><label htmlFor="register-name">Your name</label><input id="register-name" type="text" autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} maxLength="80" required /></>}
          {registering && <><label htmlFor="register-username">Username (optional)</label><input id="register-username" type="text" autoComplete="username" minLength="3" maxLength="30" pattern="[A-Za-z0-9._-]{3,30}" value={username} onChange={(event) => setUsername(event.target.value)} /></>}
          {registering && <><label htmlFor="register-phone">Contact number (optional)</label><input id="register-phone" type="tel" autoComplete="tel" pattern="[+0-9 ()().-]{7,20}" value={phone} onChange={(event) => setPhone(event.target.value)} /></>}
          <label htmlFor="login-email">{registering ? 'Email address' : 'Email or username'}</label>
          <input id="login-email" type={registering ? 'email' : 'text'} autoComplete="username" placeholder={registering ? 'you@example.com' : 'you@example.com or username'} value={email} onChange={(event) => setEmail(event.target.value)} required />
          <label htmlFor="login-password">Password</label>
          <input id="login-password" type="password" autoComplete={registering ? 'new-password' : 'current-password'} placeholder={registering ? 'At least 8 characters' : 'Enter your password'} value={password} onChange={(event) => setPassword(event.target.value)} minLength={registering ? 8 : undefined} required />
          {error && <p className="login-error" role="alert">{error}</p>}
          <button className="btn primary login-submit" type="submit" disabled={busy}>{busy ? (registering ? 'Creating account…' : 'Signing in…') : (registering ? 'Create customer account' : 'Sign in')}</button>
        </form>
        {!adminPortal && <p className="login-footnote">{registering ? 'Already have an account?' : 'New customer?'} <button className="text-link" type="button" onClick={() => { setError(''); setRegistering(!registering); }}>{registering ? 'Sign in' : 'Create an account'}</button></p>}
      </section>
    </main>
  );
}

function Toast({ message }) {
  return <div className={`toast ${message ? 'show' : ''}`} role="status" aria-live="polite">{message}</div>;
}

function Modal({ title, subtitle, children, onClose }) {
  const dialogRef = useRef(null);
  useEffect(() => {
    const previous = document.activeElement;
    dialogRef.current?.querySelector('input, select, button')?.focus();
    function escape(event) {
      if (event.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('keydown', escape);
      previous?.focus();
    };
  }, [onClose]);

  return (
    <div className="overlay open" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" ref={dialogRef}>
        <div className="modal-head">
          <div><h2 id="modal-title">{title}</h2>{subtitle && <div className="card-sub">{subtitle}</div>}</div>
          <button className="close-btn" type="button" aria-label="Close" onClick={onClose}>×</button>
        </div>
        {children}
      </section>
    </div>
  );
}

function AccountMenu({ session, onEditProfile, onSecurity, onLogout }) {
  const initials = session.name.split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase();
  const role = session.role === 'admin' ? 'Administrator' : session.role === 'staff' ? 'Employee' : 'Customer';
  function choose(action, event) {
    event.currentTarget.closest('details').open = false;
    action();
  }
  return (
    <details className="account-menu">
      <summary className="account-summary">
        <span className="avatar">{initials}</span>
        <span className="account-summary-copy"><strong>{session.name}</strong><small>{role}</small></span>
        <span aria-hidden="true">⌄</span>
      </summary>
      <div className="account-menu-panel">
        <button type="button" onClick={(event) => choose(onEditProfile, event)}>Edit Profile</button>
        <button type="button" onClick={(event) => choose(onSecurity, event)}>Account Security</button>
        <button type="button" onClick={(event) => choose(onLogout, event)}>Sign Out</button>
      </div>
    </details>
  );
}

function ThemeToggle({ darkMode, onToggle }) {
  return (
    <button className="theme-toggle" type="button" aria-pressed={darkMode} aria-label={`Switch to ${darkMode ? 'light' : 'dark'} mode`} title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'} onClick={onToggle}>
      <span aria-hidden="true">{darkMode ? '☀️' : '🌙'}</span>
    </button>
  );
}

function ProfileSettings({ session, onSessionChange, notify }) {
  const [values, setValues] = useState(() => ({ ...session }));
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => setValues({ ...session }), [session]);

  async function saveProfile(event) {
    event.preventDefault();
    if (!window.confirm('Save these profile changes?')) return;
    setBusy(true);
    setError('');
    try {
      const updated = await api('/api/auth/profile', { method: 'PUT', body: JSON.stringify(values) });
      onSessionChange(updated);
      setValues({ ...updated });
      notify('Profile updated.');
    } catch (exception) {
      setError(exception.message);
    } finally {
      setBusy(false);
    }
  }

  async function changePassword(event) {
    event.preventDefault();
    setPasswordError('');
    if (newPassword !== confirmPassword) {
      setPasswordError('New password and confirmation do not match.');
      return;
    }
    if (!window.confirm('Change your password now?')) return;
    setBusy(true);
    try {
      const updated = await api('/api/auth/password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      onSessionChange(updated);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      notify('Password changed.');
    } catch (exception) {
      setPasswordError(exception.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="profile-settings stack">
      <Card title="Profile information" subtitle="Update your name, email, username, and contact number.">
        <form onSubmit={saveProfile}>
          <div className="form-grid">
            <div className="field"><label htmlFor="profile-name">Full name</label><input id="profile-name" value={values.name || ''} maxLength="80" onChange={(event) => setValues({ ...values, name: event.target.value })} required /></div>
            <div className="field"><label htmlFor="profile-username">Username</label><input id="profile-username" value={values.username || ''} minLength="3" maxLength="30" pattern="[A-Za-z0-9._-]{3,30}" onChange={(event) => setValues({ ...values, username: event.target.value })} required /></div>
            <div className="field"><label htmlFor="profile-email">Email address</label><input id="profile-email" type="email" value={values.email || ''} onChange={(event) => setValues({ ...values, email: event.target.value })} required /></div>
            <div className="field"><label htmlFor="profile-phone">Contact number</label><input id="profile-phone" type="tel" value={values.phone || ''} pattern="[+0-9 ()().-]{7,20}" onChange={(event) => setValues({ ...values, phone: event.target.value })} /></div>
            <div className="field"><label>Account status</label><div className="profile-status">{session.active ? 'Active' : 'Inactive'}</div></div>
          </div>
          <p className="request-disclaimer">Email verification is disabled. Your email change is saved immediately.</p>
          {error && <p className="login-error" role="alert">{error}</p>}
          <div className="form-actions"><button className="btn primary" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save profile'}</button></div>
        </form>
      </Card>
      <Card title="Password & security" subtitle="Change your password using your current password.">
        <form onSubmit={changePassword}>
          <div className="form-grid">
            <div className="field"><label htmlFor="current-password">Current password</label><input id="current-password" type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} required /></div>
            <div className="field"><label htmlFor="new-password">New password</label><input id="new-password" type="password" autoComplete="new-password" minLength="8" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} required /></div>
            <div className="field"><label htmlFor="confirm-password">Confirm new password</label><input id="confirm-password" type="password" autoComplete="new-password" minLength="8" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required /></div>
          </div>
          {passwordError && <p className="login-error" role="alert">{passwordError}</p>}
          <div className="form-actions"><button className="btn primary" type="submit" disabled={busy}>{busy ? 'Updating…' : 'Change password'}</button></div>
        </form>
      </Card>
    </div>
  );
}

function AdminPortal({ session, onLogout, onSessionChange, darkMode, onToggleDarkMode }) {
  const [page, setPage] = useState('dashboard');
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [message, setMessage] = useState('');
  const [modal, setModal] = useState(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const toastTimer = useRef(null);

  async function refresh() {
    try {
      setData(await api('/api/data'));
      setLoadError('');
    } catch (error) {
      setLoadError(error.message);
      throw error;
    }
  }

  useEffect(() => { refresh().catch(() => {}); }, []);

  function notify(text) {
    setMessage(text);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setMessage(''), 2600);
  }

  async function mutate(path, options = {}) {
    try {
      const result = await api(path, options);
      await refresh();
      return result;
    } catch (error) {
      notify(error.message);
      throw error;
    }
  }

  if (!data) {
    return (
      <main className="login-page">
        <section className="login-card">
          <Logo />
          <div className="login-heading">
            <span className="eyebrow">{loadError ? 'WORKSPACE UNAVAILABLE' : 'LOADING WORKSPACE'}</span>
            <h1>{loadError ? 'Could not load your workspace' : 'Loading workspace…'}</h1>
            {loadError && <p role="alert">{loadError} Check the backend connection and retry.</p>}
          </div>
          {loadError && <button className="btn primary login-submit" type="button" onClick={() => refresh().catch(() => {})}>Try again</button>}
          {loadError && <button className="btn login-submit" type="button" onClick={onLogout}>Sign out</button>}
        </section>
      </main>
    );
  }

  return (
    <div>
      {mobileOpen && <button className="sidebar-backdrop" aria-label="Close navigation" onClick={() => setMobileOpen(false)} />}
      <aside className={`sidebar ${mobileOpen ? 'open' : ''}`}>
        <div className="brand"><LogoMark /><span>PrintFlow<small>PRINTING BUSINESS SYSTEM</small></span></div>
        <div className="nav-label">Workspace</div>
        <nav className="nav" aria-label="Primary navigation">
          {NAV.map(([id, label]) => (
            <button key={id} type="button" className={page === id ? 'active' : ''} onClick={() => { setPage(id); setMobileOpen(false); }}>
              <span aria-hidden="true">{NAV_ICONS[id]}</span>{label}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="help-card"><strong>Need a hand?</strong><p>Visit our help center to get started.</p><button type="button" onClick={() => notify('Help center demo opened.')}>Open help center ↗</button></div>
          <div className="profile"><div className="avatar">{session.name.split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase()}</div><div className="profile-copy"><div className="profile-name">{session.name}</div><div className="profile-role">{session.role === 'admin' ? 'Administrator' : 'Employee'}</div></div></div>
        </div>
      </aside>
      <main className="main">
        <header className="topbar">
          <button className="mobile-menu" type="button" aria-label="Open navigation" onClick={() => setMobileOpen(true)}>☰</button>
          <div className="crumb">Workspace&nbsp; / &nbsp;<b>{NAV.find((item) => item[0] === page)?.[1]}</b></div>
          <div className="top-actions">
            <ThemeToggle darkMode={darkMode} onToggle={onToggleDarkMode} />
            <AccountMenu session={session} onEditProfile={() => setPage('profile')} onSecurity={() => setPage('profile')} onLogout={onLogout} />
          </div>
        </header>
        <div className="content">
          {page === 'dashboard' && <Dashboard data={data} setPage={setPage} openModal={setModal} session={session} />}
          {page === 'orders' && <Orders data={data} mutate={mutate} notify={notify} openModal={setModal} />}
          {page === 'schedule' && <PickupSchedule data={data} setPage={setPage} />}
          {page === 'inventory' && <Inventory data={data} mutate={mutate} openModal={setModal} notify={notify} />}
          {page === 'customers' && <Customers data={data} mutate={mutate} notify={notify} openModal={setModal} />}
          {page === 'activity' && <ActivityLog mutate={mutate} notify={notify} />}
          {page === 'profile' && <ProfileSettings session={session} onSessionChange={onSessionChange} notify={notify} />}
          {page === 'settings' && <Settings data={data} mutate={mutate} notify={notify} />}
        </div>
      </main>
      {modal && <RecordModal kind={modal.kind} record={modal.record} data={data} mutate={mutate} notify={notify} onClose={() => setModal(null)} />}
      <Toast message={message} />
    </div>
  );
}

function ActivityLog({ mutate, notify }) {
  const [entries, setEntries] = useState([]);
  const [error, setError] = useState('');
  const [selectedEntry, setSelectedEntry] = useState(null);
  const [deletingId, setDeletingId] = useState('');

  async function refresh() {
    try {
      setEntries(await api('/api/audit'));
      setError('');
    } catch (exception) {
      setError(exception.message);
    }
  }
  useEffect(() => { refresh(); }, []);

  async function remove(entry) {
    if (!window.confirm('Delete this activity record permanently?')) return;
    setDeletingId(entry.id);
    setError('');
    try {
      await mutate(`/api/audit/${encodeURIComponent(entry.id)}`, { method: 'DELETE' });
      await refresh();
      setSelectedEntry(null);
      notify('Activity record deleted.');
    } catch (exception) {
      setError(exception.message);
    } finally {
      setDeletingId('');
    }
  }

  return (
    <>
      <ModuleHeader title="Activity log" description="Recent profile, account, and payment changes." />
      {error && <p className="login-error" role="alert">{error}</p>}
      <section className="card module-card">
        <Table headers={['Time', 'Changed by', 'Target account', 'Action', 'Fields', 'Actions']}>
          {entries.map((entry) => <tr key={entry.id}><td>{new Date(entry.at).toLocaleString()}</td><td>{entry.actor.email} <Badge value={entry.actor.role} /></td><td>{entry.target.email}</td><td>{entry.action}</td><td>{entry.changes.join(', ')}</td><td><div className="activity-actions"><button className="activity-action-btn" type="button" aria-label={`View activity by ${entry.actor.email}`} onClick={() => setSelectedEntry(entry)}>View</button><button className="activity-action-btn delete" type="button" aria-label={`Delete activity by ${entry.actor.email}`} disabled={deletingId === entry.id} onClick={() => remove(entry)}>Delete</button></div></td></tr>)}
        </Table>
        {!entries.length && !error && <p className="empty">No account changes recorded yet.</p>}
      </section>
      {selectedEntry && <ActivityDetailsModal entry={selectedEntry} onClose={() => setSelectedEntry(null)} />}
    </>
  );
}

function ActivityDetailsModal({ entry, onClose }) {
  const details = [
    ['Time', new Date(entry.at).toLocaleString()],
    ['Changed by', `${entry.actor.email} (${entry.actor.role})`],
    ['Target account', entry.target.email],
    ['Action', entry.action],
    ['Fields', entry.changes.join(', ') || '—'],
  ];
  return (
    <Modal title="Activity details" onClose={onClose}>
      <dl className="record-details">
        {details.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
      <div className="form-actions"><button className="btn" type="button" onClick={onClose}>Close</button></div>
    </Modal>
  );
}

function StaffPortal({ session, onLogout, onSessionChange, darkMode, onToggleDarkMode }) {
  const [workspace, setWorkspace] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [profileOpen, setProfileOpen] = useState(false);

  async function refresh() {
    setWorkspace(await api('/api/staff/workspace'));
  }
  useEffect(() => { refresh().catch((exception) => setError(exception.message)); }, []);

  async function advance(order) {
    try {
      await api(`/api/orders/${encodeURIComponent(order.id)}/advance`, { method: 'POST' });
      await refresh();
      setMessage(`${order.id} updated.`);
    } catch (exception) {
      setMessage(exception.message);
    }
  }

  return (
    <div className="staff-page">
      <header className="topbar"><div className="crumb">PrintFlow / Employee workspace</div><div className="top-actions"><ThemeToggle darkMode={darkMode} onToggle={onToggleDarkMode} /><AccountMenu session={session} onEditProfile={() => setProfileOpen(true)} onSecurity={() => setProfileOpen(true)} onLogout={onLogout} /></div></header>
      <main className="content">
        <ModuleHeader title="Print queue" description="Review customer print requests and update production status." />
        {message && <p className="request-notice" role="status">{message}</p>}
        {error && <p className="login-error" role="alert">{error}</p>}
        {!workspace ? <p className="empty">Loading employee workspace…</p> : (
          <section className="card module-card">
            <Table headers={['Order', 'Customer', 'Print item', 'File', 'Due date', 'Status', 'Actions']}>
              {workspace.orders.map((order) => <tr key={order.id}><td className="order-id">{order.id}</td><td>{order.customer}</td><td>{order.item}</td><td>{order.fileName ? <a className="text-link" href={`/api/orders/${encodeURIComponent(order.id)}/file`}>{order.fileName}</a> : '—'}</td><td>{pickupLabel(order)}</td><td><Badge value={order.status} /></td><td><button className="mini-btn" type="button" aria-label={`Advance ${order.id}`} disabled={order.status === 'Completed'} onClick={() => advance(order)}>✓</button></td></tr>)}
            </Table>
          </section>
        )}
      </main>
      {profileOpen && <Modal title="Profile & security" onClose={() => setProfileOpen(false)}><ProfileSettings session={session} onSessionChange={onSessionChange} notify={setMessage} /></Modal>}
    </div>
  );
}

function ModuleHeader({ title, description, action, onAction }) {
  return (
    <div className="module-header">
      <div><h1>{title}</h1><p>{description}</p></div>
      {action && <button className="btn primary" type="button" onClick={onAction}>＋ {action}</button>}
    </div>
  );
}

function Dashboard({ data, setPage, openModal, session }) {
  const low = data.inventory.filter((item) => inventoryStatus(item) !== 'In Stock');
  return (
    <>
      <div className="welcome">
        <div><h1>Good morning, {session.name.split(' ')[0]}</h1><p>Here’s what’s happening with your print shop today.</p></div>
        <div className="actions">
          <button className="btn" type="button" onClick={() => setPage('customers')}>♙ Customers</button>
          <button className="btn primary" type="button" onClick={() => openModal({ kind: 'order' })}>＋ Add New Order</button>
          <button className="btn" type="button" onClick={() => openModal({ kind: 'product' })}>＋ Add Product</button>
        </div>
      </div>
      {low.length > 0 && <div className="notice">⚠ {low.length} inventory item{low.length === 1 ? ' needs' : 's need'} attention: {low.map((item) => item.name).join(', ')}</div>}
      <SalesDashboard data={data} />
      <div className="grid-main">
        <div className="stack">
          <Card title="Active Print Queue" subtitle="Keep track of orders on the production floor" link="View all orders" onLink={() => setPage('orders')}>
            <Table headers={['Order number', 'Customer', 'Item', 'Pickup', 'Status']}>
              {data.orders.slice(0, 5).map((order) => <tr key={order.id}><td className="order-id">{order.id}</td><td><strong>{order.customer}</strong></td><td>{order.item}</td><td>{pickupLabel(order)}</td><td><Badge value={order.status} /></td></tr>)}
            </Table>
          </Card>
          <Card title="Consumables Inventory" subtitle="Monitor materials and stock levels" link="View inventory" onLink={() => setPage('inventory')}>
            <Table headers={['Product', 'Category', 'Available stock', 'Status']}>
              {data.inventory.slice(0, 5).map((item) => {
                const percent = Math.max(0, Math.min(100, Math.round(item.stock / item.capacity * 100)));
                return <tr key={item.id}><td><strong>{item.name}</strong></td><td>{item.category}</td><td className="stock-cell"><div className="stock-label"><span>{item.stock} {item.unit}</span><span>{percent}%</span></div><div className="progress"><span className={inventoryStatus(item) === 'Low Stock' ? 'mid' : inventoryStatus(item) === 'Out of Stock' ? 'empty' : ''} style={{ width: `${percent}%` }} /></div></td><td><Badge value={inventoryStatus(item)} /></td></tr>;
              })}
            </Table>
          </Card>
        </div>
        <div className="stack right-column">
          <Card title="Pricing Matrix" subtitle="Standard service rates" link="Edit rates" onLink={() => openModal({ kind: 'rates' })}>
            <div className="pricing-list">{data.rates.map((rate) => <div className="price-row" key={rate.name}><span>{rate.name}</span><strong>{money(rate.price)} <span style={{ color: '#9aa1b1' }}>/ page</span></strong></div>)}</div>
          </Card>
        </div>
      </div>
    </>
  );
}

function Card({ title, subtitle, link, onLink, children }) {
  return (
    <section className="card">
      <div className="card-head"><div><h2 className="card-title">{title}</h2>{subtitle && <div className="card-sub">{subtitle}</div>}</div>{link && <button className="text-link" type="button" onClick={onLink}>{link} →</button>}</div>
      {children}
    </section>
  );
}

function Table({ headers, children, className = '' }) {
  return <div className={`table-wrap ${className}`.trim()}><table><thead><tr>{headers.map((header) => <th key={header}>{header}</th>)}</tr></thead><tbody>{children}</tbody></table></div>;
}

function SearchToolbar({ value, onChange, count, label = 'records', children }) {
  return (
    <div className="module-toolbar">
      <input className="search" type="search" placeholder="Search…" aria-label="Search" value={value} onChange={(event) => onChange(event.target.value)} />
      {children}
      <span style={{ marginLeft: 'auto', color: '#929bad', fontSize: '0.625rem' }}>{count} {label}</span>
    </div>
  );
}

function Orders({ data, mutate, notify, openModal }) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [viewOrder, setViewOrder] = useState(null);
  const rows = data.orders.filter((order) => (!status || order.status === status) && JSON.stringify(order).toLowerCase().includes(search.toLowerCase()));
  async function advance(order) {
    try {
      await mutate(`/api/orders/${encodeURIComponent(order.id)}/advance`, { method: 'POST' });
      notify(order.status === 'Pending' ? `${order.id} is now printing.` : 'Order completed and stock updated.');
    } catch {}
  }
  async function remove(order) {
    if (!window.confirm('Delete this order? This cannot be undone.')) return;
    await mutate(`/api/orders/${encodeURIComponent(order.id)}`, { method: 'DELETE' });
    notify('Order deleted.');
  }
  async function markPaid(order) {
    try {
      await mutate(`/api/orders/${encodeURIComponent(order.id)}/payment`, { method: 'POST' });
      notify(`${order.id} payment recorded.`);
    } catch {}
  }
  return (
    <>
      <ModuleHeader title="Orders" description="Set the final total before completion so customer receipts are accurate." action="New order" onAction={() => openModal({ kind: 'order' })} />
      <section className="card module-card">
        <SearchToolbar value={search} onChange={setSearch} count={rows.length} label="orders">
          <select className="filter-select" aria-label="Filter by status" value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All statuses</option><option>Pending</option><option>Printing</option><option>Completed</option></select>
        </SearchToolbar>
        <Table headers={['Order number', 'Customer', 'Item', 'Print file', 'Payment', 'Pickup', 'Status', 'Actions']}>
          {rows.map((order) => (
            <tr key={order.id}>
              <td className="order-id">{order.id}</td>
              <td><strong>{order.customer}</strong></td>
              <td>{order.item}</td>
              <td>{order.fileName && order.fileId ? <a className="text-link" href={`/api/orders/${encodeURIComponent(order.id)}/file`}>{order.fileName}</a> : order.fileName || '—'}</td>
              <td>{order.paymentMethod || 'Cash'}<br /><Badge value={order.paymentStatus || 'Unpaid'} /></td>
              <td>{pickupLabel(order)}</td>
              <td><Badge value={order.status} /></td>
              <td>
                <div className="row-action order-actions">
                  <button className="order-action-btn view" type="button" aria-label={`View ${order.id}`} onClick={() => setViewOrder(order)}>View</button>
                  <button className="order-action-btn" type="button" aria-label={`Edit ${order.id}`} onClick={() => openModal({ kind: 'order', record: order })}>Edit</button>
                  <button className="order-action-btn advance" type="button" aria-label={order.status === 'Completed' ? `Printed ${order.id}` : `Print ${order.id}`} disabled={order.status === 'Completed'} onClick={() => advance(order)}>{order.status === 'Completed' ? 'Printed' : 'Print'}</button>
                  <button className="order-action-btn payment" type="button" aria-label={order.paymentStatus === 'Paid' ? `Paid ${order.id}` : `Record payment for ${order.id}`} disabled={order.paymentStatus === 'Paid'} onClick={() => markPaid(order)}>{order.paymentStatus === 'Paid' ? 'Paid' : 'Pay'}</button>
                  <button className="order-action-btn delete" type="button" aria-label={`Delete ${order.id}`} onClick={() => remove(order)}>Delete</button>
                </div>
              </td>
            </tr>
          ))}
        </Table>
      </section>
      {viewOrder && <RecordDetailsModal title={`Order ${viewOrder.id}`} record={viewOrder} onClose={() => setViewOrder(null)} />}
    </>
  );
}

function PickupSchedule({ data, setPage }) {
  const now = new Date();
  const [month, setMonth] = useState(new Date(now.getFullYear(), now.getMonth(), 1));
  const [selectedDate, setSelectedDate] = useState(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`);

  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const firstDay = new Date(year, monthIndex, 1).getDay();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const days = [];
  for (let index = 0; index < firstDay; index += 1) days.push(null);
  for (let day = 1; day <= daysInMonth; day += 1) days.push(day);

  function dateKeyForDay(day) {
    return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }
  function changeMonth(offset) {
    setMonth(new Date(year, monthIndex + offset, 1));
  }

  const selectedOrders = data.orders
    .filter((order) => order.due === selectedDate)
    .sort((a, b) => String(a.pickupTime || '99:99').localeCompare(String(b.pickupTime || '99:99')));
  const upcoming = data.orders
    .filter((order) => order.due >= `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}` && order.status !== 'Completed')
    .sort((a, b) => `${a.due}${a.pickupTime}`.localeCompare(`${b.due}${b.pickupTime}`));

  return (
    <>
      <ModuleHeader title="Pickup schedule" description="Review scheduled order pickups by date and time." action="View orders" onAction={() => setPage('orders')} />
      <div className="schedule-layout">
        <section className="card schedule-calendar">
          <div className="schedule-calendar-head">
            <button className="mini-btn" type="button" aria-label="Previous month" onClick={() => changeMonth(-1)}>‹</button>
            <h2>{month.toLocaleDateString('en-PH', { month: 'long', year: 'numeric' })}</h2>
            <button className="mini-btn" type="button" aria-label="Next month" onClick={() => changeMonth(1)}>›</button>
          </div>
          <div className="schedule-weekdays">{['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => <span key={day}>{day}</span>)}</div>
          <div className="schedule-days">
            {days.map((day, index) => {
              if (!day) return <span className="schedule-day empty" key={`empty-${index}`} />;
              const date = dateKeyForDay(day);
              const scheduled = data.orders.filter((order) => order.due === date);
              return (
                <button className={`schedule-day ${selectedDate === date ? 'selected' : ''}`} type="button" key={date} onClick={() => setSelectedDate(date)}>
                  <span className="schedule-day-number">{day}</span>
                  {scheduled.length > 0 && <span className="schedule-count">{scheduled.length}</span>}
                </button>
              );
            })}
          </div>
        </section>
        <aside className="stack schedule-side">
          <Card title="Selected date" subtitle={new Date(`${selectedDate}T12:00:00`).toLocaleDateString('en-PH', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}>
            {selectedOrders.length ? (
              <div className="schedule-appointments">
                {selectedOrders.map((order) => (
                  <div className="schedule-appointment" key={order.id}>
                    <div className="schedule-time">{order.pickupTime || '09:00'}</div>
                    <div><strong>{order.customer}</strong><span>{order.id} · {order.item}</span></div>
                    <Badge value={order.status} />
                  </div>
                ))}
              </div>
            ) : <p className="empty">No pickups scheduled for this date.</p>}
          </Card>
          <Card title="Upcoming pickups" subtitle={`${upcoming.length} scheduled order${upcoming.length === 1 ? '' : 's'}`}>
            {upcoming.slice(0, 6).map((order) => (
              <button className="schedule-upcoming" type="button" key={order.id} onClick={() => { setSelectedDate(order.due); setMonth(new Date(`${order.due}T12:00:00`)); }}>
                <span>{order.pickupTime || '09:00'}</span><div><strong>{order.customer}</strong><small>{order.due} · {order.id}</small></div>
              </button>
            ))}
            {!upcoming.length && <p className="empty">No upcoming pickups.</p>}
          </Card>
        </aside>
      </div>
    </>
  );
}

function Inventory({ data, mutate, openModal, notify }) {
  const [search, setSearch] = useState('');
  const [viewItem, setViewItem] = useState(null);
  const rows = data.inventory.filter((item) => JSON.stringify(item).toLowerCase().includes(search.toLowerCase()));
  async function remove(item) {
    if (!window.confirm('Delete this product? This cannot be undone.')) return;
    await mutate(`/api/inventory/${encodeURIComponent(item.id)}`, { method: 'DELETE' });
    notify('Product deleted.');
  }
  return (
    <>
      <ModuleHeader title="Products" description="Manage stock and unit costs linked to the Pricing Matrix." action="Add product" onAction={() => openModal({ kind: 'product' })} />
      {rows.some((item) => inventoryStatus(item) !== 'In Stock') && <div className="notice">⚠ Low stock: {rows.filter((item) => inventoryStatus(item) !== 'In Stock').map((item) => `${item.name} (${inventoryStatus(item)})`).join(' · ')}</div>}
      <section className="card module-card">
        <div className="card-head"><div><h2 className="card-title">Inventory overview</h2><div className="card-sub">Catalog, quantity, and mapped service rates</div></div></div>
        <SearchToolbar value={search} onChange={setSearch} count={rows.length} label="products" />
        <Table headers={['Item', 'Category', 'Stock', 'Unit cost', 'Cost basis', 'Status', 'Actions']}>
          {rows.map((item) => <tr key={item.id}><td><div className="product-item"><span className="product-marker" aria-hidden="true">{item.name.slice(0, 1).toUpperCase()}</span><strong>{item.name}</strong></div></td><td>{item.category}</td><td>{item.stock} {item.unit}</td><td>{Number(item.unitCost) > 0 ? money(item.unitCost) : 'Not set'}</td><td>{inventoryRateName(item.name) || 'Manual'}</td><td><Badge value={inventoryStatus(item)} /></td><td><div className="product-actions"><button className="product-action" type="button" aria-label={`View ${item.name}`} onClick={() => setViewItem(item)}>View</button><button className="product-action" type="button" aria-label={`Edit ${item.name}`} onClick={() => openModal({ kind: 'product', record: item })}>Edit</button><button className="product-action delete" type="button" aria-label={`Delete ${item.name}`} onClick={() => remove(item)}>Delete</button></div></td></tr>)}
        </Table>
      </section>
      {viewItem && <RecordDetailsModal title={viewItem.name} record={viewItem} onClose={() => setViewItem(null)} />}
    </>
  );
}

function Customers({ data, mutate, notify, openModal }) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [viewCustomer, setViewCustomer] = useState(null);
  const [error, setError] = useState('');
  const [busyCustomerId, setBusyCustomerId] = useState('');
  const customersWithOrderCounts = data.customers.map((customer) => ({
    ...customer,
    orders: data.orders.filter((order) => {
      if (order.customerId) return order.customerId === customer.id;
      if (order.customerEmail) return order.customerEmail.toLowerCase() === customer.contact?.toLowerCase();
      return order.customer?.toLowerCase() === customer.name?.toLowerCase();
    }).length,
  }));
  const rows = customersWithOrderCounts.filter((customer) => (!status || customer.status === status) && JSON.stringify(customer).toLowerCase().includes(search.toLowerCase()));

  async function remove(customer) {
    if (!window.confirm(`Delete ${customer.name} and their linked account? Existing orders will remain in order history. This cannot be undone.`)) return;
    setBusyCustomerId(customer.id);
    setError('');
    try {
      await mutate(`/api/customers/${encodeURIComponent(customer.id)}`, { method: 'DELETE' });
      setViewCustomer(null);
      notify('Customer and linked account deleted.');
    } catch (exception) {
      setError(exception.status === 404 && exception.message === 'Endpoint not found.'
        ? 'The customer delete API is unavailable. Restart the backend with npm run server, then retry.'
        : exception.message);
    } finally {
      setBusyCustomerId('');
    }
  }

  return (
    <>
      <ModuleHeader title="Customers" description="Create, edit, or delete customer records and linked accounts." action="Add customer" onAction={() => openModal({ kind: 'customer' })} />
      {error && <p className="login-error" role="alert">{error}</p>}
      <section className="card module-card">
        <SearchToolbar value={search} onChange={setSearch} count={rows.length} label="customers"><select className="filter-select" aria-label="Filter customers" value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All customers</option><option>Active</option><option>Inactive</option></select></SearchToolbar>
        <Table className="customer-table-wrap" headers={['Customer name', 'Contact information', 'Orders', 'Last activity', 'Status', 'Actions']}>
          {rows.map((customer) => {
            return <tr key={customer.id}><td data-label="Customer name"><strong>{customer.name}</strong></td><td data-label="Contact information">{customer.contact}<br /><span>{customer.phone}</span></td><td data-label="Orders">{customer.orders}</td><td data-label="Last activity">{customer.last}</td><td data-label="Status"><Badge value={customer.status} /></td><td data-label="Actions"><div className="product-actions"><button className="product-action" type="button" aria-label={`View ${customer.name}`} onClick={() => setViewCustomer(customer)}>View</button><button className="product-action" type="button" aria-label={`Edit ${customer.name}`} onClick={() => openModal({ kind: 'customer', record: customer })}>Edit</button><button className="product-action delete" type="button" aria-label={`Delete ${customer.name}`} disabled={busyCustomerId === customer.id} onClick={() => remove(customer)}>Delete</button></div></td></tr>;
          })}
        </Table>
      </section>
      {viewCustomer && <RecordDetailsModal title={viewCustomer.name} record={viewCustomer} onClose={() => setViewCustomer(null)} />}
    </>
  );
}

function SalesDashboard({ data }) {
  const [period, setPeriod] = useState('week');
  const [service, setService] = useState('');
  const today = new Date();
  const dateKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  const daysSinceMonday = (today.getDay() + 6) % 7;
  const firstDate = period === 'week'
    ? new Date(today.getFullYear(), today.getMonth(), today.getDate() - daysSinceMonday)
    : period === 'month'
      ? new Date(today.getFullYear(), today.getMonth(), 1)
      : new Date(today.getFullYear(), today.getMonth() - 11, 1);
  const startKey = dateKey(firstDate);
  const endKey = dateKey(today);
  const matchingSales = data.sales.filter((sale) => {
    const saleDate = String(sale.date || '');
    const matchesDate = saleDate >= startKey && saleDate <= endKey;
    const matchesService = !service || String(sale.name || '').toLowerCase().includes(service.toLowerCase());
    return sale.type === 'Sale' && matchesDate && matchesService;
  });
  const sales = matchingSales;
  const rangeLabel = period === 'week' ? 'This week' : period === 'month' ? 'This month' : 'Last 12 months';
  const productTotals = new Map();
  for (const sale of sales) {
    const order = data.orders.find((item) => item.id === sale.order);
    const productId = sale.productId || order?.stockId;
    const product = data.inventory.find((item) => item.id === productId);
    const name = sale.productName || product?.name;
    if (!name) continue;
    const quantity = Number(sale.quantity ?? order?.quantity ?? 1);
    const item = productTotals.get(name) || { name, quantity: 0, revenue: 0 };
    item.quantity += Number.isFinite(quantity) && quantity > 0 ? quantity : 1;
    item.revenue += Number(sale.amount || 0);
    productTotals.set(name, item);
  }
  const topProducts = [...productTotals.values()].sort((first, second) => second.quantity - first.quantity || second.revenue - first.revenue).slice(0, 5);
  const revenue = sales.reduce((sum, sale) => sum + Number(sale.amount || 0), 0);
  const averageSale = sales.length ? revenue / sales.length : 0;
  const bucketCount = period === 'week' ? daysSinceMonday + 1 : period === 'month' ? today.getDate() : 12;
  const buckets = Array.from({ length: bucketCount }, (_, index) => {
    const date = period === 'week'
      ? new Date(firstDate.getFullYear(), firstDate.getMonth(), firstDate.getDate() + index)
      : period === 'month'
        ? new Date(today.getFullYear(), today.getMonth(), index + 1)
        : new Date(firstDate.getFullYear(), firstDate.getMonth() + index, 1);
    const key = dateKey(date);
    const bucketSales = sales.filter((sale) => period === 'year' ? String(sale.date || '').slice(0, 7) === key.slice(0, 7) : sale.date === key);
    return {
      label: period === 'week'
        ? date.toLocaleDateString('en', { weekday: 'short' })
        : period === 'month'
          ? String(date.getDate())
          : date.toLocaleDateString('en', { month: 'short' }),
      revenue: bucketSales.reduce((sum, sale) => sum + Number(sale.amount || 0), 0),
      average: bucketSales.length ? bucketSales.reduce((sum, sale) => sum + Number(sale.amount || 0), 0) / bucketSales.length : 0,
    };
  });
  const maxRevenue = Math.max(...buckets.map((bucket) => bucket.revenue), 1);
  const maxProductQuantity = Math.max(...topProducts.map((product) => product.quantity), 1);
  const points = buckets.map((bucket, index) => {
    const x = buckets.length === 1 ? 500 : 40 + index * 920 / (buckets.length - 1);
    const y = 205 - bucket.revenue / maxRevenue * 165;
    return `${x},${y}`;
  });
  const linePoints = points.join(' ');
  const areaPoints = `40,205 ${linePoints} 960,205`;
  const recentSales = [...matchingSales].sort((first, second) => second.date.localeCompare(first.date)).slice(0, 5);
  return (
    <>
      <ModuleHeader title="Product Sales Dashboard" description="Monitor sales performance and best-selling products." />
      <div className="sales-controls">
        <label><span>Date range</span><select className="filter-select" aria-label="Sales date range" value={period} onChange={(event) => setPeriod(event.target.value)}><option value="week">This week</option><option value="month">This month</option><option value="year">Last 12 months</option></select></label>
        <label><span>Service</span><select className="filter-select" aria-label="Filter by service" value={service} onChange={(event) => setService(event.target.value)}><option value="">All services</option>{data.rates.map((rate) => <option key={rate.name} value={rate.name}>{rate.name}</option>)}</select></label>
      </div>
      <div className="stats">
        {[
          ['Total Revenue', money(revenue), rangeLabel, 'blue'],
          ['Average Sale Value', money(averageSale), `${sales.length} sale transactions`, 'green'],
          ['Sales Transactions', sales.length, 'In selected date range', 'purple'],
        ].map(([label, value, note, color]) => (
          <article className="stat-card" key={label}>
            <div className="stat-head"><span>{label}</span><span className={`stat-icon ${color}`}>●</span></div>
            <div className="stat-number">{value}</div><div className="stat-foot">{note}</div>
          </article>
        ))}
      </div>
      <div className="sales-dashboard-charts">
        <section className="card chart-card sales-line-card">
          <div className="chart-head"><div><h2 className="card-title">Sales over time</h2><div className="chart-total">{money(revenue)}</div><div className="card-sub">Revenue · {rangeLabel.toLowerCase()}</div></div></div>
          <div className="sales-line-wrap">
            <svg className="sales-line-chart" viewBox="0 0 1000 240" preserveAspectRatio="none" role="img" aria-label={`Sales over time for ${rangeLabel.toLowerCase()}`}>
              {[40, 95, 150, 205].map((y) => <line key={y} x1="40" x2="960" y1={y} y2={y} />)}
              <polygon className="sales-area" points={areaPoints} />
              <polyline className="sales-line" points={linePoints} />
            </svg>
          </div>
          <div className="sales-chart-labels" style={{ gridTemplateColumns: `repeat(${buckets.length}, minmax(0, 1fr))` }}>
            {buckets.map((bucket, index) => <span key={`${bucket.label}-${index}`}>{period !== 'month' || index % 4 === 0 || index === buckets.length - 1 ? bucket.label : ''}</span>)}
          </div>
        </section>
        <section className="card chart-card">
          <div className="chart-head"><div><h2 className="card-title">Top-selling products</h2><div className="chart-total">{topProducts[0]?.name || 'No product sales'}</div><div className="card-sub">{topProducts[0] ? `${topProducts[0].quantity.toLocaleString()} units sold · ${rangeLabel.toLowerCase()}` : 'No linked product sales match these filters.'}</div></div></div>
          <div className="sales-average-chart" role="img" aria-label={`Top-selling products by units sold for ${rangeLabel.toLowerCase()}`}>
            {topProducts.map((product) => (
              <div className="sales-average-column" key={product.name} title={`${product.name}: ${product.quantity.toLocaleString()} units sold, ${money(product.revenue)} revenue`}>
                <span className="sales-average-bar" style={{ height: `${Math.max(4, product.quantity / maxProductQuantity * 100)}%` }} />
                <span>{product.name}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
      <Card title="Recent activity" subtitle="Latest transactions in the selected range">
        <div className="activity-list">
          {recentSales.length ? recentSales.map((sale) => (
            <div className="activity-item" key={sale.id}>
              <div className="activity-icon sale">•</div>
              <div className="activity-copy"><strong>{sale.name}</strong><span>{sale.date} · {sale.order || '—'}</span></div>
              <div className="activity-value">{money(sale.amount)}</div>
            </div>
          )) : <p className="empty">No activity for the selected filters.</p>}
        </div>
      </Card>
    </>
  );
}

function Settings({ data, mutate, notify }) {
  const [values, setValues] = useState(() => ({
    businessName: data.settings.businessName,
    owner: data.settings.owner,
    currency: data.settings.currency,
    timezone: data.settings.timezone,
  }));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setValues({
      businessName: data.settings.businessName,
      owner: data.settings.owner,
      currency: data.settings.currency,
      timezone: data.settings.timezone,
    });
  }, [data.settings.businessName, data.settings.owner, data.settings.currency, data.settings.timezone]);

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await mutate('/api/settings', { method: 'PUT', body: JSON.stringify(values) });
      notify('Business profile saved.');
    } catch (exception) {
      setError(exception.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <ModuleHeader title="Settings" description="Update your business profile and workspace details." />
      <div className="stack settings-stack">
        <Card title="Business profile" subtitle="Your shop details shown across PrintFlow">
          <form className="settings-form" onSubmit={save}>
            {error && <p className="login-error" role="alert">{error}</p>}
            <div className="settings-fields">
              <div className="field"><label htmlFor="business-name">Business name</label><input id="business-name" value={values.businessName} maxLength={80} onChange={(event) => setValues((current) => ({ ...current, businessName: event.target.value }))} required /></div>
              <div className="field"><label htmlFor="owner">Owner</label><input id="owner" value={values.owner} maxLength={80} onChange={(event) => setValues((current) => ({ ...current, owner: event.target.value }))} required /></div>
              <div className="field"><label htmlFor="currency">Currency</label><input id="currency" value={values.currency || ''} onChange={(event) => setValues((current) => ({ ...current, currency: event.target.value }))} required /></div>
              <div className="field"><label htmlFor="timezone">Timezone</label><input id="timezone" value={values.timezone || ''} onChange={(event) => setValues((current) => ({ ...current, timezone: event.target.value }))} required /></div>
            </div>
            <p className="settings-note">Currency and timezone apply to the entire workspace.</p>
            <div className="form-actions"><button className="btn primary" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button></div>
          </form>
        </Card>
      </div>
    </>
  );
}

function RecordModal({ kind, record, data, mutate, notify, onClose }) {
  const [error, setError] = useState('');
  const [values, setValues] = useState(() => {
    if (record) return kind === 'order' ? { ...record, paymentMethod: record.paymentMethod || 'Cash' } : { ...record };
    if (kind === 'order') return { customer: '', item: '', due: new Date().toISOString().slice(0, 10), pickupTime: '09:00', amount: '', stockId: data.inventory[0]?.id || '', quantity: '', status: 'Pending', paymentMethod: 'Cash' };
    if (kind === 'product') return { name: '', category: 'Paper', stock: '', capacity: '', unit: 'sheets', unitCost: '' };
    if (kind === 'customer') return { name: '', contact: '', phone: '', orders: 0, status: 'Active' };
    if (kind === 'rates') return { rates: data.rates };
    return {};
  });

  function setField(key, value) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  const productRateName = kind === 'product' ? inventoryRateName(values.name) : '';
  const productRate = productRateName ? data.rates.find((rate) => rate.name === productRateName) : null;

  async function submit(event) {
    event.preventDefault();
    setError('');
    try {
      if (kind === 'rates') {
        await mutate('/api/settings', { method: 'PUT', body: JSON.stringify({ rates: values.rates }) });
        notify('Service rates updated.');
      } else {
        const collection = kind === 'product' ? 'inventory' : kind === 'customer' ? 'customers' : 'orders';
        const path = record ? `/api/${collection}/${encodeURIComponent(record.id)}` : `/api/${collection}`;
        await mutate(path, { method: record ? 'PUT' : 'POST', body: JSON.stringify(values) });
        notify(record ? 'Changes saved.' : 'Record added.');
      }
      onClose();
    } catch (exception) {
      setError(exception.message || 'Could not save this record.');
    }
  }

  const title = record ? `Edit ${kind}` : kind === 'rates' ? 'Edit service rates' : `Add ${kind}`;
  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={submit}>
        {error && <p className="login-error" role="alert">{error}</p>}
        {kind === 'order' && (
          <div className="form-grid">
            <div className="field"><label htmlFor="order-customer">Customer</label><select id="order-customer" value={values.customer} onChange={(event) => setField('customer', event.target.value)} required><option value="">Choose a customer</option>{data.customers.map((customer) => <option value={customer.name} key={customer.id}>{customer.name} — {customer.contact}</option>)}</select></div>
            <div className="field"><label htmlFor="order-item">Print item / service</label><input id="order-item" value={values.item} onChange={(event) => setField('item', event.target.value)} required /></div>
            <div className="field"><label htmlFor="order-due">Due date</label><input id="order-due" type="date" value={values.due} onChange={(event) => setField('due', event.target.value)} required /></div>
            <div className="field"><label htmlFor="order-pickup-time">Pickup time</label><input id="order-pickup-time" type="time" value={values.pickupTime || '09:00'} onChange={(event) => setField('pickupTime', event.target.value)} required /></div>
            <div className="field"><label htmlFor="order-amount">Order total (₱)</label><input id="order-amount" type="number" min="0.01" step="0.01" value={values.amount} onChange={(event) => setField('amount', event.target.value)} required /></div>
            <div className="field"><label htmlFor="order-material">Material to use</label><select id="order-material" value={values.stockId} onChange={(event) => setField('stockId', event.target.value)} required>{data.inventory.map((item) => <option value={item.id} key={item.id}>{item.name} ({item.stock} {item.unit})</option>)}</select></div>
            <div className="field"><label htmlFor="order-quantity">Material quantity</label><input id="order-quantity" type="number" min="0" value={values.quantity} onChange={(event) => setField('quantity', event.target.value)} required /></div>
            <div className="field"><label htmlFor="order-payment">Payment method</label><select id="order-payment" value={values.paymentMethod || 'Cash'} onChange={(event) => setField('paymentMethod', event.target.value)}><option>Cash</option><option>GCash</option></select></div>
            <div className="field"><label htmlFor="order-status">Order status</label><select id="order-status" value={values.status || 'Pending'} onChange={(event) => setField('status', event.target.value)}><option>Pending</option><option>Printing</option><option>Completed</option><option>Cancelled</option></select></div>
            <div className="field"><label htmlFor="order-payment-status">Payment status</label><select id="order-payment-status" value={values.paymentStatus || 'Unpaid'} onChange={(event) => setField('paymentStatus', event.target.value)}><option>Unpaid</option><option>Paid</option></select></div>
          </div>
        )}
        {kind === 'product' && (
          <div className="form-grid">
            <div className="field"><label htmlFor="product-name">Product name</label><input id="product-name" value={values.name} onChange={(event) => setField('name', event.target.value)} required /></div>
            <div className="field"><label htmlFor="product-category">Category</label><input id="product-category" value={values.category} onChange={(event) => setField('category', event.target.value)} required /></div>
            <div className="field"><label htmlFor="product-stock">Available stock</label><input id="product-stock" type="number" min="0" value={values.stock} onChange={(event) => setField('stock', event.target.value)} required /></div>
            <div className="field"><label htmlFor="product-capacity">Stock capacity</label><input id="product-capacity" type="number" min="1" value={values.capacity} onChange={(event) => setField('capacity', event.target.value)} required /></div>
            <div className="field"><label htmlFor="product-unit">Stock unit</label><input id="product-unit" value={values.unit} onChange={(event) => setField('unit', event.target.value)} required /></div>
            <div className="field"><label htmlFor="product-unit-cost">Unit cost per {values.unit || 'unit'} (₱)</label><input id="product-unit-cost" type="number" min="0.01" step="0.01" value={productRate ? Number(productRate.price) : values.unitCost ?? ''} onChange={(event) => setField('unitCost', event.target.value)} readOnly={Boolean(productRate)} required /><span className="current-file">{productRate ? `Uses the ${productRateName} rate from the Pricing Matrix (${money(productRate.price)} per page).` : 'Enter a positive cost per stock unit.'}</span></div>
          </div>
        )}
        {kind === 'customer' && (
          <div className="form-grid">
            <div className="field"><label htmlFor="customer-name">Customer name</label><input id="customer-name" value={values.name} onChange={(event) => setField('name', event.target.value)} required /></div>
            <div className="field"><label htmlFor="customer-email">Email address</label><input id="customer-email" type="email" value={values.contact} onChange={(event) => setField('contact', event.target.value)} required /></div>
            <div className="field"><label htmlFor="customer-phone">Phone number</label><input id="customer-phone" type="tel" value={values.phone} onChange={(event) => setField('phone', event.target.value)} /></div>
            <div className="field"><label htmlFor="customer-status">Customer status</label><select id="customer-status" value={values.status} onChange={(event) => setField('status', event.target.value)}><option>Active</option><option>Inactive</option></select></div>
          </div>
        )}
        {kind === 'rates' && values.rates.map((rate, index) => (
          <div className="field" style={{ margin: '12px 0' }} key={rate.name}><label htmlFor={`rate-${index}`}>{rate.name} price (₱)</label><input id={`rate-${index}`} type="number" min="0" step="0.01" value={rate.price} onChange={(event) => setValues((current) => ({ ...current, rates: current.rates.map((item, itemIndex) => itemIndex === index ? { ...item, price: Number(event.target.value) } : item) }))} required /></div>
        ))}
        <div className="form-actions"><button className="btn" type="button" onClick={onClose}>Cancel</button><button className="btn primary" type="submit">{record ? 'Save changes' : kind === 'rates' ? 'Save rates' : 'Create record'}</button></div>
      </form>
    </Modal>
  );
}

function CustomerPortal({ session, onLogout, onSessionChange, darkMode, onToggleDarkMode }) {
  const [orders, setOrders] = useState([]);
  const [ordersError, setOrdersError] = useState('');
  const [serviceRates, setServiceRates] = useState([]);
  const [serviceRatesError, setServiceRatesError] = useState('');
  const [serviceRatesLoading, setServiceRatesLoading] = useState(true);
  const [selectedRateName, setSelectedRateName] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [requestOpen, setRequestOpen] = useState(false);
  const [receiptOrder, setReceiptOrder] = useState(null);
  const [downloadingReceipt, setDownloadingReceipt] = useState(false);
  const knownCompletedOrders = useRef(null);
  const [notice, setNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [printFile, setPrintFile] = useState(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const defaultPickupDate = new Date();
  defaultPickupDate.setDate(defaultPickupDate.getDate() + 3);
  const [pickupDate, setPickupDate] = useState(`${defaultPickupDate.getFullYear()}-${String(defaultPickupDate.getMonth() + 1).padStart(2, '0')}-${String(defaultPickupDate.getDate()).padStart(2, '0')}`);
  const [pickupTime, setPickupTime] = useState('09:00');
  const selectedRate = serviceRates.find((rate) => rate.name === selectedRateName && Number(rate.price) > 0);
  const quantityValue = Number(quantity);
  const estimatedTotal = selectedRate && Number.isSafeInteger(quantityValue) && quantityValue > 0
    ? Math.round((Number(selectedRate.price) * quantityValue + Number.EPSILON) * 100) / 100
    : 0;

  async function refresh() {
    const customerOrders = await api('/api/customer/orders');
    setOrders(customerOrders);
    setOrdersError('');
    return customerOrders;
  }
  useEffect(() => {
    refresh()
      .then((customerOrders) => {
        knownCompletedOrders.current = new Set(
          customerOrders
            .filter((order) => order.status === 'Completed')
            .map((order) => order.id)
        );
      })
      .catch((error) => setOrdersError(error.message));
    api('/api/customer/rates')
      .then((rates) => {
        setServiceRates(rates);
        setSelectedRateName(rates.find((rate) => Number(rate.price) > 0)?.name || '');
      })
      .catch((error) => setServiceRatesError(error.message))
      .finally(() => setServiceRatesLoading(false));
  }, []);

  async function submitRequest(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSubmitting(true);
    try {
      const result = await api('/api/customer/requests', { method: 'POST', body: form });
      setRequestOpen(false);
      setNotice(`Print request created. Estimated total: ${money(result.order.amount)}.`);
      await refresh().catch((error) => setOrdersError(error.message));
    } catch (error) {
      setNotice(error.message);
    } finally {
      setSubmitting(false);
    }
  }

  function updateSession(account) {
    onSessionChange(account);
    refresh().catch((error) => setOrdersError(error.message));
  }

  async function downloadReceipt(order) {
    setDownloadingReceipt(true);
    try {
      const response = await fetch(`/api/customer/orders/${encodeURIComponent(order.id)}/receipt`, {
        credentials: 'same-origin',
        headers: { 'X-PrintFlow-Portal': 'customer' },
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.error || 'Could not download the receipt.');
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `PrintFlow-${order.id}-Receipt.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setNotice(`Receipt downloaded for ${order.id}.`);
    } catch (error) {
      setNotice(error.message);
    } finally {
      setDownloadingReceipt(false);
    }
  }

  useEffect(() => {
    if (!knownCompletedOrders.current) return;
    for (const order of orders) {
      if (order.status !== 'Completed' || Number(order.amount) <= 0) continue;
      if (knownCompletedOrders.current.has(order.id)) continue;
      knownCompletedOrders.current.add(order.id);
      downloadReceipt(order);
    }
  }, [orders]);

  function printReceipt() {
    window.setTimeout(() => window.print(), 50);
  }

  return (
    <main className="customer-page">
      <header className="customer-topbar">
        <Logo customer />
        <div className="customer-header-actions">
          <ThemeToggle darkMode={darkMode} onToggle={onToggleDarkMode} />
          <AccountMenu session={session} onEditProfile={() => setProfileOpen(true)} onSecurity={() => setProfileOpen(true)} onLogout={onLogout} />
        </div>
      </header>
      <div className="customer-content">
        <div className="customer-welcome"><div><span className="eyebrow">CUSTOMER PORTAL</span><h1>Welcome to Eprintshop NU!</h1><p>Welcome back, {session.name.split(' ')[0]}. Track your orders and view your print history.</p></div><button className="btn primary" type="button" onClick={() => { setNotice(''); setPrintFile(null); setQuantity(1); setRequestOpen(true); }}>＋ New print request</button></div>
        {notice && !requestOpen && <p className="request-notice" role="status">{notice}</p>}
        <section className="customer-summary"><article className="stat-card"><div className="stat-head">Active orders</div><div className="stat-number">{orders.filter((order) => order.status !== 'Completed').length}</div><div className="stat-foot">Currently in production</div></article><article className="stat-card"><div className="stat-head">Completed orders</div><div className="stat-number">{orders.filter((order) => order.status === 'Completed').length}</div><div className="stat-foot">Orders fulfilled</div></article><article className="stat-card"><div className="stat-head">Account status</div><div className="stat-number customer-status">{session.active ? 'Active' : 'Inactive'}</div><div className="stat-foot">Customer account</div></article></section>
        <section className="card customer-orders"><div className="card-head"><div><h2 className="card-title">Order history</h2><div className="card-sub">Your recent print jobs and pickup schedule</div></div><span className="customer-order-count">{orders.length} recent orders</span></div>{ordersError && <p className="request-notice" role="alert">{ordersError} <button className="text-link" type="button" onClick={() => refresh().catch((error) => setOrdersError(error.message))}>Retry</button></p>}<Table headers={['Order number', 'Print item', 'Uploaded file', 'Payment', 'Pickup', 'Status', 'Total', 'Receipt']}>{orders.map((order) => <tr key={order.id}><td className="order-id">{order.id}</td><td><strong>{order.item}</strong></td><td>{order.fileName || '—'}</td><td>{order.paymentMethod || 'Cash'} · {order.paymentStatus || 'Unpaid'}</td><td>{pickupLabel(order)}</td><td><Badge value={order.status} /></td><td><strong>{money(order.amount)}</strong></td><td>{order.status === 'Completed' && Number(order.amount) > 0 ? <button className="text-link" type="button" onClick={() => setReceiptOrder(order)}>Print receipt</button> : order.status === 'Completed' ? 'Final total pending' : '—'}</td></tr>)}</Table></section>
        <p className="portal-note">Orders are persisted in the PrintFlow server and belong to this demo session.</p>
      </div>
      {profileOpen && <Modal title="Profile & security" onClose={() => setProfileOpen(false)}><ProfileSettings session={session} onSessionChange={updateSession} notify={setNotice} /></Modal>}
      {receiptOrder && (
        <Modal title="Official receipt" subtitle={`Receipt for ${receiptOrder.id}`} onClose={() => setReceiptOrder(null)}>
          <article className="receipt-document">
            <header className="receipt-document-head">
              <div className="receipt-business-mark">PF</div>
              <div><h2>{session.name ? 'PrintFlow' : 'PrintFlow'}</h2><p>PRINT &amp; SERVICES</p></div>
              <span>OFFICIAL RECEIPT</span>
            </header>
            <div className="receipt-meta">
              <div><span>Receipt No.</span><strong>{receiptOrder.id}</strong></div>
              <div><span>Date</span><strong>{receiptOrder.completedAt || receiptOrder.due}</strong></div>
              <div><span>Customer</span><strong>{session.name}</strong></div>
              <div><span>Pickup</span><strong>{pickupLabel(receiptOrder)}</strong></div>
            </div>
            <div className="receipt-summary">
              <div className="receipt-summary-head"><span>ORDER SUMMARY</span></div>
              <div className="receipt-item"><div><strong>{receiptOrder.item}</strong><span>Quantity: {receiptOrder.quantity || 1}{receiptOrder.paper ? ` · Paper: ${receiptOrder.paper}` : ''}</span></div><strong>{money(receiptOrder.amount)}</strong></div>
              <dl>
                <div><dt>Payment method</dt><dd>{receiptOrder.paymentMethod || 'Cash'}</dd></div>
                <div><dt>Payment status</dt><dd className="receipt-paid">{receiptOrder.paymentStatus || 'Unpaid'}</dd></div>
                {receiptOrder.paidAt && <div><dt>Paid on</dt><dd>{receiptOrder.paidAt}</dd></div>}
              </dl>
              <div className="receipt-total"><span>Total paid</span><strong>{money(receiptOrder.amount)}</strong></div>
            </div>
            <p className="receipt-thanks">Thank you for your business!</p>
          </article>
          <div className="form-actions receipt-actions">
            <button className="btn" type="button" onClick={() => setReceiptOrder(null)}>Close</button>
            <button className="btn" type="button" onClick={printReceipt}>Print receipt</button>
            <button className="btn primary" type="button" disabled={downloadingReceipt} onClick={() => downloadReceipt(receiptOrder)}>{downloadingReceipt ? 'Downloading…' : 'Download PDF'}</button>
          </div>
        </Modal>
      )}
      {requestOpen && (
        <Modal title="New print request" subtitle="Add your print details and select a document." onClose={() => setRequestOpen(false)}>
          <form onSubmit={submitRequest}>
            <div className="form-grid">
              <div className="field full"><label htmlFor="request-service">Print service</label><select id="request-service" name="rateName" value={selectedRate?.name || ''} onChange={(event) => setSelectedRateName(event.target.value)} required disabled={serviceRatesLoading || serviceRates.length === 0}><option value="">{serviceRatesLoading ? 'Loading rates…' : 'Choose a service'}</option>{serviceRates.map((rate) => <option value={rate.name} key={rate.name} disabled={Number(rate.price) <= 0}>{rate.name} — {money(rate.price)} per page</option>)}</select></div>
              <div className="field"><label htmlFor="request-quantity">Quantity (pages)</label><input id="request-quantity" name="quantity" type="number" min="1" step="1" value={quantity} onChange={(event) => setQuantity(event.target.value)} required /></div>
              <div className="field"><label htmlFor="request-paper">Paper type</label><select id="request-paper" name="paper" defaultValue="A4"><option>A4</option><option>A3</option><option>Photo paper</option><option>Other</option></select></div>
              <div className="field"><label htmlFor="request-pickup-date">Pickup date</label><input id="request-pickup-date" name="pickupDate" type="date" value={pickupDate} min={new Date().toISOString().slice(0, 10)} onChange={(event) => setPickupDate(event.target.value)} required /></div>
              <div className="field"><label htmlFor="request-pickup-time">Pickup time</label><input id="request-pickup-time" name="pickupTime" type="time" value={pickupTime} onChange={(event) => setPickupTime(event.target.value)} required /></div>
              <div className="field"><label htmlFor="request-payment">Payment method</label><select id="request-payment" name="paymentMethod" defaultValue="Cash"><option>Cash</option><option>GCash</option></select></div>
              <div className="field full"><label htmlFor="request-description">Print instructions (optional)</label><input id="request-description" name="item" type="text" maxLength="200" placeholder="e.g. Double-sided, color copies" /></div>
              <div className="field full"><label htmlFor="customer-print-file">File to print</label><input id="customer-print-file" name="file" className="file-input" type="file" accept=".pdf,.jpg,.jpeg,.png,.gif,.webp,.tif,.tiff,.doc,.docx,.ppt,.pptx,.xls,.xlsx" required onChange={(event) => { setPrintFile(event.target.files?.[0] || null); setNotice(''); }} /><span className="current-file">{printFile ? `Selected: ${printFile.name} (${(printFile.size / (1024 * 1024)).toFixed(1)} MB)` : 'PDF, common image, and Office files; maximum 25 MB.'}</span></div>
            </div>
            {notice && <p className="request-notice" role="status">{notice}</p>}
            <div className="order-estimate" aria-live="polite">
              <span>{selectedRate ? `${money(selectedRate.price)} per page × ${Number.isSafeInteger(quantityValue) && quantityValue > 0 ? quantityValue : 0} pages` : 'Select a service and quantity'}</span>
              <strong>{money(estimatedTotal)}</strong>
            </div>
            {serviceRatesError && <p className="request-notice" role="alert">{serviceRatesError}</p>}
            {!serviceRatesLoading && !serviceRatesError && !selectedRate && <p className="request-notice" role="alert">No services with a valid price are available. Please contact the shop.</p>}
            <p className="request-disclaimer">Estimated total uses the selected service rate multiplied by page quantity. The shop confirms the final order total.</p>
            <p className="request-disclaimer">GCash or Cash is recorded as your preferred method; the shop confirms payment manually.</p>
            <p className="request-disclaimer">Your file is stored privately and is only available to the print shop.</p>
            <div className="form-actions"><button className="btn" type="button" onClick={() => setRequestOpen(false)} disabled={submitting}>Cancel</button><button className="btn primary" type="submit" disabled={submitting || serviceRatesLoading || !selectedRate || estimatedTotal <= 0}>{submitting ? 'Uploading…' : 'Submit request'}</button></div>
          </form>
        </Modal>
      )}
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App />);
