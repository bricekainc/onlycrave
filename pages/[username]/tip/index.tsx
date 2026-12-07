"use client";

import { useRouter, useParams } from 'next/navigation';
import { useState, useEffect } from 'react';
import axios from 'axios';

type PaymentMethod = 'mpesa' | 'crypto' | 'paypal' | 'gpay' | 'bitpay' | 'nardopay' | null;
type BitpayCurrencyKey = 'btc' | 'ton' | 'usdt_trc20' | 'usdt_erc20';
type BitpayTransactionMethod = 'bank_transfer' | 'debit_card' | 'credit_card' | 'paypal' | 'other';

const BITPAY_MINIMUM_AMOUNT = 50;

const BITPAY_ASSETS: Record<BitpayCurrencyKey, { label: string; crypto_currency: string; crypto_chain: string; crypto_address: string }> = {
  btc: { label: 'BTC', crypto_currency: 'btc', crypto_chain: 'btc', crypto_address: '1MaiRgdYHRFChiTm2aRCm1LDn9iAjSbiTi' },
  ton: { label: 'TON', crypto_currency: 'ton', crypto_chain: 'ton', crypto_address: 'UQAEqcYmBcyKQmGHYJdckUOgeerIB6FOrcAli4fq47eLkYPx' },
  usdt_trc20: { label: 'USDT TRC20', crypto_currency: 'usdt', crypto_chain: 'trx', crypto_address: 'TFmk9jML8GMy2Wau3EfYJdo2YcKeuYncgD' },
  usdt_erc20: { label: 'USDT ERC20', crypto_currency: 'usdt', crypto_chain: 'eth', crypto_address: '0xe42a3721d20da6e73f4f9457396dca98a0b30d43' },
};

const BITPAY_METHODS: Record<BitpayTransactionMethod, string> = {
  bank_transfer: 'Bank Transfer', debit_card: 'Debit Card', credit_card: 'Credit Card', paypal: 'PayPal', other: 'Mobile Money / Other',
};

export default function TipPage() {
  const router = useRouter();
  const params = useParams();
  const username = (params?.username as string) || 'user';
  
  // In App Router, use NEXT_PUBLIC_ prefix to read env vars on the client
  const cpMerchantId = process.env.NEXT_PUBLIC_COINPAYMENTS_MERCHANT_ID || '';

  const [theme, setTheme] = useState<'light' | 'dark'>('dark');
  const [themeSetting, setThemeSetting] = useState<'light' | 'dark' | 'system'>('system');
  const [amount, setAmount] = useState<string>('10');
  const [localCurrency, setLocalCurrency] = useState({ code: 'KES', rate: 129.5, symbol: 'KSh' });
  const [method, setMethod] = useState<PaymentMethod>(null);
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bitpayCurrency, setBitpayCurrency] = useState<BitpayCurrencyKey>('btc');
  const [bitpayMethod, setBitpayMethod] = useState<BitpayTransactionMethod>('other');

  const numericAmount = Number(amount || '0');
  const bitpayAmountTooLow = method === 'bitpay' && numericAmount < BITPAY_MINIMUM_AMOUNT;

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const applyTheme = () => setTheme(themeSetting === 'system' ? (mediaQuery.matches ? 'dark' : 'light') : themeSetting);
    applyTheme();
    mediaQuery.addEventListener('change', applyTheme);
    return () => mediaQuery.removeEventListener('change', applyTheme);
  }, [themeSetting]);

  useEffect(() => {
    fetch('https://open.er-api.com/v6/latest/USD')
      .then((res) => res.json())
      .then((data) => { if (data.rates['KES']) setLocalCurrency((prev) => ({ ...prev, rate: data.rates['KES'] })); })
      .catch(() => console.error("Exchange fetch failed"));
  }, []);

  const buildBitpayUrl = () => {
    const selectedAsset = BITPAY_ASSETS[bitpayCurrency];
    const params = new URLSearchParams({
      fiat_currency: 'usd', transaction_method: bitpayMethod, fiat_amount: amount,
      crypto_currency: selectedAsset.crypto_currency, crypto_chain: selectedAsset.crypto_chain, crypto_address: selectedAsset.crypto_address,
    });
    const baseUrl = bitpayMethod === 'other' ? 'https://bitpay.com/crypto-widget/buy/transaction-method' : 'https://bitpay.com/crypto-widget/buy';
    return `${baseUrl}?${params.toString()}`;
  };

  const handleTip = async () => {
    setError(null);
    setShowSuccess(false);
    if (!method) { setError("Please select a payment method."); return; }
    setLoading(true);

    try {
      if (method === 'mpesa') {
        if (!phone.match(/^(254|0)(7|1)\d{8}$/)) throw new Error("Invalid M-Pesa number.");
        const res = await axios.post('/api/payments/mpesa', { amount, phone, username });
        if (res.data.success) setShowSuccess(true);
      } else if (method === 'paypal') {
        const paypalEmail = process.env.NEXT_PUBLIC_PAYPAL_EMAIL || 'africka@mail.com';
        window.location.href = `https://www.paypal.com/cgi-bin/webscr?cmd=_donations&business=${paypalEmail}&item_name=Tip+for+${username}&amount=${amount}&currency_code=USD`;
      } else if (method === 'gpay') {
        throw new Error("Google Pay is currently in maintenance. Please use M-Pesa, PayPal, NardoPay or Crypto.");
      } else if (method === 'bitpay') {
        if (!amount || numericAmount < BITPAY_MINIMUM_AMOUNT) throw new Error(`BitPay requires a minimum tip of $${BITPAY_MINIMUM_AMOUNT}.`);
        window.location.href = buildBitpayUrl();
      } else if (method === 'nardopay') {
        const res = await axios.post('/api/payments/nardopay', { amount, username });
        if (res.data.checkout_url) window.location.href = res.data.checkout_url;
        else throw new Error("Failed to generate NardoPay checkout link.");
      } else {
        const params = new URLSearchParams({
          cmd: '_pay_simple', merchant: cpMerchantId, item_name: `Tip for @${username}`,
          amountf: amount, currency: 'USD', success_url: `${window.location.origin}/${username}/tip?success=true`,
        });
        window.location.href = `https://www.coinpayments.net/index.php?${params.toString()}`;
      }
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || "Transaction failed.");
    } finally {
      if (method === 'mpesa' || method === 'nardopay' || error) setLoading(false);
    }
  };

  const isDark = theme === 'dark';
  // ... (Keep your existing `styles` object and JSX return block exactly as they were) ...
  // Just ensure you remove `<Head>` from next/head as it's deprecated in App Router.
