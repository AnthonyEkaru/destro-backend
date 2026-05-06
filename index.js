const express = require('express');
const axios = require('axios');
const cors = require('cors');

const app = express();
app.use(express.json());
app.use(cors());

// ── CREDENTIALS ───────────────────────────────────────────────
const CONSUMER_KEY = 'NnqxEsnGYfqm0a9CLyreJITlkvlBeZvPCU2OMBA8U0PDr54A';
const CONSUMER_SECRET = '8sgAuAlWHM9jdDn4dSXllVG3pjpAHMGvJGgy0r7wvnwMYrbiUBpeZJYh1Fjc4mdq';
const SHORTCODE = '174379';
const PASSKEY = 'bfb279f9aa9bdbcf158e97dd71a467cd2e0c893059b10f78e6b72ada1ed2c919';
const CALLBACK_URL = 'https://destro-backend-production.up.railway.app/callback';

// ── GET ACCESS TOKEN ──────────────────────────────────────────
async function getAccessToken() {
  const auth = Buffer.from(`${CONSUMER_KEY}:${CONSUMER_SECRET}`).toString('base64');
  const response = await axios.get(
    'https://sandbox.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials',
    { headers: { Authorization: `Basic ${auth}` } }
  );
  return response.data.access_token;
}

// ── STK PUSH ──────────────────────────────────────────────────
app.post('/topup', async (req, res) => {
  const { phone, amount } = req.body;

  if (!phone || !amount) {
    return res.status(400).json({ error: 'Phone and amount are required' });
  }

  try {
    const token = await getAccessToken();
    const timestamp = new Date().toISOString().replace(/[-:T.Z]/g, '').slice(0, 14);
    const password = Buffer.from(`${SHORTCODE}${PASSKEY}${timestamp}`).toString('base64');

    // Format phone: 0712345678 → 254712345678
    let formattedPhone = phone.toString().replace(/\s/g, '');
    if (formattedPhone.startsWith('0')) {
      formattedPhone = '254' + formattedPhone.slice(1);
    }
    if (formattedPhone.startsWith('+')) {
      formattedPhone = formattedPhone.slice(1);
    }

    const response = await axios.post(
      'https://sandbox.safaricom.co.ke/mpesa/stkpush/v1/processrequest',
      {
        BusinessShortCode: SHORTCODE,
        Password: password,
        Timestamp: timestamp,
        TransactionType: 'CustomerPayBillOnline',
        Amount: amount,
        PartyA: formattedPhone,
        PartyB: SHORTCODE,
        PhoneNumber: formattedPhone,
        CallBackURL: CALLBACK_URL,
        AccountReference: 'DestroGamers',
        TransactionDesc: 'Top Up DC Coins',
      },
      { headers: { Authorization: `Bearer ${token}` } }
    );

    res.json({ success: true, data: response.data });

  } catch (error) {
    console.error('STK Push error:', error.response?.data || error.message);
    res.status(500).json({ error: 'STK Push failed', details: error.response?.data });
  }
});

// ── CALLBACK (M-Pesa sends result here) ──────────────────────
app.post('/callback', (req, res) => {
  const body = req.body;
  console.log('M-Pesa Callback:', JSON.stringify(body, null, 2));

  const resultCode = body?.Body?.stkCallback?.ResultCode;
  if (resultCode === 0) {
    console.log('✅ Payment successful!');
  } else {
    console.log('❌ Payment failed:', body?.Body?.stkCallback?.ResultDesc);
  }

  res.json({ ResultCode: 0, ResultDesc: 'Success' });
});

// ── HEALTH CHECK ──────────────────────────────────────────────
app.get('/', (req, res) => {
  res.json({ status: '🟢 DestroGamers Backend Running', version: '1.0.0' });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🚀 DestroGamers backend running on port ${PORT}`);
});