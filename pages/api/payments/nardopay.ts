import type { NextApiRequest, NextApiResponse } from 'next';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  // 1. Only allow POST requests
  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  const { amount, username } = req.body;

  // 2. Validate incoming data
  if (!amount || !username) {
    return res.status(400).json({ message: 'Amount and username are required' });
  }

  // 3. Securely retrieve the API key from the server environment
  const apiKey = process.env.NARDOPAY_API_KEY;
  if (!apiKey) {
    console.error('NardoPay API key is missing from environment variables');
    return res.status(500).json({ message: 'Payment gateway configuration error' });
  }

  try {
    // 4. Call NardoPay's exact Supabase Edge Function endpoint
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
        amount_mode: 'fixed', // Explicitly required by docs for fixed prices
        currency: 'USD',
        description: `Support tip for @${username}`,
        metadata: {
          username,
          type: 'tip',
        },
      }),
    });

    const data = await response.json();

    // 5. Handle API errors gracefully
    if (!response.ok) {
      throw new Error(data.message || 'Failed to create NardoPay payment link');
    }

    // 6. NardoPay returns the checkout URL specifically as `url`
    const checkoutUrl = data.url;
    
    if (!checkoutUrl) {
      throw new Error('No checkout URL returned from NardoPay');
    }

    // 7. Send the URL back to the frontend
    res.status(200).json({ success: true, checkout_url: checkoutUrl });
  } catch (error: any) {
    console.error('NardoPay API Error:', error);
    res.status(500).json({ message: error.message || 'Transaction failed' });
  }
}
