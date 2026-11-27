import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import printFlowLogo from './assets/printflow-logo.png';
import '../styles.css';

const NAV = [
  ['dashboard', 'Dashboard'],
  ['orders', 'Orders'],
  ['inventory', 'Products'],
  ['customers', 'Customers'],
  ['sales', 'Sales & Reports'],
  ['team', 'People & access'],
  ['activity', 'Activity log'],
  ['profile', 'Profile & security'],
  ['settings', 'Settings'],
];
const NAV_ICONS = { dashboard: '▦', orders: '≡', inventory: '▤', customers: '♙', sales: '↗', team: '♧', activity: '◷', profile: '⚿', settings: '⚙' };

async function api(path, options = {}) {
  const headers = { ...options.headers };
  if (options.body instanceof FormData) {
    delete headers['Content-Type'];
  } else if (!headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  const response = await fetch(path, {
    ...options,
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
  if (!session) return <Login onLogin={setSession} />;
  const themeToggle = () => setDarkMode((current) => !current);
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

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const endpoint = registering ? '/api/auth/register' : '/api/auth/login';
      const body = registering ? { name, username: username || undefined, phone, email, password } : { email, password };
      onLogin(await api(endpoint, { method: 'POST', body: JSON.stringify(body) }));
    } catch (exception) {
      setError(exception.message);
    } finally {
      setBusy(false);
    }
  }

  function fillDemo(demoEmail, demoPassword) {
    setEmail(demoEmail);
    setPassword(demoPassword);
  }

  return (
    <main className="login-page">
      <section className="login-card" aria-labelledby="login-title">
        <Logo />
        <div className="login-heading">
          <span className="eyebrow">WELCOME BACK</span>
          <h1 id="login-title">Sign in to PrintFlow</h1>
          <p>Manage print jobs or check your order progress.</p>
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
        <p className="login-footnote">{registering ? 'Already have an account?' : 'New customer?'} <button className="text-link" type="button" onClick={() => { setError(''); setRegistering(!registering); }}>{registering ? 'Sign in' : 'Create an account'}</button></p>
        {!registering && <div className="demo-accounts">
          <strong>Demo accounts</strong>
          <button type="button" onClick={() => fillDemo('admin@printflow.demo', 'admin123')}><span>Administrator</span><code>admin@printflow.demo</code></button>
          <button type="button" onClick={() => fillDemo('mia.santos@email.com', 'print123')}><span>Customer</span><code>mia.santos@email.com</code></button>
        </div>}
        <p className="login-footnote">Demo authentication is session-based and not intended for production use.</p>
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

function VerifiedBadge() {
  return <span className="verified-badge" title="Verified by an administrator" aria-label="Verified">✓ Verified</span>;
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
        <span className="account-summary-copy"><strong>{session.name}</strong><small>{role}{session.verified && <> · <span className="verified-inline">✓ Verified</span></>}</small></span>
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
            <div className="field"><label>Account status</label><div className="profile-status">{session.verified ? <VerifiedBadge /> : <Badge value="Not verified" />}</div></div>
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
            <button className="icon-button" type="button" title="Search" aria-label="Search" onClick={() => notify('Use the search field in a workspace page.')}>⌕</button>
            <button className="icon-button" type="button" title="Notifications" aria-label="Notifications" onClick={() => notify('You’re all caught up!')}>♢</button>
            <ThemeToggle darkMode={darkMode} onToggle={onToggleDarkMode} />
            <AccountMenu session={session} onEditProfile={() => setPage('profile')} onSecurity={() => setPage('profile')} onLogout={onLogout} />
          </div>
        </header>
        <div className="content">
          {page === 'dashboard' && <Dashboard data={data} setPage={setPage} openModal={setModal} session={session} />}
          {page === 'orders' && <Orders data={data} mutate={mutate} notify={notify} openModal={setModal} />}
          {page === 'inventory' && <Inventory data={data} mutate={mutate} openModal={setModal} notify={notify} />}
          {page === 'customers' && <Customers data={data} mutate={mutate} openModal={setModal} />}
          {page === 'sales' && <Sales data={data} openModal={setModal} />}
          {page === 'team' && <People notify={notify} />}
          {page === 'activity' && <ActivityLog />}
          {page === 'profile' && <ProfileSettings session={session} onSessionChange={onSessionChange} notify={notify} />}
          {page === 'settings' && <Settings data={data} mutate={mutate} openModal={setModal} notify={notify} />}
        </div>
      </main>
      {modal && <RecordModal kind={modal.kind} record={modal.record} data={data} mutate={mutate} notify={notify} onClose={() => setModal(null)} />}
      <Toast message={message} />
    </div>
  );
}

function People({ notify }) {
  const [accounts, setAccounts] = useState([]);
  const [error, setError] = useState('');
  const [modal, setModal] = useState(null);

  async function refresh() {
    try {
      setAccounts(await api('/api/users'));
      setError('');
    } catch (exception) {
      setError(exception.message);
    }
  }
  useEffect(() => { refresh(); }, []);

  async function updateAccount(account, changes, action) {
    if (!window.confirm(action)) return;
    try {
      await api(`/api/users/${encodeURIComponent(account.id)}`, { method: 'PUT', body: JSON.stringify({ ...account, ...changes }) });
      notify('Account updated.');
      await refresh();
    } catch (exception) {
      notify(exception.message);
    }
  }

  return (
    <>
      <ModuleHeader title="People & access" description="Manage customer and employee accounts, status, and administrator verification." action="Add account" onAction={() => setModal({ mode: 'create' })} />
      {error && <p className="login-error" role="alert">{error}</p>}
      <section className="card module-card">
        <Table headers={['Name', 'Email / username', 'Contact', 'Role', 'Verification', 'Status', 'Actions']}>
          {accounts.map((account) => (
            <tr key={account.id}>
              <td><strong>{account.name}</strong></td>
              <td>{account.email}<br /><span>@{account.username}</span></td>
              <td>{account.phone || '—'}</td>
              <td><Badge value={account.role} /></td>
              <td>{account.verified ? <VerifiedBadge /> : 'Not verified'}</td>
              <td><Badge value={account.active ? 'Active' : 'Inactive'} /></td>
              <td><div className="row-action">
                <button className="mini-btn" type="button" title="View account" aria-label={`View ${account.name}`} onClick={() => setModal({ mode: 'view', account })}>◉</button>
                <button className="mini-btn" type="button" title="Edit account" aria-label={`Edit ${account.name}`} onClick={() => setModal({ mode: 'edit', account })}>✎</button>
                <button className="mini-btn" type="button" title={account.verified ? 'Remove verification' : 'Verify account'} aria-label={`${account.verified ? 'Remove verification for' : 'Verify'} ${account.name}`} onClick={() => updateAccount(account, { verified: !account.verified }, `Confirm ${account.verified ? 'removing verification from' : 'verifying'} ${account.name}?`)}>✓</button>
                <button className="mini-btn" type="button" title={account.active ? 'Deactivate account' : 'Reactivate account'} aria-label={`${account.active ? 'Deactivate' : 'Reactivate'} ${account.name}`} onClick={() => updateAccount(account, { active: !account.active }, `Confirm ${account.active ? 'deactivating' : 'reactivating'} ${account.name}?`)}>{account.active ? '⊘' : '↻'}</button>
              </div></td>
            </tr>
          ))}
        </Table>
        {!accounts.length && !error && <p className="empty">Loading accounts…</p>}
      </section>
      {modal && <PeopleModal mode={modal.mode} account={modal.account} onClose={() => setModal(null)} onSaved={refresh} notify={notify} />}
    </>
  );
}

function PeopleModal({ mode, account, onClose, onSaved, notify }) {
  const [values, setValues] = useState(() => account
    ? { ...account, password: '' }
    : { name: '', email: '', username: '', phone: '', role: 'staff', password: '', verified: false, active: true });
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    if (!window.confirm(mode === 'create' ? 'Create this account?' : 'Save these account changes?')) return;
    setError('');
    try {
      const path = mode === 'create' ? '/api/users' : `/api/users/${encodeURIComponent(account.id)}`;
      const body = { ...values };
      if (mode === 'edit') delete body.password;
      await api(path, { method: mode === 'create' ? 'POST' : 'PUT', body: JSON.stringify(body) });
      notify(mode === 'create' ? 'Account created.' : 'Account updated.');
      await onSaved();
      onClose();
    } catch (exception) {
      setError(exception.message);
    }
  }

  const title = mode === 'view' ? 'Account details' : mode === 'create' ? 'Add customer or employee' : 'Edit account';
  return (
    <Modal title={title} onClose={onClose}>
      {mode === 'view' ? (
        <div className="account-details">
          <p><strong>Name</strong><span>{account.name}</span></p>
          <p><strong>Email</strong><span>{account.email}</span></p>
          <p><strong>Username</strong><span>@{account.username}</span></p>
          <p><strong>Contact</strong><span>{account.phone || 'Not provided'}</span></p>
          <p><strong>Role</strong><span>{account.role}</span></p>
          <p><strong>Status</strong><span>{account.active ? 'Active' : 'Inactive'}</span></p>
          <p><strong>Verified</strong><span>{account.verified ? 'Verified by administrator' : 'Not verified'}</span></p>
          <p><strong>Joined</strong><span>{account.createdAt ? new Date(account.createdAt).toLocaleDateString() : '—'}</span></p>
          <div className="form-actions"><button className="btn" type="button" onClick={onClose}>Close</button></div>
        </div>
      ) : (
        <form onSubmit={submit}>
          <div className="form-grid">
            <div className="field"><label htmlFor="person-name">Full name</label><input id="person-name" value={values.name} maxLength="80" onChange={(event) => setValues({ ...values, name: event.target.value })} required /></div>
            <div className="field"><label htmlFor="person-username">Username</label><input id="person-username" value={values.username} minLength="3" maxLength="30" pattern="[A-Za-z0-9._-]{3,30}" onChange={(event) => setValues({ ...values, username: event.target.value })} required /></div>
            <div className="field"><label htmlFor="person-email">Email address</label><input id="person-email" type="email" value={values.email} onChange={(event) => setValues({ ...values, email: event.target.value })} required /></div>
            <div className="field"><label htmlFor="person-phone">Contact number</label><input id="person-phone" type="tel" value={values.phone || ''} pattern="[+0-9 ()().-]{7,20}" onChange={(event) => setValues({ ...values, phone: event.target.value })} /></div>
            <div className="field"><label htmlFor="person-role">Role</label><select id="person-role" value={values.role} onChange={(event) => setValues({ ...values, role: event.target.value })}><option value="customer">Customer</option><option value="staff">Employee</option>{mode === 'edit' && <option value="admin">Administrator</option>}</select></div>
            {mode === 'create' && <div className="field"><label htmlFor="person-password">Temporary password</label><input id="person-password" type="password" minLength="8" value={values.password} onChange={(event) => setValues({ ...values, password: event.target.value })} required /></div>}
            {mode === 'edit' && <><div className="field"><label htmlFor="person-active">Account status</label><select id="person-active" value={String(values.active)} onChange={(event) => setValues({ ...values, active: event.target.value === 'true' })}><option value="true">Active</option><option value="false">Inactive</option></select></div><div className="field"><label htmlFor="person-verified">Verification</label><select id="person-verified" value={String(values.verified)} onChange={(event) => setValues({ ...values, verified: event.target.value === 'true' })}><option value="false">Not verified</option><option value="true">Verified by admin</option></select></div></>}
          </div>
          {mode === 'create' && <p className="request-disclaimer">Customers and employees sign in with their email or username and this temporary password.</p>}
          {error && <p className="login-error" role="alert">{error}</p>}
          <div className="form-actions"><button className="btn" type="button" onClick={onClose}>Cancel</button><button className="btn primary" type="submit">{mode === 'create' ? 'Create account' : 'Save changes'}</button></div>
        </form>
      )}
    </Modal>
  );
}

function ActivityLog() {
  const [entries, setEntries] = useState([]);
  const [error, setError] = useState('');
  useEffect(() => {
    api('/api/audit').then(setEntries).catch((exception) => setError(exception.message));
  }, []);
  return (
    <>
      <ModuleHeader title="Activity log" description="Recent profile, account, and payment changes." />
      {error && <p className="login-error" role="alert">{error}</p>}
      <section className="card module-card">
        <Table headers={['Time', 'Changed by', 'Target account', 'Action', 'Fields']}>
          {entries.map((entry, index) => <tr key={`${entry.at}-${index}`}><td>{new Date(entry.at).toLocaleString()}</td><td>{entry.actor.email} <Badge value={entry.actor.role} /></td><td>{entry.target.email}</td><td>{entry.action}</td><td>{entry.changes.join(', ')}</td></tr>)}
        </Table>
        {!entries.length && !error && <p className="empty">No account changes recorded yet.</p>}
      </section>
    </>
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
              {workspace.orders.map((order) => <tr key={order.id}><td className="order-id">{order.id}</td><td>{order.customer}</td><td>{order.item}</td><td>{order.fileName ? <a className="text-link" href={`/api/orders/${encodeURIComponent(order.id)}/file`}>{order.fileName}</a> : '—'}</td><td>{order.due}</td><td><Badge value={order.status} /></td><td><button className="mini-btn" type="button" aria-label={`Advance ${order.id}`} disabled={order.status === 'Completed'} onClick={() => advance(order)}>✓</button></td></tr>)}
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
  const today = new Date().toISOString().slice(0, 10);
  const salesToday = data.sales.filter((sale) => sale.type === 'Sale' && sale.date === today).reduce((sum, sale) => sum + Number(sale.amount), 0);
  return (
    <>
      <div className="welcome">
        <div><h1>Good morning, {session.name.split(' ')[0]} <span style={{ fontSize: '1.25rem' }}>☀️</span></h1><p>Here’s what’s happening with your print shop today.</p></div>
        <div className="actions">
          <button className="btn" type="button" onClick={() => setPage('customers')}>♙ Customers</button>
          <button className="btn primary" type="button" onClick={() => openModal({ kind: 'order' })}>＋ Add New Order</button>
          <button className="btn" type="button" onClick={() => openModal({ kind: 'product' })}>＋ Add Product</button>
        </div>
      </div>
      {low.length > 0 && <div className="notice">⚠ {low.length} inventory item{low.length === 1 ? ' needs' : 's need'} attention: {low.map((item) => item.name).join(', ')}</div>}
      <div className="stats">
        {[
          ['Total Orders', data.orders.length, 'All recorded orders', 'blue'],
          ['In Progress', data.orders.filter((order) => order.status !== 'Completed').length, 'Orders awaiting completion', 'yellow'],
          ['Completed', data.orders.filter((order) => order.status === 'Completed').length, 'Successfully fulfilled', 'green'],
          ['Sales Today', money(salesToday), 'Today’s recorded sales', 'purple'],
        ].map(([label, value, note, color]) => (
          <article className="stat-card" key={label}>
            <div className="stat-head"><span>{label}</span><span className={`stat-icon ${color}`}>●</span></div>
            <div className="stat-number">{value}</div><div className="stat-foot">{note}</div>
          </article>
        ))}
      </div>
      <div className="grid-main">
        <div className="stack">
          <Card title="Active Print Queue" subtitle="Keep track of orders on the production floor" link="View all orders" onLink={() => setPage('orders')}>
            <Table headers={['Order number', 'Customer', 'Item', 'Due date', 'Status']}>
              {data.orders.slice(0, 5).map((order) => <tr key={order.id}><td className="order-id">{order.id}</td><td><strong>{order.customer}</strong></td><td>{order.item}</td><td>{order.due}</td><td><Badge value={order.status} /></td></tr>)}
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
          <Card title="Recent Sales & Waste" subtitle="Latest transactions">
            <div className="activity-list">{data.sales.slice(0, 5).map((sale) => <div className="activity-item" key={sale.id}><div className={`activity-icon ${sale.type === 'Sale' ? 'sale' : 'waste'}`}>●</div><div className="activity-copy"><strong>{sale.name}</strong><span>{sale.date} · {sale.order}</span></div><div className={`activity-value ${sale.type === 'Waste' ? 'negative' : ''}`}>{sale.type === 'Waste' ? `− ${sale.amount} units` : money(sale.amount)}</div></div>)}</div>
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

function Table({ headers, children }) {
  return <div className="table-wrap"><table><thead><tr>{headers.map((header) => <th key={header}>{header}</th>)}</tr></thead><tbody>{children}</tbody></table></div>;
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
        <Table headers={['Order number', 'Customer', 'Item', 'Print file', 'Payment', 'Due date', 'Status', 'Actions']}>
          {rows.map((order) => <tr key={order.id}><td className="order-id">{order.id}</td><td><strong>{order.customer}</strong></td><td>{order.item}</td><td>{order.fileName && order.fileId ? <a className="text-link" href={`/api/orders/${encodeURIComponent(order.id)}/file`}>{order.fileName}</a> : order.fileName || '—'}</td><td>{order.paymentMethod || 'Cash'}<br /><Badge value={order.paymentStatus || 'Unpaid'} /></td><td>{order.due}</td><td><Badge value={order.status} /></td><td><div className="row-action"><button className="mini-btn" type="button" title="View order" aria-label={`View ${order.id}`} onClick={() => setViewOrder(order)}>◉</button><button className="mini-btn" type="button" title="Advance order" aria-label={`Advance ${order.id}`} disabled={order.status === 'Completed'} onClick={() => advance(order)}>✓</button><button className="mini-btn" type="button" title="Record payment" aria-label={`Record payment for ${order.id}`} disabled={order.paymentStatus === 'Paid'} onClick={() => markPaid(order)}>₱</button><button className="mini-btn" type="button" title="Edit order" aria-label={`Edit ${order.id}`} onClick={() => openModal({ kind: 'order', record: order })}>✎</button><button className="mini-btn" type="button" title="Delete order" aria-label={`Delete ${order.id}`} onClick={() => remove(order)}>⌫</button></div></td></tr>)}
        </Table>
      </section>
      {viewOrder && <RecordDetailsModal title={`Order ${viewOrder.id}`} record={viewOrder} onClose={() => setViewOrder(null)} />}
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
      <ModuleHeader title="Products" description="Manage product details, stock levels, and purchase cost per unit." action="Add product" onAction={() => openModal({ kind: 'product' })} />
      {rows.some((item) => inventoryStatus(item) !== 'In Stock') && <div className="notice">⚠ Low stock: {rows.filter((item) => inventoryStatus(item) !== 'In Stock').map((item) => `${item.name} (${inventoryStatus(item)})`).join(' · ')}</div>}
      <section className="card module-card">
        <div className="card-head"><div><h2 className="card-title">Inventory overview</h2><div className="card-sub">Catalog, quantity, and per-unit purchase cost</div></div></div>
        <SearchToolbar value={search} onChange={setSearch} count={rows.length} label="products" />
        <Table headers={['Item', 'Category', 'Stock', 'Unit cost', 'Status', 'Actions']}>
          {rows.map((item) => <tr key={item.id}><td><div className="product-item"><span className="product-marker" aria-hidden="true">{item.name.slice(0, 1).toUpperCase()}</span><strong>{item.name}</strong></div></td><td>{item.category}</td><td>{item.stock} {item.unit}</td><td>{Number(item.unitCost) > 0 ? money(item.unitCost) : 'Not set'}</td><td><Badge value={inventoryStatus(item)} /></td><td><div className="product-actions"><button className="product-action" type="button" aria-label={`View ${item.name}`} onClick={() => setViewItem(item)}>View</button><button className="product-action" type="button" aria-label={`Edit ${item.name}`} onClick={() => openModal({ kind: 'product', record: item })}>Edit</button><button className="product-action delete" type="button" aria-label={`Delete ${item.name}`} onClick={() => remove(item)}>Delete</button></div></td></tr>)}
        </Table>
      </section>
      {viewItem && <RecordDetailsModal title={viewItem.name} record={viewItem} onClose={() => setViewItem(null)} />}
    </>
  );
}

function Customers({ data, mutate, openModal }) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [viewCustomer, setViewCustomer] = useState(null);
  const rows = data.customers.filter((customer) => (!status || customer.status === status) && JSON.stringify(customer).toLowerCase().includes(search.toLowerCase()));
  async function remove(customer) {
    if (!window.confirm('Delete this customer? This cannot be undone.')) return;
    await mutate(`/api/customers/${encodeURIComponent(customer.id)}`, { method: 'DELETE' });
  }
  return (
    <>
      <ModuleHeader title="Customers" description="Build relationships and keep customer details up to date." action="Add customer" onAction={() => openModal({ kind: 'customer' })} />
      <section className="card module-card">
        <SearchToolbar value={search} onChange={setSearch} count={rows.length} label="customers"><select className="filter-select" aria-label="Filter customers" value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All customers</option><option>Active</option><option>Inactive</option></select></SearchToolbar>
        <Table headers={['Customer name', 'Contact information', 'Orders', 'Last activity', 'Status', 'Actions']}>
          {rows.map((customer) => <tr key={customer.id}><td><strong>{customer.name}</strong></td><td>{customer.contact}<br /><span>{customer.phone}</span></td><td>{customer.orders}</td><td>{customer.last}</td><td><Badge value={customer.status} /></td><td><div className="row-action"><button className="mini-btn" type="button" title="View customer" aria-label={`View ${customer.name}`} onClick={() => setViewCustomer(customer)}>◉</button><button className="mini-btn" type="button" title="Edit customer" aria-label={`Edit ${customer.name}`} onClick={() => openModal({ kind: 'customer', record: customer })}>✎</button><button className="mini-btn" type="button" title="Delete customer" aria-label={`Delete ${customer.name}`} onClick={() => remove(customer)}>⌫</button></div></td></tr>)}
        </Table>
      </section>
      {viewCustomer && <RecordDetailsModal title={viewCustomer.name} record={viewCustomer} onClose={() => setViewCustomer(null)} />}
    </>
  );
}

function Sales({ data, openModal }) {
  const [search, setSearch] = useState('');
  const [type, setType] = useState('');
  const rows = data.sales.filter((sale) => (!type || sale.type === type) && JSON.stringify(sale).toLowerCase().includes(search.toLowerCase()));
  return (
    <>
      <ModuleHeader title="Sales & Reports" description="A clear picture of sales and materials used." action="Log waste" onAction={() => openModal({ kind: 'waste' })} />
      <section className="card module-card">
        <SearchToolbar value={search} onChange={setSearch} count={rows.length} label="transactions"><select className="filter-select" aria-label="Filter transactions" value={type} onChange={(event) => setType(event.target.value)}><option value="">All types</option><option>Sale</option><option>Waste</option></select></SearchToolbar>
        <Table headers={['Type', 'Description', 'Related order', 'Date', 'Amount / quantity']}>
          {rows.map((sale) => <tr key={sale.id}><td><Badge value={sale.type} /></td><td><strong>{sale.name}</strong></td><td>{sale.order || '—'}</td><td>{sale.date}</td><td>{sale.type === 'Waste' ? `− ${sale.amount} units` : `+ ${money(sale.amount)}`}</td></tr>)}
        </Table>
      </section>
    </>
  );
}

function Settings({ data, mutate, openModal, notify }) {
  async function downloadBackup() {
    const response = await fetch('/api/backup');
    if (!response.ok) throw new Error('Could not download backup.');
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'printflow-backup.json';
    anchor.click();
    URL.revokeObjectURL(url);
    notify('Your backup has been downloaded.');
  }

  async function importBackup(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const backup = JSON.parse(await file.text());
      await mutate('/api/backup/import', { method: 'POST', body: JSON.stringify(backup) });
      notify('Backup imported successfully.');
    } catch (error) {
      notify(error instanceof SyntaxError ? 'This backup file is not valid JSON.' : error.message);
    }
  }

  return (
    <>
      <ModuleHeader title="Settings" description="Manage your store preferences and pricing." />
      <div className="stack" style={{ maxWidth: 750 }}>
        <Card title="Business profile" subtitle="Your shop details shown across PrintFlow">
          <div className="form-grid">
            <div className="field"><label htmlFor="business-name">Business name</label><input id="business-name" value={data.settings.businessName} readOnly /></div>
            <div className="field"><label htmlFor="currency">Currency</label><select id="currency" value={data.settings.currency} disabled><option>{data.settings.currency}</option></select></div>
            <div className="field"><label htmlFor="owner">Owner</label><input id="owner" value={data.settings.owner} readOnly /></div>
            <div className="field"><label htmlFor="timezone">Timezone</label><select id="timezone" value={data.settings.timezone} disabled><option>{data.settings.timezone}</option></select></div>
          </div>
        </Card>
        <Card title="Pricing matrix" subtitle="Set your standard rates per page or service" link="Edit rates" onLink={() => openModal({ kind: 'rates' })}>
          <div className="pricing-list">{data.rates.map((rate) => <div className="price-row" key={rate.name}><span>{rate.name}</span><strong>{money(rate.price)} / page</strong></div>)}</div>
        </Card>
        <Card title="Data & privacy" subtitle="Your PrintFlow workspace is stored on the server.">
          <div className="settings-actions"><button className="btn" type="button" onClick={downloadBackup}>Download a backup</button><label className="btn"><span>Import backup</span><input className="visually-hidden" type="file" accept="application/json,.json" onChange={importBackup} /></label></div>
        </Card>
      </div>
    </>
  );
}

function RecordModal({ kind, record, data, mutate, notify, onClose }) {
  const [values, setValues] = useState(() => {
    if (record) return { ...record };
    if (kind === 'order') return { customer: '', item: '', due: new Date().toISOString().slice(0, 10), amount: '', stockId: data.inventory[0]?.id || '', quantity: '', status: 'Pending', paymentMethod: 'Cash' };
    if (kind === 'product') return { name: '', category: 'Paper', stock: '', capacity: '', unit: 'sheets', unitCost: '' };
    if (kind === 'customer') return { name: '', contact: '', phone: '', orders: 0, status: 'Active' };
    if (kind === 'waste') return { name: '', amount: '', stockId: data.inventory[0]?.id || '' };
    if (kind === 'rates') return { rates: data.rates };
    return {};
  });

  function setField(key, value) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  async function submit(event) {
    event.preventDefault();
    try {
      if (kind === 'rates') {
        await mutate('/api/settings', { method: 'PUT', body: JSON.stringify({ rates: values.rates }) });
        notify('Service rates updated.');
      } else if (kind === 'waste') {
        await mutate('/api/waste', { method: 'POST', body: JSON.stringify(values) });
        notify('Waste recorded and stock updated.');
      } else {
        const collection = kind === 'product' ? 'inventory' : kind === 'customer' ? 'customers' : 'orders';
        const path = record ? `/api/${collection}/${encodeURIComponent(record.id)}` : `/api/${collection}`;
        await mutate(path, { method: record ? 'PUT' : 'POST', body: JSON.stringify(values) });
        notify(record ? 'Changes saved.' : 'Record added.');
      }
      onClose();
    } catch {}
  }

  const title = record ? `Edit ${kind}` : kind === 'waste' ? 'Log material waste' : kind === 'rates' ? 'Edit service rates' : `Add ${kind}`;
  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={submit}>
        {kind === 'order' && (
          <div className="form-grid">
            <div className="field"><label htmlFor="order-customer">Customer name</label><input id="order-customer" value={values.customer} onChange={(event) => setField('customer', event.target.value)} required /></div>
            <div className="field"><label htmlFor="order-item">Print item / service</label><input id="order-item" value={values.item} onChange={(event) => setField('item', event.target.value)} required /></div>
            <div className="field"><label htmlFor="order-due">Due date</label><input id="order-due" type="date" value={values.due} onChange={(event) => setField('due', event.target.value)} required /></div>
            <div className="field"><label htmlFor="order-amount">Order total (₱)</label><input id="order-amount" type="number" min="0.01" step="0.01" value={values.amount} onChange={(event) => setField('amount', event.target.value)} required /></div>
            <div className="field"><label htmlFor="order-material">Material to use</label><select id="order-material" value={values.stockId} onChange={(event) => setField('stockId', event.target.value)} required>{data.inventory.map((item) => <option value={item.id} key={item.id}>{item.name} ({item.stock} {item.unit})</option>)}</select></div>
            <div className="field"><label htmlFor="order-quantity">Material quantity</label><input id="order-quantity" type="number" min="0" value={values.quantity} onChange={(event) => setField('quantity', event.target.value)} required /></div>
            <div className="field"><label htmlFor="order-payment">Payment method</label><select id="order-payment" value={values.paymentMethod || 'Cash'} onChange={(event) => setField('paymentMethod', event.target.value)}><option>Cash</option><option>GCash</option></select></div>
          </div>
        )}
        {kind === 'product' && (
          <div className="form-grid">
            <div className="field"><label htmlFor="product-name">Product name</label><input id="product-name" value={values.name} onChange={(event) => setField('name', event.target.value)} required /></div>
            <div className="field"><label htmlFor="product-category">Category</label><input id="product-category" value={values.category} onChange={(event) => setField('category', event.target.value)} required /></div>
            <div className="field"><label htmlFor="product-stock">Available stock</label><input id="product-stock" type="number" min="0" value={values.stock} onChange={(event) => setField('stock', event.target.value)} required /></div>
            <div className="field"><label htmlFor="product-capacity">Stock capacity</label><input id="product-capacity" type="number" min="1" value={values.capacity} onChange={(event) => setField('capacity', event.target.value)} required /></div>
            <div className="field"><label htmlFor="product-unit">Stock unit</label><input id="product-unit" value={values.unit} onChange={(event) => setField('unit', event.target.value)} required /></div>
            <div className="field"><label htmlFor="product-unit-cost">Purchase cost per {values.unit || 'unit'} (₱)</label><input id="product-unit-cost" type="number" min="0" step="0.01" value={values.unitCost ?? ''} onChange={(event) => setField('unitCost', event.target.value)} /><span className="current-file">Optional; leave blank if the cost is not known.</span></div>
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
        {kind === 'waste' && (
          <div className="form-grid">
            <div className="field full"><label htmlFor="waste-name">Waste description</label><input id="waste-name" value={values.name} onChange={(event) => setField('name', event.target.value)} required /></div>
            <div className="field"><label htmlFor="waste-amount">Quantity wasted</label><input id="waste-amount" type="number" min="1" value={values.amount} onChange={(event) => setField('amount', event.target.value)} required /></div>
            <div className="field"><label htmlFor="waste-material">Deduct from inventory</label><select id="waste-material" value={values.stockId} onChange={(event) => setField('stockId', event.target.value)}>{data.inventory.map((item) => <option value={item.id} key={item.id}>{item.name} ({item.stock})</option>)}</select></div>
          </div>
        )}
        {kind === 'rates' && values.rates.map((rate, index) => (
          <div className="field" style={{ margin: '12px 0' }} key={rate.name}><label htmlFor={`rate-${index}`}>{rate.name} price (₱)</label><input id={`rate-${index}`} type="number" min="0" step="0.01" value={rate.price} onChange={(event) => setValues((current) => ({ ...current, rates: current.rates.map((item, itemIndex) => itemIndex === index ? { ...item, price: Number(event.target.value) } : item) }))} required /></div>
        ))}
        <div className="form-actions"><button className="btn" type="button" onClick={onClose}>Cancel</button><button className="btn primary" type="submit">{record ? 'Save changes' : kind === 'waste' ? 'Log waste' : kind === 'rates' ? 'Save rates' : 'Create record'}</button></div>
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
  const [notice, setNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [printFile, setPrintFile] = useState(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const selectedRate = serviceRates.find((rate) => rate.name === selectedRateName && Number(rate.price) > 0);
  const quantityValue = Number(quantity);
  const estimatedTotal = selectedRate && Number.isSafeInteger(quantityValue) && quantityValue > 0
    ? Math.round((Number(selectedRate.price) * quantityValue + Number.EPSILON) * 100) / 100
    : 0;

  async function refresh() {
    setOrders(await api('/api/customer/orders'));
    setOrdersError('');
  }
  useEffect(() => {
    refresh().catch((error) => setOrdersError(error.message));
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
        <div className="customer-welcome"><div><span className="eyebrow">CUSTOMER PORTAL</span><h1>Your print jobs</h1><p>Welcome back, {session.name.split(' ')[0]}. Track your orders and view your print history.</p></div><button className="btn primary" type="button" onClick={() => { setNotice(''); setPrintFile(null); setQuantity(1); setRequestOpen(true); }}>＋ New print request</button></div>
        {notice && !requestOpen && <p className="request-notice" role="status">{notice}</p>}
        <section className="customer-summary"><article className="stat-card"><div className="stat-head">Active orders</div><div className="stat-number">{orders.filter((order) => order.status !== 'Completed').length}</div><div className="stat-foot">Currently in production</div></article><article className="stat-card"><div className="stat-head">Completed orders</div><div className="stat-number">{orders.filter((order) => order.status === 'Completed').length}</div><div className="stat-foot">Orders fulfilled</div></article><article className="stat-card"><div className="stat-head">Account status</div><div className="stat-number customer-status">{session.verified ? <VerifiedBadge /> : 'Active'}</div><div className="stat-foot">{session.verified ? 'Verified by the print shop' : 'Customer account'}</div></article></section>
        <section className="card customer-orders"><div className="card-head"><div><h2 className="card-title">Order history</h2><div className="card-sub">Your recent print jobs and their status</div></div><span className="customer-order-count">{orders.length} recent orders</span></div>{ordersError && <p className="request-notice" role="alert">{ordersError} <button className="text-link" type="button" onClick={() => refresh().catch((error) => setOrdersError(error.message))}>Retry</button></p>}<Table headers={['Order number', 'Print item', 'Uploaded file', 'Payment', 'Due date', 'Status', 'Total', 'Receipt']}>{orders.map((order) => <tr key={order.id}><td className="order-id">{order.id}</td><td><strong>{order.item}</strong></td><td>{order.fileName || '—'}</td><td>{order.paymentMethod || 'Cash'} · {order.paymentStatus || 'Unpaid'}</td><td>{order.due}</td><td><Badge value={order.status} /></td><td><strong>{money(order.amount)}</strong></td><td>{order.status === 'Completed' && Number(order.amount) > 0 ? <a className="text-link" href={`/api/customer/orders/${encodeURIComponent(order.id)}/receipt`}>Download PDF</a> : order.status === 'Completed' ? 'Final total pending' : '—'}</td></tr>)}</Table></section>
        <p className="portal-note">Orders are persisted in the PrintFlow server and belong to this demo session.</p>
      </div>
      {profileOpen && <Modal title="Profile & security" onClose={() => setProfileOpen(false)}><ProfileSettings session={session} onSessionChange={updateSession} notify={setNotice} /></Modal>}
      {requestOpen && (
        <Modal title="New print request" subtitle="Add your print details and select a document." onClose={() => setRequestOpen(false)}>
          <form onSubmit={submitRequest}>
            <div className="form-grid">
              <div className="field full"><label htmlFor="request-service">Print service</label><select id="request-service" name="rateName" value={selectedRate?.name || ''} onChange={(event) => setSelectedRateName(event.target.value)} required disabled={serviceRatesLoading || serviceRates.length === 0}><option value="">{serviceRatesLoading ? 'Loading rates…' : 'Choose a service'}</option>{serviceRates.map((rate) => <option value={rate.name} key={rate.name} disabled={Number(rate.price) <= 0}>{rate.name} — {money(rate.price)} per page</option>)}</select></div>
              <div className="field"><label htmlFor="request-quantity">Quantity (pages)</label><input id="request-quantity" name="quantity" type="number" min="1" step="1" value={quantity} onChange={(event) => setQuantity(event.target.value)} required /></div>
              <div className="field"><label htmlFor="request-paper">Paper type</label><select id="request-paper" name="paper" defaultValue="A4"><option>A4</option><option>A3</option><option>Photo paper</option><option>Other</option></select></div>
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
