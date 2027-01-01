import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  CreditCard,
  Plus,
  RefreshCw,
  UserRound,
  XCircle,
} from 'lucide-react';
import { supabase } from '../supabase';
import { hasPermission } from '../lib/supabaseAccess';
import { fetchAllRows } from '../lib/supabaseRows';
import { buildCreditStatement } from '../lib/creditStatement';
import './credit-customers.css';

const money = (value) =>
  `KES ${Number(value || 0).toLocaleString('en-KE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const dateTime = (value) =>
  value
    ? new Date(value).toLocaleString('en-KE', {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : '—';

const daysOverdue = (dueDate, balance) => {
  if (!dueDate || Number(balance || 0) <= 0) return 0;
  const today = new Date().toISOString().slice(0, 10);
  const due = dueDate.slice(0, 10);
  const days = (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${due}T00:00:00Z`)) / 86400000;
  return Number.isFinite(days) ? Math.max(0, Math.floor(days)) : 0;
};

const errorMessage = (error, fallback) =>
  error instanceof Error ? error.message : fallback;

export default function CreditCustomers({ search = '', notify }) {
  const [customers, setCustomers] = useState([]);
  const [orders, setOrders] = useState([]);
  const [requests, setRequests] = useState([]);
  const [busy, setBusy] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [permissionError, setPermissionError] = useState('');
  const [canApprove, setCanApprove] = useState(false);
  const [selected, setSelected] = useState(null);
  const [orderDetail, setOrderDetail] = useState(null);
  const [items, setItems] = useState([]);
  const [payments, setPayments] = useState([]);
  const [customerPaymentData, setCustomerPaymentData] = useState({
    key: '',
    rows: [],
    error: '',
  });
  const [detailBusy, setDetailBusy] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [showRequest, setShowRequest] = useState(false);
  const [showCustomer, setShowCustomer] = useState(false);
  const [form, setForm] = useState({
    customer_id: '',
    requested_limit: '',
    reason: '',
    terms: '30',
  });
  const [newCustomer, setNewCustomer] = useState({
    name: '',
    phone: '',
    email: '',
    customer_type: 'RETAIL',
  });
  const [reviewNote, setReviewNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [profileTab, setProfileTab] = useState('overview');
  const [paymentRefreshKey, setPaymentRefreshKey] = useState(0);

  const load = useCallback(async () => {
    setBusy(true);
    setLoadError('');
    const permissionPromise = hasPermission(supabase, 'customers.credit.approve')
      .then((allowed) => ({ allowed }))
      .catch((error) => ({ error }));

    try {
      const [customerRows, orderRows, requestRows, permission] = await Promise.all([
        fetchAllRows(() =>
          supabase
            .from('customers')
            .select(
              'id,name,phone,email,customer_type,status,credit_limit,credit_enabled,credit_terms_days,credit_approved_at'
            )
            .eq('status', 'ACTIVE')
            .order('name')
        ),
        fetchAllRows(() =>
          supabase
            .from('orders')
            .select(
              'id,order_number,customer_id,total,balance_amount,sale_mode,due_date,payment_status,order_status,created_at,processed_by_staff_name'
            )
            .or('sale_mode.eq.CREDIT,balance_amount.gt.0')
            .order('created_at', { ascending: false })
        ),
        fetchAllRows(() =>
          supabase
            .from('credit_approval_requests')
            .select(
              'id,customer_id,requested_limit,current_limit,requested_terms_days,reason,status,created_at,reviewed_at,review_note,customers(name,phone)'
            )
            .order('created_at', { ascending: false })
        ),
        permissionPromise,
      ]);

      setCustomers(customerRows);
      setOrders(orderRows);
      setRequests(requestRows);
      setPaymentRefreshKey((current) => current + 1);
      setSelected((current) =>
        current ? customerRows.find((customer) => customer.id === current.id) || null : null
      );

      if (permission.error) {
        setCanApprove(false);
        setPermissionError(errorMessage(permission.error, 'Permission check failed.'));
        notify?.('Credit approval actions are disabled because permissions could not be verified.');
      } else {
        setCanApprove(permission.allowed);
        setPermissionError('');
      }
    } catch (error) {
      const message = errorMessage(error, 'Could not load credit customer data.');
      setLoadError(message);
      notify?.(`Credit customer data unavailable: ${message}`);
    } finally {
      setBusy(false);
    }
  }, [notify]);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => active && load());
    return () => {
      active = false;
    };
  }, [load]);

  useEffect(() => {
    const channel = supabase
      .channel('dantown-credit-approvals')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'credit_approval_requests' },
        () => void load()
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [load]);

  const balances = useMemo(() => {
    const result = {};
    orders.forEach((order) => {
      if (order.customer_id) {
        result[order.customer_id] =
          (result[order.customer_id] || 0) + Math.max(0, Number(order.balance_amount || 0));
      }
    });
    return result;
  }, [orders]);

  const searchText = search.trim().toLowerCase();
  const visibleCustomers = customers.filter((customer) =>
    `${customer.name} ${customer.phone || ''} ${customer.email || ''}`
      .toLowerCase()
      .includes(searchText)
  );
  const pendingRequests = requests.filter((request) => request.status === 'PENDING');
  const totalOutstanding = orders.reduce(
    (total, order) => total + Math.max(0, Number(order.balance_amount || 0)),
    0
  );
  const selectedOrders = useMemo(
    () => selected ? orders.filter((order) => order.customer_id === selected.id) : [],
    [orders, selected]
  );
  const selectedOrderIds = useMemo(
    () => selectedOrders.map((order) => order.id),
    [selectedOrders]
  );
  const selectedOrderIdsKey = selectedOrderIds.join(',');
  const selectedCustomerId = selected?.id || '';
  const customerPaymentDataKey = `${selectedCustomerId}:${selectedOrderIdsKey}`;
  const hasCustomerPaymentData = customerPaymentData.key === customerPaymentDataKey;
  const customerPayments = useMemo(
    () => hasCustomerPaymentData ? customerPaymentData.rows : [],
    [hasCustomerPaymentData, customerPaymentData.rows]
  );
  const customerPaymentsError = hasCustomerPaymentData ? customerPaymentData.error : '';
  const customerPaymentsBusy =
    Boolean(selectedCustomerId && selectedOrderIdsKey) && !hasCustomerPaymentData;
  const statementEntries = useMemo(
    () => buildCreditStatement(selectedOrders, customerPayments),
    [selectedOrders, customerPayments]
  );

  useEffect(() => {
    let active = true;
    if (!selectedCustomerId || !selectedOrderIdsKey) return () => {
      active = false;
    };

    const orderIds = selectedOrderIdsKey.split(',').filter(Boolean);
    void fetchAllRows(() =>
      supabase
        .from('payments')
        .select('id,order_id,method,amount,status,reference,created_at')
        .in('order_id', orderIds)
        .order('created_at', { ascending: true })
    )
      .then((rows) => {
        if (active) {
          setCustomerPaymentData({
            key: `${selectedCustomerId}:${selectedOrderIdsKey}`,
            rows,
            error: '',
          });
        }
      })
      .catch((error) => {
        if (active) {
          setCustomerPaymentData({
            key: `${selectedCustomerId}:${selectedOrderIdsKey}`,
            rows: [],
            error: errorMessage(error, 'Could not load customer payment records.'),
          });
        }
      });

    return () => {
      active = false;
    };
  }, [selectedCustomerId, selectedOrderIdsKey, paymentRefreshKey]);

  async function openOrder(order) {
    setOrderDetail(order);
    setDetailBusy(true);
    setDetailError('');
    setItems([]);
    setPayments([]);
    try {
      const [orderItems, orderPayments] = await Promise.all([
        fetchAllRows(() =>
          supabase
            .from('order_items')
            .select('product_name_snapshot,sku_snapshot,quantity,unit_price,line_total')
            .eq('order_id', order.id)
        ),
        fetchAllRows(() =>
          supabase
            .from('payments')
            .select('id,method,amount,status,reference,created_at')
            .eq('order_id', order.id)
            .order('created_at')
        ),
      ]);
      setItems(orderItems);
      setPayments(orderPayments);
    } catch (error) {
      const message = errorMessage(error, 'Could not load the order details.');
      setDetailError(message);
      notify?.(`Order details unavailable: ${message}`);
    } finally {
      setDetailBusy(false);
    }
  }

  async function registerCustomer(event) {
    event.preventDefault();
    const name = newCustomer.name.trim();
    const phone = newCustomer.phone.trim();
    const email = newCustomer.email.trim();
    if (!name || !phone) {
      notify?.('Enter the customer name and phone number.');
      return;
    }
    setSaving(true);
    try {
      const [phoneResult, emailResult] = await Promise.all([
        supabase.from('customers').select('id,name,phone').eq('phone', phone).limit(1),
        email
          ? supabase.from('customers').select('id,name,phone').ilike('email', email).limit(1)
          : Promise.resolve({ data: [], error: null }),
      ]);
      if (phoneResult.error) throw phoneResult.error;
      if (emailResult.error) throw emailResult.error;

      const duplicate = phoneResult.data?.[0] || emailResult.data?.[0];
      if (duplicate) {
        notify?.(
          `A customer profile already exists for ${duplicate.name}. Select the existing customer instead of creating a duplicate.`
        );
        return;
      }

      const { data, error } = await supabase
        .from('customers')
        .insert({
          name,
          phone,
          email: email || null,
          customer_type: newCustomer.customer_type,
          credit_enabled: false,
          credit_limit: 0,
        })
        .select('id')
        .single();
      if (error) throw error;

      notify?.('Customer profile created. Credit remains disabled until manager approval.');
      setShowCustomer(false);
      setNewCustomer({ name: '', phone: '', email: '', customer_type: 'RETAIL' });
      setForm((current) => ({
        ...current,
        customer_id: data.id,
        requested_limit: '',
        reason: '',
      }));
      setShowRequest(true);
      await load();
    } catch (error) {
      notify?.(`Could not register customer: ${errorMessage(error, 'Unexpected database error.')}`);
    } finally {
      setSaving(false);
    }
  }

  async function requestCredit(event) {
    event.preventDefault();
    const requestedLimit = Number(form.requested_limit);
    const terms = Number(form.terms);
    if (!form.customer_id || !Number.isFinite(requestedLimit) || requestedLimit <= 0) {
      notify?.('Select a customer and enter a credit limit greater than zero.');
      return;
    }
    if (!Number.isInteger(terms) || terms <= 0 || !form.reason.trim()) {
      notify?.('Enter a reason and a valid repayment period.');
      return;
    }
    setSaving(true);
    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!user) throw new Error('Your session has expired. Sign in again to request credit.');

      const customer = customers.find((entry) => entry.id === form.customer_id);
      const { error } = await supabase.from('credit_approval_requests').insert({
        customer_id: form.customer_id,
        requested_by: user.id,
        requested_limit: requestedLimit,
        requested_terms_days: terms,
        current_limit: Number(customer?.credit_limit || 0),
        reason: form.reason.trim(),
      });
      if (error) throw error;

      notify?.('Credit limit request sent for manager approval.');
      setShowRequest(false);
      setForm({ customer_id: '', requested_limit: '', reason: '', terms: '30' });
      await load();
    } catch (error) {
      notify?.(`Could not submit credit request: ${errorMessage(error, 'Unexpected database error.')}`);
    } finally {
      setSaving(false);
    }
  }

  async function reviewRequest(request, approve) {
    if (!canApprove) {
      notify?.('Your account does not have permission to review credit requests.');
      return;
    }
    const action = approve ? 'approve' : 'reject';
    if (!window.confirm(`Are you sure you want to ${action} this credit request?`)) return;

    setSaving(true);
    try {
      const { error } = await supabase.rpc('review_customer_credit_request', {
        target_request_id: request.id,
        approve_request: approve,
        manager_note: reviewNote.trim() || null,
      });
      if (error) throw error;
      notify?.(approve ? 'Credit limit approved and customer account enabled.' : 'Credit request rejected.');
      setReviewNote('');
      await load();
    } catch (error) {
      notify?.(`Could not ${action} credit request: ${errorMessage(error, 'Unexpected database error.')}`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="credit-page">
      <div className="credit-summary">
        <div>
          <span>OUTSTANDING CUSTOMER BALANCE</span>
          <strong>{money(totalOutstanding)}</strong>
          <small>
            Across {orders.filter((order) => Number(order.balance_amount) > 0).length} unpaid or
            partly-paid sales
          </small>
        </div>
        <div>
          <span>CREDIT CUSTOMERS</span>
          <strong>{customers.filter((customer) => customer.credit_enabled).length}</strong>
          <small>Approved customer credit accounts</small>
        </div>
        <div>
          <span>PENDING APPROVALS</span>
          <strong>{pendingRequests.length}</strong>
          <small>Awaiting manager decision</small>
        </div>
      </div>

      <div className="credit-actions">
        <div>
          <h2>Customer credit accounts</h2>
          <p>Customer credit limits, order balances, payments and manager approvals.</p>
        </div>
        <div>
          <button className="secondary-button" onClick={() => setShowCustomer(true)}>
            <Plus size={16} /> Register walk-in
          </button>
          <button
            className="primary-button"
            onClick={() => {
              setForm({
                customer_id: selected?.id || '',
                requested_limit: '',
                reason: '',
                terms: '30',
              });
              setShowRequest(true);
            }}
          >
            <CreditCard size={16} /> Request credit approval
          </button>
          <button className="icon-button" onClick={() => void load()} title="Refresh credit data">
            <RefreshCw size={17} />
          </button>
        </div>
      </div>

      {loadError && (
        <div className="credit-error" role="alert">
          <span>{loadError}</span>
          <button className="secondary-button" onClick={() => void load()}>
            Retry
          </button>
        </div>
      )}

      {showCustomer && (
        <form className="credit-form" onSubmit={registerCustomer}>
          <div className="credit-form-head">
            <strong>Register walk-in customer</strong>
            <button type="button" onClick={() => setShowCustomer(false)} aria-label="Close form">
              <XCircle size={18} />
            </button>
          </div>
          <label>
            Customer name
            <input
              required
              maxLength={160}
              value={newCustomer.name}
              onChange={(event) => setNewCustomer({ ...newCustomer, name: event.target.value })}
            />
          </label>
          <label>
            Phone number
            <input
              required
              type="tel"
              maxLength={40}
              value={newCustomer.phone}
              onChange={(event) => setNewCustomer({ ...newCustomer, phone: event.target.value })}
            />
          </label>
          <label>
            Email address (optional)
            <input
              type="email"
              maxLength={254}
              value={newCustomer.email}
              onChange={(event) => setNewCustomer({ ...newCustomer, email: event.target.value })}
            />
          </label>
          <label>
            Customer type
            <select
              value={newCustomer.customer_type}
              onChange={(event) =>
                setNewCustomer({ ...newCustomer, customer_type: event.target.value })
              }
            >
              <option value="RETAIL">Retail</option>
              <option value="WHOLESALE">Wholesale</option>
              <option value="CONTRACTOR">Contractor</option>
              <option value="DEALER">Dealer</option>
            </select>
          </label>
          <p className="credit-hint">
            The profile is created without credit. A separate manager approval is required before
            credit can be used.
          </p>
          <button className="primary-button" disabled={saving}>
            {saving ? 'Saving…' : 'Save customer and continue to credit request'}
          </button>
        </form>
      )}

      {showRequest && (
        <form className="credit-form" onSubmit={requestCredit}>
          <div className="credit-form-head">
            <strong>Request customer credit limit</strong>
            <button type="button" onClick={() => setShowRequest(false)} aria-label="Close form">
              <XCircle size={18} />
            </button>
          </div>
          <label>
            Customer
            <select
              required
              value={form.customer_id}
              onChange={(event) => setForm({ ...form, customer_id: event.target.value })}
            >
              <option value="">Select customer</option>
              {customers.map((customer) => (
                <option key={customer.id} value={customer.id}>
                  {customer.name} · {customer.phone || 'No phone'}
                </option>
              ))}
            </select>
          </label>
          <label>
            Requested credit limit (KES)
            <input
              type="number"
              min="0.01"
              step="0.01"
              required
              value={form.requested_limit}
              onChange={(event) => setForm({ ...form, requested_limit: event.target.value })}
            />
          </label>
          <label>
            Repayment period
            <input
              type="number"
              min="1"
              max="365"
              step="1"
              required
              value={form.terms}
              onChange={(event) => setForm({ ...form, terms: event.target.value })}
            />
          </label>
          <label className="credit-reason">
            Reason / supporting details
            <textarea
              required
              rows="3"
              maxLength={2000}
              value={form.reason}
              onChange={(event) => setForm({ ...form, reason: event.target.value })}
              placeholder="Why is this customer being considered for credit?"
            />
          </label>
          <p className="credit-hint">
            The limit will not become active unless an authorised manager approves the request.
          </p>
          <button className="primary-button" disabled={saving || !form.customer_id}>
            {saving ? 'Submitting…' : 'Submit for manager approval'}
          </button>
        </form>
      )}

      <div className="credit-layout">
        <section className="credit-panel">
          <div className="credit-panel-title">
            <h3>Customer directory</h3>
            <span>{visibleCustomers.length} customers</span>
          </div>
          <div className="credit-customer-list">
            {visibleCustomers.map((customer) => (
              <button
                key={customer.id}
                className={`credit-customer ${selected?.id === customer.id ? 'selected' : ''}`}
                onClick={() => {
                  setSelected(customer);
                  setOrderDetail(null);
                  setProfileTab('overview');
                }}
              >
                <span className="credit-avatar">
                  <UserRound size={17} />
                </span>
                <span className="credit-customer-name">
                  <b>{customer.name}</b>
                  <small>
                    {customer.phone || 'No phone'} ·{' '}
                    {customer.credit_enabled ? 'Credit enabled' : 'Cash customer'}
                  </small>
                </span>
                <span className="credit-customer-balance">
                  <b>{money(balances[customer.id] || 0)}</b>
                  <small>Balance</small>
                </span>
              </button>
            ))}
            {busy && <p className="credit-empty">Loading customer records…</p>}
            {!busy && !visibleCustomers.length && (
              <p className="credit-empty">No matching customer records.</p>
            )}
          </div>
        </section>

        <section className="credit-panel">
          <div className="credit-panel-title">
            <h3>{selected ? selected.name : 'Credit purchase ledger'}</h3>
            <span>
              {selected
                ? selected.credit_enabled
                  ? 'APPROVED CREDIT'
                  : 'CREDIT NOT ENABLED'
                : 'ALL CREDIT PURCHASES'}
            </span>
          </div>
          {selected && (
            <>
              <div className="credit-customer-meta">
                <span>Phone <b>{selected.phone || '—'}</b></span>
                <span>Email <b>{selected.email || '—'}</b></span>
                <span>Credit limit <b>{money(selected.credit_limit)}</b></span>
                <span>Outstanding <b>{money(balances[selected.id] || 0)}</b></span>
                <span>Terms <b>{selected.credit_terms_days || 30} days</b></span>
              </div>
              <div className="credit-profile-tabs" role="tablist" aria-label="Customer credit profile">
                {[
                  ['overview', 'Overview'],
                  ['history', 'Purchase history'],
                  ['payments', 'Payments'],
                  ['statement', 'Credit statement'],
                ].map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={profileTab === id}
                    className={profileTab === id ? 'active' : ''}
                    onClick={() => setProfileTab(id)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </>
          )}
          {(!selected || profileTab === 'overview' || profileTab === 'history') && (
            <div className="credit-order-list">
              {(selected ? selectedOrders : orders).map((order) => {
              const overdue = daysOverdue(order.due_date, order.balance_amount);
              return (
                <button
                  className={`credit-order ${orderDetail?.id === order.id ? 'selected' : ''}`}
                  key={order.id}
                  onClick={() => {
                    if (selected) setProfileTab('history');
                    void openOrder(order);
                  }}
                >
                  <span>
                    <b>{order.order_number}</b>
                    <small>
                      {dateTime(order.created_at)} · {order.processed_by_staff_name || 'POS sale'}
                    </small>
                  </span>
                  <span>
                    <b>{money(order.total)}</b>
                    <small>
                      Paid / balance: {money(Number(order.total) - Number(order.balance_amount || 0))}{' '}
                      / {money(order.balance_amount)}
                    </small>
                  </span>
                  <span className={`credit-status ${overdue ? 'rejected' : Number(order.balance_amount) > 0 ? 'due' : 'paid'}`}>
                    {overdue
                      ? `OVERDUE · ${overdue}d`
                      : Number(order.balance_amount) > 0
                        ? 'BALANCE DUE'
                        : 'PAID'}
                  </span>
                </button>
              );
              })}
              {busy && <p className="credit-empty">Loading credit purchases…</p>}
              {!busy && !(selected ? selectedOrders : orders).length && (
                <p className="credit-empty">No credit purchases recorded for this selection.</p>
              )}
            </div>
          )}

          {selected && profileTab === 'overview' && (
            <div className="credit-overview">
              <div>
                <span>Credit status</span>
                <b>{selected.credit_enabled ? 'Approved' : 'Not enabled'}</b>
              </div>
              <div>
                <span>Credit purchases</span>
                <b>{selectedOrders.length}</b>
              </div>
              <div>
                <span>Overdue balance</span>
                <b>
                  {money(selectedOrders.reduce(
                    (total, order) =>
                      total + (daysOverdue(order.due_date, order.balance_amount) > 0
                        ? Math.max(0, Number(order.balance_amount || 0))
                        : 0),
                    0
                  ))}
                </b>
              </div>
            </div>
          )}

          {selected && profileTab === 'payments' && (
            <div className="credit-customer-payments">
              {customerPaymentsError && (
                <p className="credit-error" role="alert">{customerPaymentsError}</p>
              )}
              {customerPaymentsBusy && (
                <p className="credit-empty">Loading payment records…</p>
              )}
              {!customerPaymentsBusy && !customerPaymentsError && customerPayments.map((payment) => (
                <div key={payment.id}>
                  <span>
                    <b>{payment.reference || 'No reference'}</b>
                    <small>
                      {dateTime(payment.created_at)} · {payment.method || 'Method not recorded'} ·{' '}
                      {payment.status || 'Status not recorded'} ·{' '}
                      {orders.find((order) => order.id === payment.order_id)?.order_number || 'Order'}
                    </small>
                  </span>
                  <strong>{money(payment.amount)}</strong>
                </div>
              ))}
              {!customerPaymentsBusy && !customerPaymentsError && !customerPayments.length && (
                <p className="credit-empty">No payment records found for this customer.</p>
              )}
            </div>
          )}

          {selected && profileTab === 'statement' && (
            <div className="credit-statement">
              <div className="credit-statement-heading">
                <div>
                  <strong>DANTOWN ELECTRICAL KITALE</strong>
                  <h4>Customer credit statement</h4>
                  <span>Generated {dateTime(new Date().toISOString())}</span>
                </div>
                <button
                  type="button"
                  className="secondary-button"
                  disabled={!statementEntries.length || customerPaymentsBusy}
                  onClick={() => window.print()}
                >
                  Print statement
                </button>
              </div>
              <div className="credit-statement-customer">
                <span>Customer <b>{selected.name}</b></span>
                <span>Phone <b>{selected.phone || '—'}</b></span>
                <span>Email <b>{selected.email || '—'}</b></span>
                <span>Current outstanding <b>{money(balances[selected.id] || 0)}</b></span>
              </div>
              <p className="credit-statement-note">
                Current balances come from the linked order records. Payment entries retain their
                stored status; this statement does not post payments or recalculate account balances.
              </p>
              {customerPaymentsError && (
                <p className="credit-error" role="alert">{customerPaymentsError}</p>
              )}
              {customerPaymentsBusy && (
                <p className="credit-empty">Loading statement payment records…</p>
              )}
              {!customerPaymentsBusy && !customerPaymentsError && (
                <div className="table-wrapper">
                  <table>
                    <thead>
                      <tr>
                        <th>DATE</th>
                        <th>TYPE</th>
                        <th>REFERENCE</th>
                        <th>METHOD / STATUS</th>
                        <th>CHARGE</th>
                        <th>PAYMENT RECORD</th>
                        <th>ORDER BALANCE</th>
                      </tr>
                    </thead>
                    <tbody>
                      {statementEntries.map((entry) => (
                        <tr key={entry.id}>
                          <td>{dateTime(entry.createdAt)}</td>
                          <td>{entry.type}</td>
                          <td>{entry.reference}</td>
                          <td>{[entry.method, entry.status].filter(Boolean).join(' · ') || '—'}</td>
                          <td>{entry.debit === null ? '—' : money(entry.debit)}</td>
                          <td>{entry.credit === null ? '—' : money(entry.credit)}</td>
                          <td>{entry.orderBalance === null ? '—' : money(entry.orderBalance)}</td>
                        </tr>
                      ))}
                      {!statementEntries.length && (
                        <tr>
                          <td colSpan="7">No credit sales or payment records are available.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {orderDetail && (!selected || profileTab === 'history') && (
            <div className="credit-detail">
              <div className="credit-detail-head">
                <strong>{orderDetail.order_number} · Order details</strong>
                <button
                  type="button"
                  onClick={() => setOrderDetail(null)}
                  aria-label="Close order details"
                >
                  <XCircle size={17} />
                </button>
              </div>
              <p>
                <b>Purchase date:</b> {dateTime(orderDetail.created_at)} &nbsp;
                <b>Due:</b> {orderDetail.due_date || 'Not set'}
              </p>
              {detailBusy && <p className="credit-empty">Loading order items and payments…</p>}
              {detailError && <p className="credit-error" role="alert">{detailError}</p>}
              {!detailBusy && !detailError && (
                <>
                  <div className="table-wrapper">
                    <table>
                      <thead>
                        <tr>
                          <th>ITEM</th>
                          <th>QTY</th>
                          <th>UNIT SELLING PRICE</th>
                          <th>LINE TOTAL</th>
                        </tr>
                      </thead>
                      <tbody>
                        {items.map((item, index) => (
                          <tr key={`${item.sku_snapshot || item.product_name_snapshot}-${index}`}>
                            <td>
                              {item.product_name_snapshot}
                              <small>{item.sku_snapshot}</small>
                            </td>
                            <td>{item.quantity}</td>
                            <td>{money(item.unit_price)}</td>
                            <td>{money(item.line_total)}</td>
                          </tr>
                        ))}
                        {!items.length && (
                          <tr>
                            <td colSpan="4">No order items were recorded.</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                  <div className="credit-payment-list">
                    <b>Payments recorded</b>
                    {payments.map((payment) => (
                      <div key={payment.id}>
                        <span>
                          {dateTime(payment.created_at)} · {payment.method} ·{' '}
                          {payment.reference || 'No reference'} · {payment.status}
                        </span>
                        <b>{money(payment.amount)}</b>
                      </div>
                    ))}
                    {!payments.length && <small>No payment entries found for this order.</small>}
                  </div>
                  <div className="credit-total-line">
                    <span>Order total</span>
                    <b>{money(orderDetail.total)}</b>
                  </div>
                  <div className="credit-total-line">
                    <span>Outstanding balance</span>
                    <b>{money(orderDetail.balance_amount)}</b>
                  </div>
                </>
              )}
            </div>
          )}
        </section>
      </div>

      <section className="credit-panel approvals">
        <div className="credit-panel-title">
          <h3><Clock3 size={18} /> Manager credit approvals</h3>
          <span>{pendingRequests.length} awaiting decision</span>
        </div>
        {permissionError && (
          <p className="credit-error" role="alert">
            Approval controls are disabled: {permissionError}
          </p>
        )}
        {requests.map((request) => (
          <article className="credit-request" key={request.id}>
            <div>
              <b>{request.customers?.name || 'Customer'}</b>
              <small>
                {dateTime(request.created_at)} · {request.reason}
              </small>
              <span>
                Current: {money(request.current_limit)} → Requested: {money(request.requested_limit)} ·{' '}
                {request.requested_terms_days} days
              </span>
            </div>
            <span className={`credit-status ${String(request.status).toLowerCase()}`}>
              {request.status}
            </span>
            {request.status === 'PENDING' && (
              <div className="credit-review">
                <input
                  aria-label={`Review note for ${request.customers?.name || 'customer'}`}
                  placeholder="Manager note (optional)"
                  value={reviewNote}
                  onChange={(event) => setReviewNote(event.target.value)}
                />
                <button
                  disabled={saving || !canApprove}
                  onClick={() => void reviewRequest(request, true)}
                  title={canApprove ? 'Approve request' : 'Manager approval permission required'}
                >
                  <CheckCircle2 size={15} /> Approve
                </button>
                <button
                  className="reject"
                  disabled={saving || !canApprove}
                  onClick={() => void reviewRequest(request, false)}
                  title={canApprove ? 'Reject request' : 'Manager approval permission required'}
                >
                  <XCircle size={15} /> Reject
                </button>
              </div>
            )}
            {request.review_note && (
              <small className="review-note">Manager note: {request.review_note}</small>
            )}
          </article>
        ))}
        {!busy && !requests.length && (
          <p className="credit-empty">No credit limit requests have been recorded.</p>
        )}
      </section>

      <p className="credit-footnote">
        <AlertCircle size={15} />
        Credit approval changes only the approved customer limit and terms. It does not create a
        sale, record a payment, update stock or generate a receipt.
      </p>
    </div>
  );
}
