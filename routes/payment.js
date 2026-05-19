const router = require('express').Router();
const crypto = require('crypto');
const { User } = require('../models/User'); // Adjust path to your User model if needed

// Helper function to generate Payfast Signature securely
function generatePayfastSignature(data) {
  let paramString = '';
  for (const key in data) {
    if (data[key]) {
      paramString += `${key}=${encodeURIComponent(data[key].toString().trim()).replace(/%20/g, '+')}&`;
    }
  }
  paramString = paramString.slice(0, -1);

  const passphrase = process.env.PAYFAST_PASSPHRASE;
  if (passphrase && passphrase.trim() !== '') {
    paramString += `&passphrase=${encodeURIComponent(passphrase.trim()).replace(/%20/g, '+')}`;
  }

  return crypto.createHash('md5').update(paramString).digest('hex');
}

// 1. ROUTE: GENERATE CHECKOUT URL (Triggered when user clicks "Subscribe")
router.post('/checkout', async (req, res) => {
  try {
    const { userId } = req.body;
    
    const baseData = {
      merchant_id: process.env.PAYFAST_MERCHANT_ID || '11710569',
      merchant_key: process.env.PAYFAST_MERCHANT_KEY || '43aghp3pgq1a7',
      return_url: 'http://localhost:5173/dashboard',
      cancel_url: 'http://localhost:5173/billing',
      notify_url: 'https://your-live-domain.com', // Payfast needs a live URL for ITN callbacks
      name_first: 'NovaCRM',
      name_last: 'Subscriber',
      email_address: 'billing@novacrm.com',
      m_payment_id: userId, // Store the User's ID here so we know who paid
      amount: '50.00', // Flat subscription fee of 50 Rand
      item_name: 'NovaCRM Monthly Premium Subscription',
      subscription_type: '1', // Tells Payfast this is a recurring subscription
      billing_cycle: '3',     // Monthly billing cycle rule
      frequency: '3'          // Once a month frequency rule
    };

    const signature = generatePayfastSignature(baseData);
    
    // Construct sandbox or live submission URL dynamically based on your credentials
    const payfastUrl = `https://payfast.io`; 
    // Note: Swap to 'https://payfast.io' when going completely live with real money

    res.json({ url: payfastUrl, paymentData: { ...baseData, signature } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 2. ROUTE: PAYFAST ITN WEBHOOK (Payfast talks to this secretly to activate the account)
router.post('/payfast-itn', async (req, res) => {
  try {
    // Payfast sends order details inside req.body
    const { m_payment_id, payment_status } = req.body;

    if (payment_status === 'COMPLETE') {
      // Find the user by the ID we passed earlier and unlock their full account features
      await User.findByIdAndUpdate(m_payment_id, {
        isSubscribed: true,
        subscriptionStatus: 'active',
        subscriptionExpires: new Date(Date.now() + 31 * 24 * 60 * 60 * 1000) // Extends access for 31 days
      });
      return res.status(200).send('Subscription Activated Successfully');
    }
    
    res.status(200).send('Notification received but payment not complete');
  } catch (err) {
    res.status(500).send('Internal Process Error');
  }
});

module.exports = router;
