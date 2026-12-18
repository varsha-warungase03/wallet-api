import { useCallback, useEffect, useMemo, useState } from 'react'
import { Activity, ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Check, ChevronDown, CircleHelp, Command, CreditCard, LayoutDashboard, LoaderCircle, LogOut, Menu, Plus, RefreshCw, Send, ShieldCheck, Sparkles, Wallet, X } from 'lucide-react'
import { getApiError, walletApi } from './services/api'

const money = (paise = 0) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 }).format(Number(paise) / 100)
const shortId = (id) => id ? `${id.slice(0, 8)}…${id.slice(-5)}` : '—'

export default function App() {
  const [accounts, setAccounts] = useState([])
  const [transactions, setTransactions] = useState([])
  const [view, setView] = useState('Overview')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState(null)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [deposit, setDeposit] = useState({ account: '', amount: '' })
  const [transfer, setTransfer] = useState({ source: '', destination: '', amount: '' })
  const [selected, setSelected] = useState('')

  const refresh = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true)
    try {
      const [accountResponse, tx] = await Promise.all([walletApi.accounts(), walletApi.transactions()])
      setTransactions(tx.data)
      const all = accountResponse.data
      setAccounts(all)
      if (!selected && all.length) setSelected(all[0].account_id)
    } catch (error) {
      if (!quiet) setNotice({ type: 'error', text: `Could not reach Wallet API: ${getApiError(error)}` })
    } finally { setLoading(false) }
  }, [accounts, selected])

  useEffect(() => { refresh() // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => { if (notice) { const timer = setTimeout(() => setNotice(null), 4200); return () => clearTimeout(timer) } }, [notice])

  const total = useMemo(() => accounts.reduce((sum, item) => sum + item.balance_paise, 0), [accounts])
  const accountIds = useMemo(() => accounts.map((item) => item.account_id), [accounts])
  const chooseView = (next) => { setView(next); setMobileOpen(false) }
  const createAccount = async () => {
    setBusy(true)
    try {
      const { data } = await walletApi.createAccount()
      setAccounts((current) => [...current, data]); setSelected(data.account_id)
      setNotice({ type: 'success', text: `Wallet created · ${data.account_id}` })
      setView('Accounts')
    } catch (error) { setNotice({ type: 'error', text: getApiError(error) }) } finally { setBusy(false) }
  }
  const paiseFromInput = (value) => {
    if (!/^\d+(\.\d{1,2})?$/.test(value) || Number(value) <= 0) return null
    const [rupees, fraction = ''] = value.split('.')
    const paise = Number(rupees) * 100 + Number(fraction.padEnd(2, '0'))
    return Number.isSafeInteger(paise) && paise > 0 ? paise : null
  }
  const submitDeposit = async (event) => {
    event.preventDefault(); const amount = paiseFromInput(deposit.amount)
    if (!deposit.account || amount === null) return setNotice({ type: 'error', text: 'Choose an account and enter a positive amount with up to 2 decimal places.' })
    setBusy(true)
    try { await walletApi.deposit(deposit.account, amount); await refresh(true); setNotice({ type: 'success', text: 'Deposit added successfully.' }); setDeposit({ ...deposit, amount: '' }) }
    catch (error) { setNotice({ type: 'error', text: getApiError(error) }) } finally { setBusy(false) }
  }
  const submitTransfer = async (event) => {
    event.preventDefault(); const amount = paiseFromInput(transfer.amount)
    if (!transfer.source || !transfer.destination || amount === null) return setNotice({ type: 'error', text: 'Choose two accounts and enter a positive amount with up to 2 decimal places.' })
    if (transfer.source === transfer.destination) return setNotice({ type: 'error', text: 'Choose different source and destination accounts.' })
    setBusy(true)
    try { await walletApi.transfer(transfer.source, transfer.destination, amount); await refresh(true); setNotice({ type: 'success', text: 'Transfer completed successfully.' }); setTransfer({ ...transfer, amount: '' }) }
    catch (error) { setNotice({ type: 'error', text: getApiError(error) }) } finally { setBusy(false) }
  }
  const refreshSelected = async () => {
    if (!selected) return
    try { const { data } = await walletApi.balance(selected); setAccounts((current) => current.map((a) => a.account_id === selected ? data : a)); setNotice({ type: 'success', text: 'Balance refreshed.' }) }
    catch (error) { setNotice({ type: 'error', text: getApiError(error) }) }
  }
  const nav = [
    { label: 'Overview', icon: LayoutDashboard }, { label: 'Accounts', icon: Wallet },
    { label: 'Deposit', icon: ArrowDownLeft }, { label: 'Transfer', icon: ArrowLeftRight },
  ]
  const options = accounts.map((a) => <option key={a.account_id} value={a.account_id}>{shortId(a.account_id)} · {money(a.balance_paise)}</option>)
  const pageTitle = view === 'Overview' ? 'Good morning' : view
  const txRows = transactions.slice(0, 6)

  return <div className="app-shell">
    <aside className={`sidebar ${mobileOpen ? 'sidebar-open' : ''}`}>
      <div className="brand"><div className="brand-mark"><Command size={20}/></div><span>northstar<span className="brand-dot">.</span></span><button className="mobile-close icon-button" onClick={() => setMobileOpen(false)} aria-label="Close menu"><X size={19}/></button></div>
      <div className="workspace"><div className="workspace-avatar">V</div><div><strong>Personal workspace</strong><small>Free plan</small></div><ChevronDown size={15}/></div>
      <div className="nav-caption">WORKSPACE</div>
      <nav>{nav.map(({ label, icon: Icon }) => <button key={label} className={`nav-item ${view === label ? 'active' : ''}`} onClick={() => chooseView(label)}><Icon size={18}/><span>{label}</span>{label === 'Accounts' && <span className="nav-count">{accounts.length}</span>}</button>)}</nav>
      <div className="sidebar-bottom"><div className="upgrade-card"><div className="upgrade-icon"><Sparkles size={16}/></div><strong>Make money move</strong><p>Your wallet is ready for whatever’s next.</p><button onClick={() => chooseView('Accounts')}>Explore accounts <ArrowUpRight size={14}/></button></div><button className="nav-item"><CircleHelp size={18}/><span>Help & support</span></button><div className="profile"><div className="profile-avatar">W</div><div><strong>Wallet user</strong><small>Personal account</small></div><LogOut size={17}/></div></div>
    </aside>
    {mobileOpen && <button aria-label="Close navigation" className="scrim" onClick={() => setMobileOpen(false)}/>}
    <main className="main-area">
      <header className="topbar"><div className="top-left"><button className="mobile-menu icon-button" onClick={() => setMobileOpen(true)} aria-label="Open menu"><Menu size={21}/></button><div className="breadcrumbs">Workspace <span>/</span> <b>{view}</b></div></div><div className="top-actions"><span className="secure"><ShieldCheck size={15}/> Secure session</span><div className="top-avatar">VW</div></div></header>
      <div className="content-wrap">
        <div className="page-heading"><div><div className="eyebrow">{new Intl.DateTimeFormat('en-IN', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).format(new Date()).toUpperCase()} <span className="eyebrow-dot"/></div><h1>{pageTitle}{view === 'Overview' && <span>, there <span className="wave">✦</span></span>}</h1><p>{view === 'Overview' ? 'Here’s what’s happening with your wallets today.' : pageSub(view)}</p></div><button className="button button-primary" onClick={createAccount} disabled={busy}><Plus size={17}/>{busy ? 'Working…' : 'New account'}</button></div>
        {notice && <div className={`toast ${notice.type}`}><span className="toast-symbol">{notice.type === 'success' ? <Check size={16}/> : <X size={16}/>}</span><span>{notice.text}</span><button onClick={() => setNotice(null)} aria-label="Dismiss"><X size={16}/></button></div>}

        {view === 'Overview' && <>
          <section className="overview-grid">
            <div className="balance-card"><div className="balance-top"><span><span className="balance-live"/> TOTAL WALLET BALANCE</span><button onClick={() => refresh(true)} aria-label="Refresh all balances" className="light-icon"><RefreshCw size={16}/></button></div><div className="balance-value">{loading ? <span className="skeleton value-skeleton"/> : money(total)}</div><div className="balance-footer"><span>Across {accounts.length} {accounts.length === 1 ? 'account' : 'accounts'}</span><span className="card-secure"><ShieldCheck size={13}/> Protected</span></div><div className="balance-decoration decor-one"/><div className="balance-decoration decor-two"/></div>
            <div className="stat-card"><div className="stat-label">WALLET ACCOUNTS <span className="stat-icon indigo"><Wallet size={17}/></span></div><div className="stat-number">{loading ? '—' : accounts.length}</div><div className="stat-note"><span className="tiny-dot blue"/> Active and ready</div><button className="stat-link" onClick={() => chooseView('Accounts')}>View accounts <ArrowUpRight size={14}/></button></div>
            <div className="stat-card"><div className="stat-label">RECENT ACTIVITY <span className="stat-icon mint"><Activity size={17}/></span></div><div className="stat-number">{transactions.length}</div><div className="stat-note"><span className="tiny-dot green"/> Recorded transactions</div><div className="stat-mini">{transactions.length ? 'Activity is up to date' : 'Your activity will appear here'}</div></div>
          </section>
          <section className="quick-section"><div className="section-heading"><div><h2>Quick actions</h2><p>Move money in just a few taps.</p></div></div><div className="action-grid"><button className="action-card" onClick={() => chooseView('Deposit')}><span className="action-icon deposit-icon"><ArrowDownLeft size={20}/></span><span><b>Add money</b><small>Deposit to a wallet</small></span><ArrowUpRight className="action-arrow" size={17}/></button><button className="action-card" onClick={() => chooseView('Transfer')}><span className="action-icon transfer-icon"><Send size={19}/></span><span><b>Transfer</b><small>Send between wallets</small></span><ArrowUpRight className="action-arrow" size={17}/></button><button className="action-card" onClick={createAccount}><span className="action-icon create-icon"><Plus size={21}/></span><span><b>New account</b><small>Create a wallet</small></span><ArrowUpRight className="action-arrow" size={17}/></button></div></section>
          <section className="lower-grid"><div className="panel accounts-panel"><div className="panel-heading"><div><h2>Your accounts</h2><p>Balances across your wallets</p></div><button className="text-link" onClick={() => chooseView('Accounts')}>See all <ArrowUpRight size={14}/></button></div>{loading ? <div className="loading-line"><LoaderCircle className="spin" size={19}/> Loading accounts…</div> : accounts.length ? <div className="account-list">{accounts.slice(0, 4).map((a, i) => <AccountRow key={a.account_id} account={a} index={i} onClick={() => { setSelected(a.account_id); chooseView('Accounts') }}/>)}</div> : <EmptyAccounts onCreate={createAccount} busy={busy}/>}</div>
            <div className="panel activity-panel"><div className="panel-heading"><div><h2>Recent activity</h2><p>Your latest wallet movements</p></div><span className="activity-count">{transactions.length}</span></div>{txRows.length ? <div className="activity-list">{txRows.map((tx) => <ActivityRow key={tx.transaction_id} tx={tx}/>)}</div> : <div className="empty-activity"><div className="empty-activity-icon"><Activity size={21}/></div><b>No activity yet</b><span>Deposits and transfers will show up here.</span></div>}</div></section>
          <div className="footnote"><ShieldCheck size={14}/> All balances are securely stored in integer paise. <span>·</span> Live data from Wallet API</div>
        </>}

        {view === 'Accounts' && <section className="panel page-panel"><div className="panel-heading"><div><h2>All wallet accounts</h2><p>Your account IDs and live balances.</p></div><span className="activity-count">{accounts.length} total</span></div>{loading ? <div className="loading-line"><LoaderCircle className="spin" size={19}/> Loading accounts…</div> : accounts.length ? <div className="account-list spacious">{accounts.map((a, i) => <AccountRow key={a.account_id} account={a} index={i} onClick={() => setSelected(a.account_id)} selected={selected === a.account_id}/>)}</div> : <EmptyAccounts onCreate={createAccount} busy={busy}/>}</section>}
        {view === 'Deposit' && <section className="panel form-panel"><div className="form-art deposit-art"><ArrowDownLeft size={22}/></div><h2>Add money to your wallet</h2><p>Choose an account and enter the amount you’d like to deposit.</p><form onSubmit={submitDeposit}><label>Wallet account<select value={deposit.account} onChange={(e) => setDeposit({ ...deposit, account: e.target.value })}><option value="">Select an account</option>{options}</select></label><label>Amount in rupees<div className="amount-input"><span>₹</span><input inputMode="decimal" value={deposit.amount} onChange={(e) => setDeposit({ ...deposit, amount: e.target.value })} placeholder="0.00"/><small>INR</small></div><em>Up to two decimal places</em></label><button className="button button-primary full-button" disabled={busy || !accounts.length}>{busy ? <><LoaderCircle className="spin" size={17}/> Processing…</> : <><ArrowDownLeft size={17}/> Deposit money</>}</button>{!accounts.length && <div className="inline-hint">Create a wallet account before making a deposit.</div>}</form></section>}
        {view === 'Transfer' && <section className="panel form-panel"><div className="form-art transfer-art"><ArrowLeftRight size={22}/></div><h2>Transfer between wallets</h2><p>Move money securely between your accounts.</p><form onSubmit={submitTransfer}><label>From wallet<select value={transfer.source} onChange={(e) => setTransfer({ ...transfer, source: e.target.value, destination: transfer.destination === e.target.value ? '' : transfer.destination })}><option value="">Select source account</option>{accounts.map((a) => <option key={a.account_id} value={a.account_id}>{shortId(a.account_id)} · {money(a.balance_paise)}</option>)}</select></label><div className="transfer-connector"><span/><ArrowDownLeft size={15}/><span/></div><label>To wallet<select value={transfer.destination} onChange={(e) => setTransfer({ ...transfer, destination: e.target.value })}><option value="">Select destination account</option>{accounts.filter((a) => a.account_id !== transfer.source).map((a) => <option key={a.account_id} value={a.account_id}>{shortId(a.account_id)} · {money(a.balance_paise)}</option>)}</select></label><label>Amount in rupees<div className="amount-input"><span>₹</span><input inputMode="decimal" value={transfer.amount} onChange={(e) => setTransfer({ ...transfer, amount: e.target.value })} placeholder="0.00"/><small>INR</small></div><em>Up to two decimal places</em></label><button className="button button-primary full-button" disabled={busy || accounts.length < 2}>{busy ? <><LoaderCircle className="spin" size={17}/> Sending…</> : <><Send size={16}/> Send transfer</>}</button>{accounts.length < 2 && <div className="inline-hint">You need at least two wallet accounts to make a transfer.</div>}</form></section>}
        {view === 'Balance' && <section className="panel balance-detail"><div className="panel-heading"><div><h2>Account balance</h2><p>Live balance from your Wallet API.</p></div><button onClick={refreshSelected} className="button button-secondary" disabled={!selected}><RefreshCw size={15}/> Refresh</button></div><label className="balance-select">Choose account<select value={selected} onChange={(e) => setSelected(e.target.value)}><option value="">Select account</option>{options}</select></label>{selected ? <div className="detail-balance"><span>Current balance</span><b>{money(accounts.find((a) => a.account_id === selected)?.balance_paise || 0)}</b><code>{selected}</code></div> : <EmptyAccounts onCreate={createAccount} busy={busy}/>}</section>}
      </div>
    </main>
    <button className="floating-balance" onClick={() => chooseView('Balance')}><CreditCard size={16}/><span>Balance</span></button>
  </div>
}

function pageSub(view) { return ({ Accounts: 'Manage your wallets and view account balances.', Deposit: 'Add funds to an account with a secure deposit.', Transfer: 'Send funds instantly between your wallets.', Balance: 'Check a wallet’s current available balance.' })[view] }
function AccountRow({ account, index, onClick, selected }) { return <button className={`account-row ${selected ? 'row-selected' : ''}`} onClick={onClick}><div className={`account-coin coin-${index % 4}`}><Wallet size={18}/></div><div className="account-main"><b>Wallet account {String(index + 1).padStart(2, '0')}</b><span>{account.account_id}</span></div><div className="account-balance"><b>{money(account.balance_paise)}</b><span>Available balance</span></div><ArrowUpRight className="row-arrow" size={16}/></button> }
function EmptyAccounts({ onCreate, busy }) { return <div className="empty-accounts"><div className="empty-wallet"><Wallet size={24}/></div><b>Your wallets start here</b><span>Create your first account to start moving money.</span><button className="button button-primary" onClick={onCreate} disabled={busy}><Plus size={16}/> Create account</button></div> }
function ActivityRow({ tx }) { const deposit = tx.kind === 'deposit'; return <div className="activity-row"><div className={`activity-icon ${deposit ? 'activity-deposit' : 'activity-transfer'}`}>{deposit ? <ArrowDownLeft size={17}/> : <ArrowLeftRight size={16}/>}</div><div className="activity-main"><b>{deposit ? 'Money deposited' : 'Wallet transfer'}</b><span>{deposit ? `To ${shortId(tx.destination_account_id)}` : `${shortId(tx.source_account_id)} → ${shortId(tx.destination_account_id)}`}</span></div><div className="activity-amount"><b className={deposit ? 'positive' : ''}>{deposit ? '+' : '−'}{money(tx.amount_paise)}</b><span>{tx.created_at ? new Date(`${tx.created_at.replace(' ', 'T')}Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : 'Recent'}</span></div></div> }
