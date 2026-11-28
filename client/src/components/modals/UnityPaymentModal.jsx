import React, { useState, useEffect } from 'react';
import { X, ShieldCheck, CheckCircle2, FileText, CreditCard, Smartphone, QrCode, Building2, Download, Sparkles } from 'lucide-react';
import confetti from 'canvas-confetti';
import { API_BASE } from '../../config/api';

export default function UnityPaymentModal({
  isOpen,
  onClose,
  bookingContext = {}
}) {
  const {
    purpose = 'college_booking', // 'college_booking' | 'course_booking' | 'brochure_download'
    collegeName = 'Lovely Professional University',
    collegeSlug = '',
    programId = '',
    programName = '',
    stream = ''
  } = bookingContext || {};

  const [studentName, setStudentName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState(null);
  const [brochureDownloadUrl, setBrochureDownloadUrl] = useState('');

  useEffect(() => {
    if (isOpen) {
      setError('');
      setReceipt(null);
      setBrochureDownloadUrl('');
    }
  }, [isOpen, collegeName, programName, purpose]);

  if (!isOpen) return null;

  const isBrochure = purpose === 'brochure_download';
  const isCourse = purpose === 'course_booking';

  const triggerDownload = (url) => {
    if (!url) return;
    const resolved = url.startsWith('http') ? url : `${API_BASE.replace(/\/api$/, '')}${url}`;
    const a = document.createElement('a');
    a.href = resolved;
    a.download = `${collegeSlug || 'unity'}-brochure.pdf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handlePay200 = async (e) => {
    e.preventDefault();
    setError('');
    if (!studentName.trim() || !phone.trim() || phone.trim().length < 10) {
      setError('Please enter your full name and a valid 10-digit mobile number.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/payments/unity-checkout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentName: studentName.trim(),
          phone: phone.trim(),
          email: email.trim(),
          purpose,
          paymentMethod,
          collegeName,
          collegeSlug,
          programId,
          programName,
          stream
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.message || 'Payment could not be processed. Please try again.');
        return;
      }

      setReceipt(data.data);
      setBrochureDownloadUrl(data.brochureDownloadUrl || '');
      confetti({ particleCount: 130, spread: 80, origin: { y: 0.55 } });

      if (isBrochure && data.brochureDownloadUrl) {
        triggerDownload(data.brochureDownloadUrl);
      }
    } catch (err) {
      setError('Network error while processing ₹200 Unity payment.');
    } finally {
      setSubmitting(false);
    }
  };

  const actionTitle = isBrochure
    ? 'Unlock & Download Brochure'
    : isCourse
      ? 'Confirm Course Booking'
      : 'Confirm College Booking';

  return (
    <div
      className="modal-backdrop"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1100,
        backgroundColor: 'rgba(15, 23, 42, 0.72)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px'
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          backgroundColor: '#ffffff',
          borderRadius: '24px',
          maxWidth: '500px',
          width: '100%',
          overflow: 'hidden',
          boxShadow: '0 25px 60px rgba(0, 0, 0, 0.35)'
        }}
      >
        {/* Header */}
        <div
          style={{
            background: 'linear-gradient(135deg, #2e1065 0%, #4e12bb 100%)',
            color: '#ffffff',
            padding: '22px 24px',
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: '12px'
          }}
        >
          <div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', backgroundColor: 'rgba(250, 204, 21, 0.2)', color: '#facc15', fontSize: '11px', fontWeight: 800, padding: '3px 10px', borderRadius: '9999px', marginBottom: '8px' }}>
              <ShieldCheck size={13} />
              UNITY OFFICIAL PASS • ₹200
            </div>
            <h3 style={{ fontSize: '20px', fontWeight: 800, margin: 0 }}>
              {receipt ? 'Payment Successful!' : actionTitle}
            </h3>
            <p style={{ fontSize: '12.5px', color: '#e2e8f0', margin: '4px 0 0 0' }}>
              {collegeName} {programName ? `• ${programName}` : stream ? `• ${stream}` : ''}
            </p>
          </div>

          <button
            onClick={onClose}
            style={{
              background: 'rgba(255,255,255,0.15)',
              border: 'none',
              borderRadius: '50%',
              width: '32px',
              height: '32px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              color: '#ffffff',
              flexShrink: 0
            }}
          >
            <X size={16} />
          </button>
        </div>

        {!receipt ? (
          <form onSubmit={handlePay200} style={{ padding: '24px' }}>
            {/* Unity ₹200 Notice */}
            <div
              style={{
                backgroundColor: '#f5f3ff',
                border: '1px solid #ddd6fe',
                borderRadius: '14px',
                padding: '12px 14px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '18px',
                gap: '10px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                {isBrochure ? <FileText size={20} color="#4e12bb" /> : <Building2 size={20} color="#4e12bb" />}
                <div>
                  <div style={{ fontSize: '13px', fontWeight: 800, color: '#2e1065' }}>
                    {isBrochure ? 'Official Brochure Access Fee' : 'Unity Booking & Seat Reservation Fee'}
                  </div>
                  <div style={{ fontSize: '11.5px', color: '#6b7280' }}>
                    Pay ₹200 to Unity to {isBrochure ? 'download PDF brochure' : 'confirm your booking'}
                  </div>
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: '20px', fontWeight: 900, color: '#4e12bb' }}>₹200</div>
                <div style={{ fontSize: '11px', color: '#94a3b8', textDecoration: 'line-through' }}>₹500</div>
              </div>
            </div>

            {error && (
              <div style={{ backgroundColor: '#fef2f2', color: '#b91c1c', border: '1px solid #fecaca', padding: '10px 12px', borderRadius: '10px', fontSize: '12.5px', fontWeight: 600, marginBottom: '14px' }}>
                {error}
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '16px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '5px' }}>
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Enter your full name"
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  style={{ width: '100%', padding: '10px 14px', borderRadius: '10px', border: '1.2px solid #cbd5e1', fontSize: '13.5px', boxSizing: 'border-box' }}
                />
              </div>

              <div className="mobile-stack-2" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '5px' }}>
                    Mobile Number *
                  </label>
                  <input
                    type="tel"
                    required
                    placeholder="10-digit number"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1.2px solid #cbd5e1', fontSize: '13.5px', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '5px' }}>
                    Email (Optional)
                  </label>
                  <input
                    type="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1.2px solid #cbd5e1', fontSize: '13.5px', boxSizing: 'border-box' }}
                  />
                </div>
              </div>
            </div>

            {/* Payment Method */}
            <div style={{ marginBottom: '20px' }}>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '8px' }}>
                Select Payment Method (Pay ₹200 to Unity)
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
                {[
                  { id: 'UPI', label: 'UPI / GPay', icon: Smartphone },
                  { id: 'Card', label: 'Card', icon: CreditCard },
                  { id: 'QR', label: 'Scan QR', icon: QrCode }
                ].map((m) => {
                  const Icon = m.icon;
                  const active = paymentMethod === m.id;
                  return (
                    <button
                      type="button"
                      key={m.id}
                      onClick={() => setPaymentMethod(m.id)}
                      style={{
                        padding: '10px 8px',
                        borderRadius: '10px',
                        border: active ? '2px solid #4e12bb' : '1.2px solid #e2e8f0',
                        backgroundColor: active ? '#f5f3ff' : '#ffffff',
                        color: active ? '#4e12bb' : '#475569',
                        fontSize: '12px',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: '4px'
                      }}
                    >
                      <Icon size={16} />
                      {m.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              style={{
                width: '100%',
                backgroundColor: '#4e12bb',
                color: '#ffffff',
                border: 'none',
                padding: '14px',
                borderRadius: '12px',
                fontSize: '15px',
                fontWeight: 800,
                cursor: submitting ? 'wait' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                boxShadow: '0 8px 20px rgba(78, 18, 187, 0.3)'
              }}
            >
              <Sparkles size={17} />
              {submitting ? 'Processing ₹200 Payment...' : `Pay ₹200 to Unity & ${isBrochure ? 'Download Brochure' : 'Confirm Booking'}`}
            </button>
          </form>
        ) : (
          <div style={{ padding: '28px 24px', textAlign: 'center' }}>
            <div style={{ width: '60px', height: '60px', borderRadius: '50%', backgroundColor: '#dcfce7', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 14px auto' }}>
              <CheckCircle2 size={34} color="#16a34a" />
            </div>

            <h4 style={{ fontSize: '20px', fontWeight: 800, color: '#0f172a', margin: '0 0 6px 0' }}>
              ₹200 Paid to Unity!
            </h4>
            <p style={{ fontSize: '13.5px', color: '#475569', margin: '0 0 16px 0', lineHeight: 1.5 }}>
              {isBrochure
                ? `Your brochure for ${receipt.collegeName} is unlocked and downloading now.`
                : `Your booking for ${receipt.collegeName}${receipt.programName ? ` (${receipt.programName})` : ''} is confirmed! Our Unity counsellor will contact you shortly.`}
            </p>

            <div style={{ backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '12px 16px', marginBottom: '20px', textAlign: 'left', fontSize: '12.5px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                <span style={{ color: '#64748b' }}>Unity Receipt No:</span>
                <strong style={{ color: '#4e12bb' }}>{receipt.receiptNo}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                <span style={{ color: '#64748b' }}>Amount Paid:</span>
                <strong style={{ color: '#16a34a' }}>₹{receipt.amount} ({receipt.paymentMethod})</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#64748b' }}>Candidate:</span>
                <strong style={{ color: '#0f172a' }}>{receipt.studentName} • {receipt.phone}</strong>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '10px' }}>
              {brochureDownloadUrl && (
                <button
                  type="button"
                  onClick={() => triggerDownload(brochureDownloadUrl)}
                  style={{
                    flex: 1,
                    backgroundColor: '#ede9fe',
                    color: '#4e12bb',
                    border: 'none',
                    padding: '12px 16px',
                    borderRadius: '10px',
                    fontSize: '13.5px',
                    fontWeight: 800,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px'
                  }}
                >
                  <Download size={16} />
                  Download Brochure
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                style={{
                  flex: 1,
                  backgroundColor: '#4e12bb',
                  color: '#ffffff',
                  border: 'none',
                  padding: '12px 16px',
                  borderRadius: '10px',
                  fontSize: '13.5px',
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
