import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { seedCounsellors, hiringPartners, preferredDegrees } from './data/seedData.js';
import { College } from './models/College.js';
import { Program } from './models/Program.js';
import { CounsellingLead } from './models/CounsellingLead.js';
import { UploadedFile } from './models/UploadedFile.js';
import { BookingPayment } from './models/BookingPayment.js';
import * as store from './data/storeManager.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json({ limit: '15mb' }));

let isMongoConnected = false;
const MONGODB_URI =
  process.env.MONGODB_URI ||
  (process.env.NODE_ENV === 'production' || process.env.VERCEL
    ? ''
    : 'mongodb://127.0.0.1:27017/apna_advantage');

// Initialize DB with graceful fallback
async function initDatabase() {
  if (!MONGODB_URI) {
    console.log('ℹ️ No MONGODB_URI configured. Running with persistent JSON store.');
    isMongoConnected = false;
    return;
  }
  try {
    await mongoose.connect(MONGODB_URI, {
      serverSelectionTimeoutMS: 2000
    });
    isMongoConnected = true;
    console.log('✅ Connected to MongoDB successfully.');

    // Sync seed data to MongoDB if collection is empty
    const count = await College.countDocuments();
    if (count === 0) {
      console.log('🌱 Seeding MongoDB from persistent store...');
      const currentStore = store.readStore();
      if (currentStore.colleges && currentStore.colleges.length > 0) {
        await College.insertMany(currentStore.colleges);
        await Program.insertMany(currentStore.programs);
        console.log('✅ MongoDB seeded successfully.');
      }
    }
  } catch (err) {
    console.warn('⚠️ MongoDB connection could not be established. Using high-performance JSON store on disk (persistent).');
    isMongoConnected = false;
  }
}

const dbInitPromise = initDatabase();

app.use(async (req, res, next) => {
  await dbInitPromise;
  next();
});

// ==================== SYSTEM & STATS ====================

// GET /api/health
app.get('/api/health', (req, res) => {
  const stats = store.getStats();
  res.json({
    status: 'online',
    appName: 'Unity Full-Stack Portal & Admin Suite',
    mongoConnected: isMongoConnected,
    storageEngine: isMongoConnected ? 'MongoDB + Persistent JSON Store' : 'Persistent File JSON Store',
    totalColleges: stats.totalColleges,
    totalPrograms: stats.totalPrograms,
    totalLeads: stats.totalLeads,
    timestamp: new Date().toISOString()
  });
});

// GET /api/admin/stats
app.get('/api/admin/stats', (req, res) => {
  try {
    const stats = store.getStats();
    res.json({ success: true, stats, mongoConnected: isMongoConnected });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/admin/reset-seed
app.post('/api/admin/reset-seed', (req, res) => {
  try {
    const fresh = store.resetToSeed();
    res.json({
      success: true,
      message: 'Store has been reset to default initial colleges and programs.',
      stats: {
        totalColleges: fresh.colleges.length,
        totalPrograms: fresh.programs.length
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ==================== COLLEGES API ====================

// GET /api/colleges (List with search, category, and stream filtering)
app.get('/api/colleges', async (req, res) => {
  try {
    const { category, search, stream } = req.query;

    if (isMongoConnected) {
      let query = {};
      if (category && category !== 'All') query.categoryTags = category;
      if (stream && stream !== 'All') query.programs = stream.toUpperCase();
      if (search) {
        query.$or = [
          { name: { $regex: search, $options: 'i' } },
          { shortName: { $regex: search, $options: 'i' } },
          { location: { $regex: search, $options: 'i' } }
        ];
      }
      const colleges = await College.find(query);
      if (colleges.length > 0) {
        return res.json({ success: true, count: colleges.length, data: colleges });
      }
    }

    const colleges = store.getColleges({ category, stream, search });
    res.json({ success: true, count: colleges.length, data: colleges });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/colleges/:idOrSlug
app.get('/api/colleges/:idOrSlug', async (req, res) => {
  try {
    const { idOrSlug } = req.params;

    if (isMongoConnected) {
      const col = await College.findOne({
        $or: [{ slug: idOrSlug }, { _id: mongoose.Types.ObjectId.isValid(idOrSlug) ? idOrSlug : null }]
      });
      if (col) return res.json({ success: true, data: col });
    }

    const college = store.getCollegeByIdOrSlug(idOrSlug);
    if (!college) {
      return res.status(404).json({ success: false, message: 'College not found.' });
    }
    res.json({ success: true, data: college });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/colleges (Create new college from Admin Panel)
app.post('/api/colleges', async (req, res) => {
  try {
    const { name } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'College name is required.' });
    }

    const newCollege = store.addCollege(req.body);

    if (isMongoConnected) {
      try {
        const { _id, ...mongoCollege } = newCollege;
        await College.create(mongoCollege);
      } catch (mErr) {
        console.warn('Could not sync college to Mongo:', mErr.message);
      }
    }

    res.status(201).json({
      success: true,
      message: `College "${newCollege.name}" has been created successfully!`,
      data: newCollege
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// PUT /api/colleges/:idOrSlug (Update college from Admin Panel)
app.put('/api/colleges/:idOrSlug', async (req, res) => {
  try {
    const { idOrSlug } = req.params;
    const updated = store.updateCollege(idOrSlug, req.body);
    if (!updated) {
      return res.status(404).json({ success: false, message: 'College not found to update.' });
    }

    if (isMongoConnected) {
      try {
        await College.findOneAndUpdate(
          { $or: [{ slug: idOrSlug }, { _id: mongoose.Types.ObjectId.isValid(idOrSlug) ? idOrSlug : null }] },
          { $set: updated },
          { new: true }
        );
      } catch (mErr) {
        console.warn('Could not sync college update to Mongo:', mErr.message);
      }
    }

    res.json({
      success: true,
      message: `College "${updated.name}" updated successfully!`,
      data: updated
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// DELETE /api/colleges/:idOrSlug (Delete college from Admin Panel)
app.delete('/api/colleges/:idOrSlug', async (req, res) => {
  try {
    const { idOrSlug } = req.params;
    const { deletePrograms } = req.query;
    const ok = store.deleteCollege(idOrSlug, deletePrograms !== 'false');
    if (!ok) {
      return res.status(404).json({ success: false, message: 'College not found to delete.' });
    }

    if (isMongoConnected) {
      try {
        await College.findOneAndDelete({
          $or: [{ slug: idOrSlug }, { _id: mongoose.Types.ObjectId.isValid(idOrSlug) ? idOrSlug : null }]
        });
      } catch (mErr) {
        console.warn('Could not sync delete college to Mongo:', mErr.message);
      }
    }

    res.json({
      success: true,
      message: 'College and associated programs deleted successfully.'
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ==================== PROGRAMS / COURSES API ====================

// GET /api/programs (List with search, degree level, and stream filtering)
app.get('/api/programs', async (req, res) => {
  try {
    const { level, stream, search, collegeSlug } = req.query;

    if (isMongoConnected) {
      let query = {};
      if (level && level !== 'All') query.degreeLevel = level;
      if (stream && stream !== 'All') query.stream = stream.toUpperCase();
      if (collegeSlug) query.collegeSlug = collegeSlug;
      if (search) {
        query.$or = [
          { name: { $regex: search, $options: 'i' } },
          { stream: { $regex: search, $options: 'i' } },
          { collegeName: { $regex: search, $options: 'i' } }
        ];
      }
      const progs = await Program.find(query);
      if (progs.length > 0) {
        return res.json({ success: true, count: progs.length, data: progs });
      }
    }

    const programs = store.getPrograms({ level, stream, search, collegeSlug });
    res.json({ success: true, count: programs.length, data: programs });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/programs/:id
app.get('/api/programs/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const prog = store.getProgramById(id);
    if (!prog) return res.status(404).json({ success: false, message: 'Course/Program not found.' });
    res.json({ success: true, data: prog });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/programs (Create new course from Admin Panel)
app.post('/api/programs', async (req, res) => {
  try {
    const { name, stream, degreeLevel, collegeName } = req.body;
    if (!stream || !degreeLevel) {
      return res.status(400).json({ success: false, message: 'Stream and degreeLevel are required.' });
    }

    const newProg = store.addProgram(req.body);

    if (isMongoConnected) {
      try {
        const { _id, ...mongoProg } = newProg;
        await Program.create(mongoProg);
      } catch (mErr) {
        console.warn('Could not sync program to Mongo:', mErr.message);
      }
    }

    res.status(201).json({
      success: true,
      message: `Course "${newProg.name}" created successfully!`,
      data: newProg
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// PUT /api/programs/:id (Update course from Admin Panel)
app.put('/api/programs/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const updated = store.updateProgram(id, req.body);
    if (!updated) {
      return res.status(404).json({ success: false, message: 'Course not found to update.' });
    }

    if (isMongoConnected) {
      try {
        await Program.findByIdAndUpdate(id, { $set: updated }, { new: true });
      } catch (mErr) {
        console.warn('Could not sync program update to Mongo:', mErr.message);
      }
    }

    res.json({
      success: true,
      message: `Course "${updated.name}" updated successfully!`,
      data: updated
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// DELETE /api/programs/:id (Delete course from Admin Panel)
app.delete('/api/programs/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const ok = store.deleteProgram(id);
    if (!ok) {
      return res.status(404).json({ success: false, message: 'Course not found to delete.' });
    }

    if (isMongoConnected) {
      try {
        await Program.findByIdAndDelete(id);
      } catch (mErr) {
        console.warn('Could not sync delete program to Mongo:', mErr.message);
      }
    }

    res.json({ success: true, message: 'Course deleted successfully.' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ==================== FILE UPLOAD & SERVING (COLLEGE PICS & BROCHURES) ====================

// POST /api/upload (Admin Panel uploads college pic / logo / brochure PDF)
app.post('/api/upload', async (req, res) => {
  try {
    const { fileName, mimeType, dataBase64, category } = req.body;
    if (!dataBase64) {
      return res.status(400).json({ success: false, message: 'No file data provided.' });
    }

    const allowedImage = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml'];
    const allowedDoc = ['application/pdf'];
    if (mimeType && !allowedImage.includes(mimeType) && !allowedDoc.includes(mimeType)) {
      return res.status(400).json({
        success: false,
        message: 'Only JPG, PNG, WEBP, SVG images or PDF brochures are supported.'
      });
    }

    const saved = store.saveFile({
      fileName: fileName || (mimeType === 'application/pdf' ? 'brochure.pdf' : 'image.png'),
      mimeType: mimeType || 'application/octet-stream',
      dataBase64,
      category: category || (mimeType === 'application/pdf' ? 'brochure' : 'image')
    });

    if (isMongoConnected) {
      try {
        const cleanBase64 = dataBase64.includes(',') ? dataBase64.split(',')[1] : dataBase64;
        await UploadedFile.create({
          _id: saved._id,
          fileName: saved.fileName,
          mimeType: saved.mimeType,
          size: saved.size,
          category: saved.category,
          dataBase64: cleanBase64
        });
      } catch (mErr) {
        console.warn('Could not sync uploaded file to Mongo:', mErr.message);
      }
    }

    res.status(201).json({
      success: true,
      message: 'File uploaded successfully!',
      data: saved
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/files/:id (Serve uploaded college pics & brochures)
app.get('/api/files/:id', async (req, res) => {
  try {
    const { id } = req.params;
    let file = store.getFileById(id);

    if (!file && isMongoConnected) {
      file = await UploadedFile.findById(id).lean();
    }

    if (!file || !file.dataBase64) {
      return res.status(404).json({ success: false, message: 'File not found.' });
    }

    const buffer = Buffer.from(file.dataBase64, 'base64');
    res.setHeader('Content-Type', file.mimeType || 'application/octet-stream');
    res.setHeader('Content-Length', buffer.length);
    if (req.query.download === '1') {
      const safeName = (file.fileName || 'unity-file').replace(/[^a-zA-Z0-9._-]/g, '_');
      res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
    }
    res.send(buffer);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Build a clean, valid single-page PDF brochure when no custom PDF is uploaded
function buildBrochurePdfBuffer({ college, program, payment }) {
  const esc = (str) => String(str || '').replace(/[^\x20-\x7E]/g, ' ').replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  const lines = [
    'UNITY - OFFICIAL PROGRAM & UNIVERSITY BROCHURE',
    '====================================================',
    `University / College: ${college?.name || program?.collegeName || 'Unity Partner University'}`,
    `Location: ${college?.location || 'India (100% Online)'}`,
    `NAAC Accreditation: ${college?.naacGrade || 'A+'} | NIRF Rank: ${college?.nirfRank || 'Top Ranked'}`,
    `Course / Program: ${program?.name || (college?.programs || ['MBA', 'BBA', 'BCA', 'MCA']).join(', ')}`,
    `Fee Structure: ${program?.fee || college?.startingFee || 'Rs. 1,50,000'}`,
    `Duration & Mode: ${program?.duration || college?.duration || '2-3 Years'} | ${program?.mode || college?.mode || '100% Online'}`,
    `Approvals: ${(college?.approvals || ['UGC-DEB', 'AICTE']).join(', ')}`,
    '----------------------------------------------------',
    'UNITY VERIFIED PAYMENT RECEIPT',
    `Receipt No: ${payment.receiptNo}`,
    `Paid To: Unity | Amount Paid: Rs. ${payment.amount} (${payment.paymentMethod})`,
    `Student: ${payment.studentName} | Phone: ${payment.phone}`,
    `Date: ${new Date(payment.createdAt || Date.now()).toLocaleString('en-IN')}`,
    '====================================================',
    'Thank you for choosing Unity! Our counsellor will contact you shortly.'
  ];

  const textOps = ['BT', '/F1 12 Tf', '50 760 Td', '18 TL'];
  lines.forEach((line, idx) => {
    if (idx === 0) textOps.push(`(${esc(line)}) Tj`);
    else textOps.push(`T* (${esc(line)}) Tj`);
  });
  textOps.push('ET');
  const stream = textOps.join('\n');

  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${Buffer.byteLength(stream, 'utf8')} >>\nstream\n${stream}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n'
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }
  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return Buffer.from(pdf, 'utf8');
}

// ==================== ₹200 UNITY PAYMENT, BOOKING & BROCHURE GATE ====================

// POST /api/payments/unity-checkout
app.post('/api/payments/unity-checkout', async (req, res) => {
  try {
    const {
      studentName,
      name,
      fullName,
      phone,
      email,
      purpose,
      paymentMethod,
      collegeName,
      collegeSlug,
      programId,
      programName,
      stream
    } = req.body;

    const finalName = (studentName || name || fullName || '').trim();
    const finalPhone = (phone || '').trim();

    if (!finalName || !finalPhone) {
      return res.status(400).json({
        success: false,
        message: 'Student name and mobile number are required to pay ₹200 to Unity.'
      });
    }

    const allColleges = store.getColleges();
    const matchedCollege = allColleges.find(
      c => (collegeSlug && c.slug === collegeSlug) || (collegeName && c.name.toLowerCase() === collegeName.toLowerCase())
    );
    const matchedProgram = programId ? store.getProgramById(programId) : null;

    const resolvedCollegeName = matchedCollege?.name || matchedProgram?.collegeName || collegeName || 'Unity Partner University';
    const resolvedCollegeSlug = matchedCollege?.slug || matchedProgram?.collegeSlug || collegeSlug || store.slugify(resolvedCollegeName);
    const resolvedBrochureUrl = matchedProgram?.brochureUrl || matchedCollege?.brochureUrl || '';

    const payment = store.createPaymentBooking({
      purpose: purpose || 'college_booking',
      paymentMethod: paymentMethod || 'UPI',
      studentName: finalName,
      phone: finalPhone,
      email: email || `${finalPhone}@unity-student.com`,
      collegeName: resolvedCollegeName,
      collegeSlug: resolvedCollegeSlug,
      programId: matchedProgram?._id || programId || '',
      programName: matchedProgram?.name || programName || stream || '',
      brochureUrl: resolvedBrochureUrl
    });

    // Also record as a paid booking lead so it appears in Leads Management
    const leadPurposeLabel =
      payment.purpose === 'brochure_download'
        ? 'Brochure Download (₹200 Paid)'
        : payment.purpose === 'course_booking'
          ? 'Course Booking (₹200 Paid)'
          : payment.purpose === 'seat_booking'
            ? 'Seat Booking (₹200 Paid)'
            : 'College Booking (₹200 Paid)';

    const leadData = {
      name: finalName,
      email: payment.email,
      phone: finalPhone,
      preferredProgram: matchedProgram?.stream || stream || 'MBA',
      preferredCollege: resolvedCollegeName,
      notes: `${leadPurposeLabel} | Receipt: ${payment.receiptNo} | Method: ${payment.paymentMethod}`,
      status: 'Paid ₹200'
    };
    store.addLead(leadData);

    if (isMongoConnected) {
      try {
        const { _id, ...mongoPayment } = payment;
        await BookingPayment.create(mongoPayment);
        await CounsellingLead.create(leadData);
      } catch (mErr) {
        console.warn('Could not sync payment to Mongo:', mErr.message);
      }
    }

    const brochureEndpoint = `/api/brochure/${encodeURIComponent(resolvedCollegeSlug)}?paymentId=${encodeURIComponent(payment._id)}${payment.programId ? `&programId=${encodeURIComponent(payment.programId)}` : ''}`;

    res.status(201).json({
      success: true,
      message: '₹200 paid to Unity successfully! Booking / Brochure unlocked.',
      data: payment,
      brochureDownloadUrl: brochureEndpoint
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/payments (List all ₹200 Unity bookings/payments for Admin Panel)
app.get('/api/payments', async (req, res) => {
  try {
    if (isMongoConnected) {
      const payments = await BookingPayment.find().sort({ createdAt: -1 });
      if (payments.length > 0) {
        return res.json({ success: true, count: payments.length, data: payments });
      }
    }
    const payments = store.getPayments();
    res.json({ success: true, count: payments.length, data: payments });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/brochure/:collegeSlug (Requires verified ₹200 Unity payment)
app.get('/api/brochure/:collegeSlug', async (req, res) => {
  try {
    const { collegeSlug } = req.params;
    const { paymentId, programId } = req.query;

    if (!paymentId) {
      return res.status(402).json({
        success: false,
        requiresPayment: true,
        amount: 200,
        message: 'Please pay ₹200 to Unity to unlock and download this brochure.'
      });
    }

    let payment = store.getPaymentById(paymentId);
    if (!payment && isMongoConnected) {
      payment = await BookingPayment.findOne({ receiptNo: paymentId }).lean();
    }

    if (!payment || payment.status !== 'paid' || Number(payment.amount) < 200) {
      return res.status(402).json({
        success: false,
        requiresPayment: true,
        amount: 200,
        message: 'Valid ₹200 Unity payment receipt is required to download this brochure.'
      });
    }

    const college = store.getCollegeByIdOrSlug(collegeSlug);
    const program = programId ? store.getProgramById(programId) : null;
    const customBrochureUrl = program?.brochureUrl || college?.brochureUrl || '';

    if (customBrochureUrl.startsWith('/api/files/')) {
      const fileId = customBrochureUrl.replace('/api/files/', '').split('?')[0];
      let file = store.getFileById(fileId);
      if (!file && isMongoConnected) {
        file = await UploadedFile.findById(fileId).lean();
      }
      if (file && file.dataBase64) {
        const buf = Buffer.from(file.dataBase64, 'base64');
        const safeName = (file.fileName || `${collegeSlug}-brochure.pdf`).replace(/[^a-zA-Z0-9._-]/g, '_');
        res.setHeader('Content-Type', file.mimeType || 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
        return res.send(buf);
      }
    }

    if (customBrochureUrl && /^https?:\/\//i.test(customBrochureUrl)) {
      return res.redirect(customBrochureUrl);
    }

    const pdfBuffer = buildBrochurePdfBuffer({ college, program, payment });
    const safeSlug = (collegeSlug || 'unity-brochure').replace(/[^a-zA-Z0-9._-]/g, '_');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${safeSlug}-unity-brochure.pdf"`);
    res.send(pdfBuffer);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ==================== OTHER SEED & UTILITY DATA ====================

app.get('/api/counsellors', (req, res) => {
  res.json({ success: true, data: seedCounsellors });
});

app.get('/api/hiring-partners', (req, res) => {
  res.json({ success: true, data: hiringPartners });
});

app.get('/api/preferred-degrees', (req, res) => {
  res.json({ success: true, data: preferredDegrees });
});

// ==================== COUNSELLING LEADS ====================

// POST /api/counselling (Lead Generation)
app.post('/api/counselling', async (req, res) => {
  try {
    const {
      name,
      fullName,
      email,
      phone,
      highestEducation,
      preferredProgram,
      stream,
      preferredCollege,
      selectedCollege,
      workExperience,
      counsellorName,
      preferredSlot,
      isPartner,
      notes
    } = req.body;

    const studentName = name || fullName;
    if (!studentName || !phone) {
      return res.status(400).json({ success: false, message: 'Name and phone number are required.' });
    }

    const leadData = {
      name: studentName,
      email: email || `${phone}@placeholder.com`,
      phone,
      highestEducation: highestEducation || 'Undergraduate',
      preferredProgram: preferredProgram || stream || 'MBA',
      preferredCollege: preferredCollege || selectedCollege || 'Any Top University',
      workExperience: workExperience || '0-2 years',
      counsellorName: counsellorName || 'Akshitha Badiger',
      preferredSlot: preferredSlot || 'Next available slot',
      isPartner: Boolean(isPartner),
      notes: notes || '',
      status: 'Confirmed'
    };

    const savedLead = store.addLead(leadData);

    if (isMongoConnected) {
      try {
        await CounsellingLead.create(leadData);
      } catch (mErr) {
        console.warn('Could not sync lead to Mongo:', mErr.message);
      }
    }

    res.status(201).json({
      success: true,
      message: 'Counselling session successfully booked! Our senior counsellor will call you shortly.',
      data: savedLead
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/counselling (View booked leads in Admin Panel)
app.get('/api/counselling', async (req, res) => {
  try {
    if (isMongoConnected) {
      const leads = await CounsellingLead.find().sort({ createdAt: -1 });
      if (leads.length > 0) return res.json({ success: true, count: leads.length, data: leads });
    }
    const leads = store.getLeads();
    res.json({ success: true, count: leads.length, data: leads });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// PATCH /api/counselling/:id (Update lead status e.g. "Contacted", "Enrolled")
app.patch('/api/counselling/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const updated = store.updateLeadStatus(id, status);
    if (!updated) return res.status(404).json({ success: false, message: 'Lead not found.' });

    if (isMongoConnected) {
      try {
        await CounsellingLead.findByIdAndUpdate(id, { $set: { status } });
      } catch (mErr) { }
    }

    res.json({ success: true, message: 'Lead status updated.', data: updated });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// DELETE /api/counselling/:id (Delete lead)
app.delete('/api/counselling/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const ok = store.deleteLead(id);
    if (!ok) return res.status(404).json({ success: false, message: 'Lead not found.' });

    if (isMongoConnected) {
      try {
        await CounsellingLead.findByIdAndDelete(id);
      } catch (mErr) { }
    }

    res.json({ success: true, message: 'Lead deleted.' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/compare (Compare multiple colleges side-by-side)
app.post('/api/compare', (req, res) => {
  try {
    const { slugs } = req.body;
    if (!slugs || !Array.isArray(slugs) || slugs.length === 0) {
      return res.status(400).json({ success: false, message: 'Please provide college slugs to compare.' });
    }

    const allColleges = store.getColleges();
    const matched = allColleges.filter(c => slugs.includes(c.slug) || slugs.includes(c._id));
    res.json({ success: true, count: matched.length, data: matched });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/eligibility (Calculate eligibility & recommended programs)
app.post('/api/eligibility', (req, res) => {
  try {
    const { qualification, experience, budget, targetRole } = req.body;

    let recommendedDegrees = [];
    let scholarshipPercentage = 15;

    if (qualification === '12th' || qualification === 'Diploma') {
      recommendedDegrees = ['BBA', 'BCA', 'B.COM'];
      scholarshipPercentage = 25;
    } else {
      recommendedDegrees = ['MBA', 'MCA', 'Executive MBA'];
      scholarshipPercentage = 30;
    }

    const allColleges = store.getColleges();
    const matchingColleges = allColleges.filter(col =>
      Array.isArray(col.programs) && col.programs.some(p => recommendedDegrees.includes(p))
    ).slice(0, 4);

    res.json({
      success: true,
      eligibilityStatus: 'Eligible with Pre-Approved Merit Grant',
      scholarshipPercentage,
      recommendedDegrees,
      topColleges: matchingColleges,
      nextStep: 'Connect with a counsellor to claim up to 30% tuition fee grant.'
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

const clientDistPath = path.resolve(__dirname, '../client/dist');
if (fs.existsSync(clientDistPath)) {
  app.use(express.static(clientDistPath));
  app.get('*', (req, res) => {
    if (req.path.startsWith('/api')) {
      return res.status(404).json({ success: false, message: 'API route not found.' });
    }
    res.sendFile(path.join(clientDistPath, 'index.html'));
  });
}

if (!process.env.VERCEL) {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 Unity Server running on http://0.0.0.0:${PORT}`);
  });
}

export default app;
