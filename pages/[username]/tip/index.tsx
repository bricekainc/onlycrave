import type { NextApiRequest, NextApiResponse } from 'next';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  const { amount, username } = req.body;

  if (!amount || !username) {
    return res.status(400).json({ message: 'Amount and username are required' });
  }

  const apiKey = process.env.NARDOPAY_API_KEY;
  if (!apiKey) {
    console.error('NardoPay API key is missing');
    return res.status(500).json({ message: 'Payment gateway configuration error' });
  }

  try {
    // Note: Verify the exact endpoint URL from your NardoPay dashboard/docs. 
    // The standard pattern is https://api.nardopay.com/v1/links or similar.
    const response = await fetch('https://api.nardopay.com/v1/links', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        link_type: 'payment',
        description: `Tip for @${username}`,
        amount: Number(amount),
        currency: 'USD',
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

    // Adjust 'checkout_url', 'url', or 'link' based on the exact field name NardoPay returns
    const checkoutUrl = data.checkout_url || data.url || data.link;
    
    if (!checkoutUrl) {
      throw new Error('No checkout URL returned from NardoPay');
    }

    res.status(200).json({ success: true, checkout_url: checkoutUrl });
  } catch (error: any) {
    console.error('NardoPay API Error:', error);
    res.status(500).json({ message: error.message || 'Transaction failed' });
  }
}
