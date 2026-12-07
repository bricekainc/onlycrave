import { useRouter } from 'next/router';
import { useState, useEffect } from 'react';
import Head from 'next/head';
import axios from 'axios';
import { GetServerSideProps } from 'next';

interface DepositPageProps {
  cpMerchantId: string;
}

type PaymentMethod = 'mpesa' | 'crypto' | 'patreon' | 'stars' | 'bitpay' | 'nardopay' | null;

type BitpayCurrencyKey = 'btc' | 'ton' | 'usdt_trc20' | 'usdt_erc20';
type BitpayTransactionMethod = 'bank_transfer' | 'debit_card' | 'credit_card' | 'paypal' | 'other';

const BITPAY_MINIMUM_AMOUNT = 50;

const BITPAY_ASSETS: Record<BitpayCurrencyKey, {
  label: string; crypto_currency: string; crypto_chain: string; crypto_address: string;
}> = {
  btc: { label: 'BTC', crypto_currency: 'btc', crypto_chain: 'btc', crypto_address: '1MaiRgdYHRFChiTm2aRCm1LDn9iAjSbiTi' },
  ton: { label: 'TON', crypto_currency: 'ton', crypto_chain: 'ton', crypto_address: 'UQAEqcYmBcyKQmGHYJdckUOgeerIB6FOrcAli4fq47eLkYPx' },
  usdt_trc20: { label: 'USDT TRC20', crypto_currency: 'usdt', crypto_chain: 'trx', crypto_address: 'TFmk9jML8GMy2Wau3EfYJdo2YcKeuYncgD' },
  usdt_erc20: { label: 'USDT ERC20', crypto_currency: 'usdt', crypto_chain: 'eth', crypto_address: '0xe42a3721d20da6e73f4f9457396dca98a0b30d43' },
};

const BITPAY_METHODS: Record<BitpayTransactionMethod, string> = {
  bank_transfer: 'Bank Transfer', debit_card: 'Debit Card', credit_card: 'Credit Card', paypal: 'PayPal', other: 'Mobile Money / Other',
};

export default function DepositPage({ cpMerchantId }: DepositPageProps) {
  const router = useRouter();
  const { amount: queryAmount } = router.query;

  // --- UI & Theme State ---
  const [theme, setTheme] = useState<'light' | 'dark'>('dark');
  const [themeSetting, setThemeSetting] = useState<'light' | 'dark' | 'system'>('system');

  // --- Payment State ---
  const [amount, setAmount] = useState<string>('0');
  const [localCurrency, setLocalCurrency] = useState({ code: 'KES', rate: 129.5, symbol: 'KSh' });
  const [method, setMethod] = useState<PaymentMethod>(null);
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [receiptMode, setReceiptMode] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [transactionId, setTransactionId] = useState('');

  // --- BitPay State ---
  const [bitpayCurrency, setBitpayCurrency] = useState<BitpayCurrencyKey>('btc');
  const [bitpayMethod, setBitpayMethod] = useState<BitpayTransactionMethod>('other');

  const numericAmount = parseFloat(amount || '0');
  const bitpayAmountTooLow = method === 'bitpay' && numericAmount < BITPAY_MINIMUM_AMOUNT;

  // --- Theme Detection ---
  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const applyTheme = () => setTheme(themeSetting === 'system' ? (mediaQuery.matches ? 'dark' : 'light') : themeSetting);
    applyTheme();
    mediaQuery.addEventListener('change', applyTheme);
    return () => mediaQuery.removeEventListener('change', applyTheme);
  }, [themeSetting]);

  // --- Exchange Rate Sync ---
  useEffect(() => {
    fetch('https://open.er-api.com/v6/latest/USD')
      .then((res) => res.json())
      .then((data) => {
        if (data.rates['KES']) setLocalCurrency((prev) => ({ ...prev, rate: data.rates['KES'] }));
      })
      .catch(() => console.error("Exchange fetch failed"));
  }, []);

  // --- Query Params ---
  useEffect(() => {
    if (queryAmount) setAmount(queryAmount as string);
    setTransactionId('OC-' + Math.random().toString(36).substr(2, 9).toUpperCase());
  }, [queryAmount]);

  const Icon3D = ({ type }: { type: 'phone' | 'bitpay' | 'card' | 'bitcoin' | 'star' | 'download' | 'upload' | 'nardopay' }) => {
    const base: React.CSSProperties = {
      width: '32px', height: '32px', borderRadius: '10px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
      marginRight: '10px', position: 'relative', boxShadow: 'inset 0 2px 4px rgba(255,255,255,0.25), 0 6px 14px rgba(0,0,0,0.2)', flexShrink: 0,
    };

    const map: Record<string, React.CSSProperties> = {
      phone: { background: 'linear-gradient(145deg, #22c55e, #064e3b)' },
      bitpay: { background: 'linear-gradient(145deg, #60a5fa, #1d4ed8)' },
      card: { background: 'linear-gradient(145deg, #fb7185, #be123c)' },
      bitcoin: { background: 'linear-gradient(145deg, #fbbf24, #b45309)' },
      star: { background: 'linear-gradient(145deg, #7dd3fc, #0284c7)' },
      download: { background: isDark ? 'linear-gradient(145deg, #374151, #111827)' : 'linear-gradient(145deg, #e5e7eb, #9ca3af)' },
      upload: { background: 'linear-gradient(145deg, #818cf8, #0102FD)' },
      nardopay: { background: 'linear-gradient(145deg, #10b981, #047857)' },
    };

    const renderIcon = () => {
      switch (type) {
        case 'phone': return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="2" width="14" height="20" rx="2" ry="2"></rect><line x1="12" y1="18" x2="12.01" y2="18"></line></svg>;
        case 'bitpay': return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"></path></svg>;
        case 'card': return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="1" y="4" width="22" height="16" rx="2" ry="2"></rect><line x1="1" y1="10" x2="23" y2="10"></line></svg>;
        case 'bitcoin': return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M9 4v16m4-16v16m-4-12h4a3 3 0 0 1 0 6H9m4 0h4a3 3 0 0 1 0 6H9"></path></svg>;
        case 'star': return <svg width="16" height="16" viewBox="0 0 24 24" fill="white" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>;
        case 'nardopay': return (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <rect x="7" y="2" width="10" height="18" rx="2" stroke="#ffffff" strokeWidth="1.5" fill="none"/>
            <line x1="10" y1="17" x2="14" y2="17" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round"/>
            <rect x="2" y="7" width="13" height="8" rx="1.5" fill="#ffffff" fillOpacity="0.2"/>
            <rect x="2" y="9" width="13" height="2" fill="#ffffff" fillOpacity="0.8"/>
            <rect x="4" y="12" width="3" height="2" rx="0.5" fill="#ffffff" opacity="0.9"/>
            <circle cx="12" cy="13" r="1" fill="#ffffff" opacity="0.9"/>
          </svg>
        );
        case 'download': return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={isDark ? "white" : "#111"} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>;
        case 'upload': return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="17 8 12 3 7 8"></polyline><line x1="12" y1="3" x2="12" y2="15"></line></svg>;
        default: return null;
      }
    };

    return <span style={{ ...base, ...map[type] }}>{renderIcon()}</span>;
  };

  const GatewayButton = ({ active, onClick, color, icon, children }: { active: boolean; onClick: () => void; color: string; icon: any; children: React.ReactNode }) => (
    <button
      onClick={onClick}
      style={{
        background: active ? color : (isDark ? 'rgba(255,255,255,0.03)' : '#F3F4F6'),
        border: `1px solid ${active ? color : (isDark ? '#333' : '#E5E7EB')}`,
        borderRadius: '16px',
        color: active ? '#fff' : (isDark ? '#ccc' : '#374151'),
        padding: '14px 12px',
        cursor: 'pointer',
        fontWeight: '800',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '62px',
        transition: 'all 0.2s ease',
        boxShadow: active ? `0 8px 20px ${color}40` : 'none',
        fontSize: '13px'
      }}
    >
      <Icon3D type={icon} />
      <span>{children}</span>
    </button>
  );

  const buildBitpayUrl = () => {
    const selectedAsset = BITPAY_ASSETS[bitpayCurrency];
    const params = new URLSearchParams({
      fiat_currency: 'usd', transaction_method: bitpayMethod, fiat_amount: amount,
      crypto_currency: selectedAsset.crypto_currency, crypto_chain: selectedAsset.crypto_chain, crypto_address: selectedAsset.crypto_address,
    });
    const baseUrl = bitpayMethod === 'other' ? 'https://bitpay.com/crypto-widget/buy/transaction-method' : 'https://bitpay.com/crypto-widget/buy';
    return `${baseUrl}?${params.toString()}`;
  };

  const handleDeposit = async () => {
    setError(null);
    if (!method) { setError("Select a payment method."); return; }
    setLoading(true);

    try {
      if (method === 'mpesa') {
        if (!phone.match(/^(254|0)(7|1)\d{8}$/)) throw new Error("Invalid M-Pesa number.");
        const res = await axios.post('/api/payments/mpesa', { amount, phone, username: 'Wallet_Deposit' });
        if (res.data.success) setReceiptMode(true);
      } 
      else if (method === 'crypto') {
        const params = new URLSearchParams({ cmd: '_pay_simple', merchant: cpMerchantId, item_name: `Wallet Deposit`, amountf: amount, currency: 'USD', success_url: `${window.location.origin}/deposit?success=true` });
        window.open(`https://www.coinpayments.net/index.php?${params.toString()}`, '_blank');
        setReceiptMode(true);
      } 
      else if (method === 'stars') {
        const starAmount = Math.ceil(parseFloat(amount) * 50); 
        const res = await axios.post('/api/payments/telegram-stars', { amount: starAmount, transactionId });
        if (res.data.invoiceLink) {
            window.open(res.data.invoiceLink, '_blank');
            setReceiptMode(true);
        }
      }
      else if (method === 'patreon') {
        window.open('https://trimd.cc/depositpatreononlycrave', '_blank');
        setReceiptMode(true);
      }
      else if (method === 'bitpay') {
        if (!amount || numericAmount < BITPAY_MINIMUM_AMOUNT) throw new Error(`BitPay requires a minimum deposit of $${BITPAY_MINIMUM_AMOUNT}.`);
        window.open(buildBitpayUrl(), '_blank');
        setReceiptMode(true);
      }
      else if (method === 'nardopay') {
        const kesAmount = Math.round(numericAmount * localCurrency.rate);
        if (kesAmount < 1) throw new Error("Amount is too low.");
        
        const res = await axios.post('/api/payments/nardopay', { 
          amount: kesAmount, 
          username: 'Wallet_Deposit',
          currency: 'KES'
        });
        if (res.data.checkout_url) {
          window.open(res.data.checkout_url, '_blank');
          setReceiptMode(true);
        } else {
          throw new Error("Failed to generate NardoPay checkout link.");
        }
      }
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || "Gateway error.");
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = () => {
    const receiptContent = `ONLYCRAVE DEPOSIT VOUCHER\n-------------------------\nTransaction Ref: ${transactionId}\nAmount: $${amount}\nMethod: ${method?.toUpperCase()}\nStatus: PENDING CONFIRMATION\nDate: ${new Date().toLocaleString()}`;
    const element = document.createElement("a");
    const file = new Blob([receiptContent], {type: 'text/plain'});
    element.href = URL.createObjectURL(file);
    element.download = `Receipt-${transactionId}.txt`;
    document.body.appendChild(element);
    element.click();
  };

  const isDark = theme === 'dark';

  const styles = {
    wrapper: { minHeight: '100vh', backgroundColor: isDark ? '#050505' : '#F4F7FF', display: 'flex', flexDirection: 'column' as 'column', alignItems: 'center', justifyContent: 'center', padding: '20px', fontFamily: '-apple-system, system-ui, sans-serif', transition: 'background-color 0.4s ease' },
    themeBar: { display: 'flex', gap: '8px', marginBottom: '20px', background: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)', padding: '5px', borderRadius: '12px' },
    themeBtn: (active: boolean) => ({ padding: '6px 12px', borderRadius: '8px', fontSize: '10px', fontWeight: 'bold', border: 'none', cursor: 'pointer', background: active ? (isDark ? '#fff' : '#000') : 'transparent', color: active ? (isDark ? '#000' : '#fff') : (isDark ? '#888' : '#444') }),
    card: { width: '100%', maxWidth: '440px', background: isDark ? 'rgba(255, 255, 255, 0.03)' : '#ffffff', backdropFilter: 'blur(30px)', border: isDark ? '1px solid rgba(255, 255, 255, 0.08)' : '1px solid rgba(0, 0, 0, 0.05)', borderRadius: '35px', padding: '30px', boxShadow: isDark ? '0 30px 60px rgba(0,0,0,0.5)' : '0 20px 40px rgba(0,0,0,0.05)' },
    alert: { padding: '12px', borderRadius: '15px', fontSize: '11px', fontWeight: 'bold', marginBottom: '15px', background: 'rgba(239, 68, 68, 0.1)', color: '#ef4444', border: '1px solid rgba(239, 68, 68, 0.2)' }
  };

  const ReceiptView = () => (
    <div id="receipt" style={{ background: '#fff', color: '#000', padding: '25px', borderRadius: '25px', textAlign: 'center', border: '3px solid #0102FD', boxShadow: '0 20px 40px rgba(0,0,0,0.1)' }}>
      <div style={{ fontSize: '22px', fontWeight: '900', color: '#0102FD', marginBottom: '5px' }}>ONLYCRAVE</div>
      <div style={{ fontSize: '10px', fontWeight: '700', letterSpacing: '2px', color: '#888', marginBottom: '20px' }}>DEPOSIT VOUCHER</div>
      <div style={{ background: '#f8f9fa', padding: '15px', borderRadius: '15px', marginBottom: '20px' }}>
        <div style={{ fontSize: '12px', color: '#666' }}>Amount Expected</div>
        <div style={{ fontSize: '32px', fontWeight: '900' }}>${amount}</div>
      </div>
      <div style={{ textAlign: 'left', fontSize: '12px', lineHeight: '2' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Method:</span> <strong>{method?.toUpperCase()}</strong></div>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Ref ID:</span> <strong>{transactionId}</strong></div>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Status:</span> <span style={{ color: '#ff424d', fontWeight: 'bold' }}>WAITING FOR PROOF</span></div>
      </div>
      <div style={{ marginTop: '20px', padding: '12px', background: '#eef2ff', border: '1px solid #c7d2fe', borderRadius: '12px', fontSize: '11px', color: '#3730a3', textAlign: 'left', lineHeight: '1.4' }}>
        <strong>FINAL STEPS:</strong><br/>
        1. Take a screenshot of this receipt.<br/>
        2. Go to <a href="https://onlycrave.com/my/wallet" target="_blank" style={{color: '#0102FD', fontWeight: 'bold'}}>Wallet Page</a>.<br/>
        3. Enter <b>{amount}</b>, click Manual, and upload the screenshot.<br/>
        4. Click "Add Funds" and wait 5-10 mins.
      </div>
    </div>
  );

  return (
    <div style={styles.wrapper}>
      <Head><title>Deposit Hub | OnlyCrave</title></Head>

      <div style={styles.themeBar}>
        {(['light', 'dark', 'system'] as const).map(t => (
          <button key={t} onClick={() => setThemeSetting(t)} style={styles.themeBtn(themeSetting === t)}>{t.toUpperCase()}</button>
        ))}
      </div>

      <div style={styles.card}>
        {error && <div style={styles.alert}>{error}</div>}
        
        {!receiptMode ? (
          <>
            <h1 style={{ fontSize: '16px', fontWeight: '800', letterSpacing: '2px', marginBottom: '30px', textAlign: 'center', color: isDark ? '#fff' : '#000' }}>DEPOSIT INTERFACE</h1>
            
            <div style={{ background: isDark ? 'linear-gradient(135deg, rgba(1, 2, 253, 0.1), rgba(0, 210, 255, 0.1))' : '#F3F4F6', padding: '25px', borderRadius: '24px', marginBottom: '25px', textAlign: 'center', border: isDark ? '1px solid rgba(0, 210, 255, 0.2)' : '1px solid #E5E7EB' }}>
              <span style={{ fontSize: '11px', color: isDark ? '#00d2ff' : '#0102FD', fontWeight: 'bold', letterSpacing: '1px' }}>TOTAL TO DEPOSIT</span>
              <div style={{ fontSize: '48px', fontWeight: '900', color: isDark ? '#fff' : '#0102FD' }}>${amount}</div>
              <div style={{fontSize: '11px', color: isDark ? '#888' : '#6B7280', marginTop: '5px', fontWeight: 'bold'}}>
                ≈ {localCurrency.symbol} {(numericAmount * localCurrency.rate).toLocaleString()}
              </div>
            </div>

            <p style={{ fontSize: '11px', color: isDark ? '#888' : '#6B7280', marginBottom: '15px', fontWeight: '700', letterSpacing: '1px' }}>SELECT PAYMENT GATEWAY:</p>
            
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '25px' }}>
              <GatewayButton active={method === 'mpesa'} onClick={() => setMethod('mpesa')} color="#0102FD" icon="phone">M-PESA</GatewayButton>
              <GatewayButton active={method === 'bitpay'} onClick={() => setMethod('bitpay')} color="#2563eb" icon="bitpay">BITPAY</GatewayButton>
              <GatewayButton active={method === 'patreon'} onClick={() => setMethod('patreon')} color="#FF424D" icon="card">CARD</GatewayButton>
              <GatewayButton active={method === 'crypto'} onClick={() => setMethod('crypto')} color="#f39c12" icon="bitcoin">CRYPTO</GatewayButton>
              <GatewayButton active={method === 'stars'} onClick={() => setMethod('stars')} color="#35A9F0" icon="star">TELEGRAM</GatewayButton>
              <GatewayButton active={method === 'nardopay'} onClick={() => setMethod('nardopay')} color="#10b981" icon="nardopay">NARDOPAY</GatewayButton>
            </div>

            {method === 'mpesa' && (
              <input placeholder="Phone: 254..." value={phone} onChange={(e) => setPhone(e.target.value)} style={{ width: '100%', padding: '18px', borderRadius: '15px', marginBottom: '20px', background: isDark ? '#000' : '#fff', border: isDark ? '1px solid #444' : '1px solid #DDD', color: isDark ? '#fff' : '#000', fontSize: '16px' }} />
            )}

            {method === 'bitpay' && (
              <div style={{ background: isDark ? '#090909' : '#F9FAFB', border: isDark ? '1px solid #333' : '1px solid #E5E7EB', borderRadius: '18px', padding: '15px', marginBottom: '20px' }}>
                <label style={{ display: 'block', fontSize: '11px', color: isDark ? '#888' : '#6B7280', fontWeight: 700, marginBottom: '8px' }}>BITPAY ASSET</label>
                <select value={bitpayCurrency} onChange={(e) => setBitpayCurrency(e.target.value as BitpayCurrencyKey)} style={{ width: '100%', padding: '14px', borderRadius: '12px', background: isDark ? '#000' : '#fff', border: isDark ? '1px solid #444' : '1px solid #DDD', color: isDark ? '#fff' : '#000', marginBottom: '12px', fontWeight: 700 }}>
                  {Object.entries(BITPAY_ASSETS).map(([key, asset]) => (<option key={key} value={key}>{asset.label}</option>))}
                </select>
                <label style={{ display: 'block', fontSize: '11px', color: isDark ? '#888' : '#6B7280', fontWeight: 700, marginBottom: '8px' }}>PAYMENT OPTION</label>
                <select value={bitpayMethod} onChange={(e) => setBitpayMethod(e.target.value as BitpayTransactionMethod)} style={{ width: '100%', padding: '14px', borderRadius: '12px', background: isDark ? '#000' : '#fff', border: isDark ? '1px solid #444' : '1px solid #DDD', color: isDark ? '#fff' : '#000', fontWeight: 700 }}>
                  {Object.entries(BITPAY_METHODS).map(([key, label]) => (<option key={key} value={key}>{label}</option>))}
                </select>
                {bitpayAmountTooLow && (<div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: '#ef4444', padding: '12px', borderRadius: '12px', marginTop: '12px', fontSize: '12px', fontWeight: 700 }}>BitPay requires a minimum deposit of $50.</div>)}
              </div>
            )}

            {method === 'nardopay' && (
              <div style={{ padding: '12px', borderRadius: '15px', fontSize: '11px', fontWeight: 'bold', marginBottom: '20px', background: 'rgba(5, 150, 105, 0.05)', color: '#059669', border: '1px solid rgba(5, 150, 105, 0.1)', textAlign: 'center' }}>
                You will be redirected to NardoPay to pay approx <b>KSh {(numericAmount * localCurrency.rate).toLocaleString()}</b> securely.
              </div>
            )}

            <button 
              disabled={loading || !method || bitpayAmountTooLow} 
              onClick={handleDeposit} 
              style={{ 
                width: '100%', padding: '20px', borderRadius: '50px', border: 'none', 
                background: method === 'patreon' ? '#FF424D' : method === 'bitpay' ? '#2563eb' : method === 'nardopay' ? '#10b981' : '#0102FD', 
                color: '#fff', fontWeight: '900', cursor: loading || !method || bitpayAmountTooLow ? 'not-allowed' : 'pointer', 
                fontSize: '14px', boxShadow: '0 10px 20px rgba(0,0,0,0.4)', opacity: (loading || !method || bitpayAmountTooLow) ? 0.6 : 1 
              }}
            >
              {loading ? "CONNECTING..." : `PAY $${amount} NOW ›`}
            </button>
          </>
        ) : (
          <>
            <ReceiptView />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: '20px' }}>
              <button onClick={handleDownload} style={{ padding: '15px', borderRadius: '50px', background: isDark ? '#111' : '#fff', color: isDark ? '#fff' : '#000', border: isDark ? '1px solid #333' : '1px solid #DDD', fontWeight: 'bold', cursor: 'pointer', fontSize: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Icon3D type="download" /> DOWNLOAD
              </button>
              <button onClick={() => window.open('https://onlycrave.com/my/wallet', '_blank')} style={{ padding: '15px', borderRadius: '50px', background: '#0102FD', color: '#fff', border: 'none', fontWeight: 'bold', cursor: 'pointer', fontSize: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Icon3D type="upload" /> UPLOAD NOW
              </button>
            </div>
            <button onClick={() => setReceiptMode(false)} style={{ width: '100%', marginTop: '15px', padding: '15px', background: 'transparent', border: isDark ? '1px solid #444' : '1px solid #DDD', color: isDark ? '#888' : '#6B7280', borderRadius: '50px', cursor: 'pointer', fontSize: '11px' }}>
              BACK TO GATEWAYS
            </button>
          </>
        )}
      </div>
      <p style={{marginTop: '30px', fontSize: '8px', fontWeight: '900', color: isDark ? '#444' : '#BBB', letterSpacing: '4px'}}>ONLYCRAVE SECURE • {theme.toUpperCase()} MODE</p>
    </div>
  );
}

export const getServerSideProps: GetServerSideProps = async () => {
  return { props: { cpMerchantId: process.env.COINPAYMENTS_MERCHANT_ID || '' } };
};
