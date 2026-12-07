import type { NextApiRequest, NextApiResponse } from 'next';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  const { amount, username, currency = 'KES' } = req.body;

  if (!amount || !username) {
    return res.status(400).json({ message: 'Amount and username are required' });
  }

  const apiKey = process.env.NARDOPAY_API_KEY;
  if (!apiKey) {
    console.error('NardoPay API key is missing from environment variables');
    return res.status(500).json({ message: 'Payment gateway configuration error' });
  }

  try {
    const response = await fetch('https://mczqwqsvumfsneoknlep.supabase.co/functions/v1/create-payment-link-api', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        link_type: 'payment',
        product_name: `Tip for @${username}`,
        amount: Number(amount),
        amount_mode: 'fixed',
        currency: currency, // Now dynamically accepts 'KES' from the frontend
        description: `Support tip for @${username}`,
        metadata: {
          username,
          type: 'tip',
        },
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || 'Failed to create NardoPay payment link');
    }

    const checkoutUrl = data.url || data.checkout_url;
    
    if (!checkoutUrl) {
      throw new Error('No checkout URL returned from NardoPay');
    }

    res.status(200).json({ success: true, checkout_url: checkoutUrl });
  } catch (error: any) {
    console.error('NardoPay API Error:', error);
    res.status(500).json({ message: error.message || 'Transaction failed' });
  }
}
