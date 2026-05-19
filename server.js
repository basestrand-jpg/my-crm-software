const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const http = require('http');
const crypto = require('crypto');
const { Server } = require('socket.io');
require('dotenv').config();

const authRoutes = require('./routes/auth');
const customerRoutes = require('./routes/customers');

const app = express();
const server = http.createServer(app);

app.use(cors({ origin: "http://localhost:5173", credentials: true }));
app.use(express.json());

const io = new Server(server, {
  cors: { origin: "http://localhost:5173", methods: ["GET", "POST"] }
});

const ChatSchema = new mongoose.Schema({
  companyGroup: String, sender: String, message: String, timestamp: { type: Date, default: Date.now }
});
const Chat = mongoose.models.Chat || mongoose.model('Chat', ChatSchema);

mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/novacrm')
  .then(() => console.log('MongoDB Hooked Up Successfully'))
  .catch(err => console.log('Database connection error.'));

app.use('/auth', authRoutes);
app.use('/customers', customerRoutes);

app.get('/api/chat/:companyGroup', async (req, res) => {
  try {
    const messages = await Chat.find({ companyGroup: req.params.companyGroup }).sort({ timestamp: 1 });
    res.json(messages);
  } catch (err) { res.status(500).json(err); }
});

// ================= FIXED AUTOMATED RECURRING PAYFAST CHECKOUT =================
app.post('/api/create-payfast-checkout', (req, res) => {
  const buyerEmail = req.body.email || 'info@28daydiet.co.za';
  const buyerId = req.body.userId || 'USER-' + Date.now();
  
  const payfastData = {
    merchant_id: process.env.PAYFAST_MERCHANT_ID || '11710569', 
    merchant_key: process.env.PAYFAST_MERCHANT_KEY || '43aghp3pgq1a7', 
    return_url: 'http://localhost:5173/dashboard?payment=success',
    cancel_url: 'http://localhost:5173/dashboard?payment=cancel',
    notify_url: 'http://localhost:5000/api/payfast-notify',
    name_first: 'CRM',
    name_last: 'Subscriber',
    email_address: buyerEmail.toString().trim(),
    m_payment_id: buyerId.toString().trim(),
    amount: '50.00', 
    item_name: 'NovaCRM Monthly Premium Subscription Plan',
    subscription_type: '1',  
    billing_cycle: '3',      
    frequency: '3',          
    cycles: '0'              
  };

  let pfParamString = '';
  Object.keys(payfastData).forEach((key) => {
    if (payfastData[key] !== '') {
      pfParamString += `${key}=${encodeURIComponent(payfastData[key].toString().trim()).replace(/%20/g, '+')}&`;
    }
  });
  pfParamString = pfParamString.slice(0, -1);

  const passphrase = process.env.PAYFAST_PASSPHRASE;
  if (passphrase && passphrase.trim() !== '') {
    pfParamString += `&passphrase=${encodeURIComponent(passphrase.trim()).replace(/%20/g, '+')}`;
  }

  const signature = crypto.createHash('md5').update(pfParamString).digest('hex');
  
  // FIXED TARGET ENDPOINT: Points to the testing sandbox processor to accept checkout variables safely
  const baseUrl = 'https://payfast.io';
  
  const finalCheckoutUrl = `${baseUrl}?${pfParamString}&signature=${signature}`;

  res.json({ url: finalCheckoutUrl });
});

app.post('/api/payfast-notify', async (req, res) => {
  res.status(200).send('Notification Handshake Logged Successfully');
});

io.on('connection', (socket) => {
  socket.on('join_company_room', (companyGroup) => { socket.join(companyGroup); });
  socket.on('send_group_message', async (data) => {
    try {
      await Chat.create(data);
      io.to(data.companyGroup).emit('receive_group_message', data);
    } catch (err) { console.error(err); }
  });
});

server.listen(5000, () => console.log('Master PayFast CRM Server active on port 5000'));
