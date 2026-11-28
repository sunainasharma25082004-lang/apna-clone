import React, { useState, useEffect } from 'react';
import {
  Sparkles, Building2, BookOpen, FileText, CreditCard, ClipboardList,
  BarChart3, Star, MapPin, Download, Share2, ChevronDown, ChevronUp,
  CheckCircle2, ArrowLeft, Award, ShieldCheck, Users, Clock, GraduationCap, ArrowRight
} from 'lucide-react';
import { API_BASE } from '../config/api';

const SUB_TABS = [
  { id: 'assured', label: 'Unity Assured', icon: Sparkles },
  { id: 'college-info', label: 'College Info', icon: Building2 },
  { id: 'courses', label: 'Courses', icon: BookOpen, badge: 'NEW' },
  { id: 'course-info', label: 'Course Info', icon: FileText },
  { id: 'fees', label: 'Fees', icon: CreditCard },
  { id: 'admission', label: 'Admission', icon: ClipboardList },
  { id: 'placements', label: 'Placements', icon: BarChart3 },
  { id: 'reviews', label: 'Reviews', icon: Star }
];

const STUDENT_AVATARS = [
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=80&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=80&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=80&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=80&auto=format&fit=crop&q=80'
];

export default function CollegeDetailPage({
  collegeSlug,
  collegeName,
  initialProgramId = '',
  initialStream = '',
  onNavigateHome,
  onOpenCounselling,
  onOpenPaymentBooking
}) {
  const [activeTab, setActiveTab] = useState(initialStream || initialProgramId ? 'course-info' : 'college-info');
  const [college, setCollege] = useState(null);
  const [programs, setPrograms] = useState([]);
  const [selectedProgram, setSelectedProgram] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isOverviewExpanded, setIsOverviewExpanded] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function loadCollegeDetails() {
      setLoading(true);
      const lookup = encodeURIComponent(collegeSlug || collegeName || '');
      try {
        const colRes = await fetch(`${API_BASE}/colleges/${lookup}`).catch(() => null);
        let colData = null;
        if (colRes && colRes.ok) {
          const j = await colRes.json();
          if (j.success) colData = j.data;
        }

        // Fallback search in /api/colleges if direct slug didn't match
        if (!colData) {
          const allRes = await fetch(`${API_BASE}/colleges`).catch(() => null);
          if (allRes && allRes.ok) {
            const allJson = await allRes.json();
            if (allJson.success && Array.isArray(allJson.data)) {
              const target = (collegeSlug || collegeName || '').toLowerCase();
              colData =
                allJson.data.find(
                  c =>
                    c.slug === collegeSlug ||
                    (c.name && c.name.toLowerCase() === target) ||
                    (c.name && c.name.toLowerCase().includes(target))
                ) || allJson.data[0];
            }
          }
        }

        let progList = [];
        const resolvedSlug = colData?.slug || collegeSlug || '';
        if (resolvedSlug) {
          const progRes = await fetch(`${API_BASE}/programs?collegeSlug=${encodeURIComponent(resolvedSlug)}`).catch(() => null);
          if (progRes && progRes.ok) {
            const pj = await progRes.json();
            if (pj.success) progList = pj.data || [];
          }
        }

        if (!cancelled) {
          setCollege(colData);
          setPrograms(progList);

          const initialMatch =
            progList.find(p => initialProgramId && p._id === initialProgramId) ||
            progList.find(p => initialStream && p.stream?.toUpperCase() === initialStream.toUpperCase()) ||
            progList[0] ||
            null;
          setSelectedProgram(initialMatch);
        }
      } catch (err) {
        console.error('Error loading college detail:', err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadCollegeDetails();
    return () => {
      cancelled = true;
    };
  }, [collegeSlug, collegeName, initialProgramId, initialStream]);

  const handleTabClick = (tabId) => {
    setActiveTab(tabId);
    const sectionMap = {
      assured: 'detail-assured',
      'college-info': 'detail-overview',
      courses: 'detail-courses',
      'course-info': 'detail-overview',
      fees: 'detail-courses',
      admission: 'detail-admission',
      placements: 'detail-placements',
      reviews: 'detail-reviews'
    };
    const el = document.getElementById(sectionMap[tabId] || 'detail-overview');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleShare = async () => {
    const shareUrl = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({
          title: `${college?.name || collegeName} - Unity`,
          url: shareUrl
        });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
        setShareCopied(true);
        setTimeout(() => setShareCopied(false), 2200);
      }
    } catch (e) {
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2200);
    }
  };

  const displayName = college?.name || collegeName || 'University Online';
  const displayShort = college?.shortName || displayName;
  const activeStream = selectedProgram?.stream || initialStream || college?.programs?.[0] || 'MBA';
  const heroTitle =
    selectedProgram || initialStream
      ? `Online ${activeStream} Courses at ${displayName} – Fees, Eligibility & Admission 2026`
      : `${displayName} – Online Courses, Fees, Eligibility & Admission 2026`;

  const approvalsList =
    Array.isArray(college?.approvals) && college.approvals.length > 0
      ? college.approvals
      : ['UGC DEB', 'AICTE', `NAAC ${college?.naacGrade || 'A+'}`];

  const defaultOverview = `The Online ${activeStream} and degree programs offered by ${displayName} are designed for ambitious students and working professionals looking for industry-relevant skills, flexible 100% online live & recorded classes, and strong placement assistance. ${college?.description || `With ${approvalsList.join(', ')} recognition and transparent fee plans starting at ${college?.startingFee || '₹ 1,50,000'}, learners receive dedicated 1:1 Unity mentorship, exam guidance, and career support.`}`;

  const fullOverviewText = selectedProgram?.description || college?.description || defaultOverview;

  const openBrochureCheckout = (prog = null) => {
    const targetProg = prog || selectedProgram;
    onOpenPaymentBooking({
      purpose: 'brochure_download',
      collegeName: displayName,
      collegeSlug: college?.slug || collegeSlug,
      programId: targetProg?._id || '',
      programName: targetProg?.name || '',
      stream: targetProg?.stream || activeStream
    });
  };

  const openApplyCheckout = (prog = null) => {
    const targetProg = prog || selectedProgram;
    onOpenPaymentBooking({
      purpose: targetProg ? 'course_booking' : 'college_booking',
      collegeName: displayName,
      collegeSlug: college?.slug || collegeSlug,
      programId: targetProg?._id || '',
      programName: targetProg?.name || '',
      stream: targetProg?.stream || activeStream
    });
  };

  return (
    <div style={{ backgroundColor: '#f8fafc', minHeight: '100vh', paddingBottom: '64px' }}>
      {/* Sub-Navigation Strip (Matching screenshot top bar) */}
      <div
        className="college-subnav-wrap"
        style={{
          backgroundColor: '#ffffff',
          borderBottom: '1px solid #e2e8f0',
          position: 'sticky',
          top: '65px',
          zIndex: 900
        }}
      >
        <div
          className="college-subnav no-scrollbar"
          style={{
            maxWidth: '1200px',
            margin: '0 auto',
            padding: '10px 16px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            overflowX: 'auto'
          }}
        >
          <button
            type="button"
            onClick={onNavigateHome}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              backgroundColor: '#f1f5f9',
              color: '#334155',
              border: 'none',
              padding: '8px 12px',
              borderRadius: '9999px',
              fontSize: '12px',
              fontWeight: 700,
              cursor: 'pointer',
              flexShrink: 0
            }}
          >
            <ArrowLeft size={14} /> Back
          </button>

          {SUB_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleTabClick(tab.id)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '8px 14px',
                  borderRadius: '9999px',
                  border: 'none',
                  backgroundColor: isActive ? '#0f172a' : 'transparent',
                  color: isActive ? '#ffffff' : '#475569',
                  fontSize: '12.5px',
                  fontWeight: isActive ? 700 : 600,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                  transition: 'all 0.15s ease'
                }}
              >
                <Icon size={14} color={isActive ? '#ffffff' : '#64748b'} />
                <span>{tab.label}</span>
                {tab.badge && (
                  <span
                    style={{
                      backgroundColor: '#6d28d9',
                      color: '#ffffff',
                      fontSize: '9.5px',
                      fontWeight: 800,
                      padding: '2px 6px',
                      borderRadius: '6px'
                    }}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Content Container */}
      <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '24px 16px 0 16px' }}>
        {loading ? (
          <div style={{ backgroundColor: '#ffffff', borderRadius: '24px', padding: '80px 20px', textAlign: 'center', color: '#64748b', border: '1px solid #e2e8f0' }}>
            Loading {displayName} details...
          </div>
        ) : (
          <>
            {/* HERO CAMPUS BANNER CARD (Matching screenshot hero card) */}
            <div
              className="college-hero-card"
              style={{
                position: 'relative',
                borderRadius: '24px',
                overflow: 'hidden',
                minHeight: '350px',
                backgroundImage: `url(${college?.image || 'https://images.unsplash.com/photo-1562774053-701939374585?w=1200&auto=format&fit=crop&q=80'})`,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
                boxShadow: '0 20px 45px rgba(15, 23, 42, 0.18)',
                marginBottom: '26px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                padding: '22px 28px 28px 28px'
              }}
            >
              {/* Dark Readability Gradient Overlay */}
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  background: 'linear-gradient(90deg, rgba(8, 10, 20, 0.88) 0%, rgba(12, 16, 30, 0.68) 55%, rgba(12, 16, 30, 0.35) 100%)',
                  zIndex: 1
                }}
              />

              {/* Top Row: Logo Notch + Share Button */}
              <div style={{ position: 'relative', zIndex: 2, display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px', marginBottom: '22px' }}>
                {/* White Brand Logo Pill */}
                <div
                  style={{
                    backgroundColor: '#ffffff',
                    padding: '8px 18px',
                    borderRadius: '14px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '10px',
                    boxShadow: '0 8px 20px rgba(0, 0, 0, 0.2)',
                    maxWidth: '240px'
                  }}
                >
                  <img
                    src={college?.logo || 'https://images.unsplash.com/photo-1592280771190-3e2e4d571952?w=120&auto=format&fit=crop&q=80'}
                    alt={displayName}
                    style={{ width: '32px', height: '32px', borderRadius: '6px', objectFit: 'contain', flexShrink: 0 }}
                    onError={(e) => { e.currentTarget.style.display = 'none'; }}
                  />
                  <span style={{ fontSize: '12px', fontWeight: 800, color: '#0f172a', lineHeight: 1.2 }}>
                    {displayShort}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleShare}
                  style={{
                    backgroundColor: 'rgba(15, 23, 42, 0.6)',
                    backdropFilter: 'blur(8px)',
                    color: '#ffffff',
                    border: '1px solid rgba(255,255,255,0.25)',
                    padding: '8px 14px',
                    borderRadius: '9999px',
                    fontSize: '12px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  <Share2 size={13} />
                  {shareCopied ? 'Link Copied!' : 'Share'}
                </button>
              </div>

              {/* Hero Main Info & Buttons */}
              <div style={{ position: 'relative', zIndex: 2, display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: '20px', flexWrap: 'wrap' }}>
                <div style={{ maxWidth: '680px', flex: '1 1 300px' }}>
                  <h1
                    style={{
                      color: '#ffffff',
                      fontSize: 'clamp(21px, 3vw, 29px)',
                      fontWeight: 800,
                      lineHeight: 1.28,
                      marginBottom: '12px',
                      textShadow: '0 2px 10px rgba(0,0,0,0.4)'
                    }}
                  >
                    {heroTitle}
                  </h1>

                  {/* Location & Rating */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap', color: '#f1f5f9', fontSize: '13.5px', fontWeight: 600, marginBottom: '14px' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                      <MapPin size={15} color="#cbd5e1" />
                      {college?.location || 'India'}
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                      <Star size={15} color="#facc15" fill="#facc15" />
                      {college?.rating || 4.7} Rating
                    </span>
                    {college?.nirfRank && (
                      <span style={{ backgroundColor: 'rgba(250, 204, 21, 0.18)', color: '#fde047', padding: '2px 10px', borderRadius: '9999px', fontSize: '11.5px', fontWeight: 800 }}>
                        NIRF #{college.nirfRank}
                      </span>
                    )}
                  </div>

                  {/* Approvals Laurel Row */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap', marginBottom: '16px' }}>
                    {approvalsList.slice(0, 4).map((ap, i) => (
                      <div key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: '#e2e8f0', fontSize: '12.5px', fontWeight: 700 }}>
                        <Award size={14} color="#cbd5e1" />
                        <span>{ap}</span>
                      </div>
                    ))}
                  </div>

                  {/* Overlapping Student Avatars & Enrollment Social Proof */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '20px', flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center' }}>
                      {STUDENT_AVATARS.map((src, i) => (
                        <img
                          key={i}
                          src={src}
                          alt="Enrolled student"
                          style={{
                            width: '26px',
                            height: '26px',
                            borderRadius: '50%',
                            objectFit: 'cover',
                            border: '2px solid #0f172a',
                            marginLeft: i === 0 ? 0 : '-8px'
                          }}
                        />
                      ))}
                    </div>
                    <span style={{ color: '#f8fafc', fontSize: '13px', fontWeight: 700 }}>
                      1200+ Students enrolled in last 30 days
                    </span>
                  </div>

                  {/* Action Buttons: Brochure (₹200) & Apply Now (₹200) */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      onClick={() => openBrochureCheckout()}
                      style={{
                        backgroundColor: 'rgba(15, 23, 42, 0.72)',
                        backdropFilter: 'blur(10px)',
                        color: '#ffffff',
                        border: '1.2px solid rgba(255, 255, 255, 0.35)',
                        padding: '12px 26px',
                        borderRadius: '12px',
                        fontSize: '14px',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '8px'
                      }}
                    >
                      <Download size={16} />
                      Brochure (₹200)
                    </button>

                    <button
                      type="button"
                      onClick={() => openApplyCheckout()}
                      style={{
                        background: 'linear-gradient(135deg, #7c3aed 0%, #5b21b6 100%)',
                        color: '#ffffff',
                        border: 'none',
                        padding: '12px 34px',
                        borderRadius: '12px',
                        fontSize: '14.5px',
                        fontWeight: 800,
                        cursor: 'pointer',
                        boxShadow: '0 8px 24px rgba(124, 58, 237, 0.45)'
                      }}
                    >
                      Apply Now (₹200)
                    </button>
                  </div>
                </div>

                {/* Right Golden Unity Assured Seal */}
                <div
                  className="unity-assured-seal"
                  style={{
                    width: '104px',
                    height: '104px',
                    borderRadius: '50%',
                    border: '2px dashed rgba(250, 204, 21, 0.7)',
                    background: 'radial-gradient(circle, rgba(250, 204, 21, 0.18) 0%, rgba(15, 23, 42, 0.78) 75%)',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    textAlign: 'center',
                    color: '#fef08a',
                    padding: '8px',
                    flexShrink: 0,
                    boxShadow: '0 10px 30px rgba(0,0,0,0.4)'
                  }}
                >
                  <span style={{ fontSize: '8px', fontWeight: 800, letterSpacing: '0.12em', color: '#fde047' }}>
                    UNITY
                  </span>
                  <div style={{ fontSize: '11px', fontWeight: 900, letterSpacing: '0.06em', color: '#ffffff', margin: '3px 0' }}>
                    ASSURED
                  </div>
                  <span style={{ fontSize: '10px', color: '#facc15' }}>★ ★ ★</span>
                </div>
              </div>
            </div>

            {/* TWO-COLUMN CONTENT LAYOUT (Matching screenshot below banner) */}
            <div
              className="college-detail-grid"
              style={{
                display: 'grid',
                gridTemplateColumns: '1.55fr 1fr',
                gap: '24px',
                alignItems: 'start'
              }}
            >
              {/* LEFT COLUMN: Overview, Admissions Open, Courses & Fees, Admission, Placements, Reviews */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                {/* Overview Card */}
                <div
                  id="detail-overview"
                  style={{
                    backgroundColor: '#ffffff',
                    borderRadius: '20px',
                    padding: '26px',
                    border: '1px solid #e2e8f0',
                    boxShadow: '0 4px 16px rgba(15, 23, 42, 0.03)'
                  }}
                >
                  <h2 style={{ fontSize: '20px', fontWeight: 800, color: '#0f172a', marginBottom: '12px' }}>
                    Overview of {selectedProgram ? `Online ${activeStream} at ${displayName}` : displayName}
                  </h2>

                  <p
                    style={{
                      fontSize: '14.5px',
                      color: '#475569',
                      lineHeight: 1.65,
                      marginBottom: '12px',
                      display: '-webkit-box',
                      WebkitLineClamp: isOverviewExpanded ? 'unset' : 3,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden'
                    }}
                  >
                    {fullOverviewText}
                  </p>

                  <button
                    type="button"
                    onClick={() => setIsOverviewExpanded(prev => !prev)}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#4e12bb',
                      fontSize: '12.5px',
                      fontWeight: 800,
                      letterSpacing: '0.04em',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      padding: 0,
                      marginBottom: '22px'
                    }}
                  >
                    {isOverviewExpanded ? (
                      <>READ LESS <ChevronUp size={15} /></>
                    ) : (
                      <>READ MORE <ChevronDown size={15} /></>
                    )}
                  </button>

                  {/* Green "ADMISSIONS OPEN" Folder Tab Card (Matching screenshot bottom-left) */}
                  <div style={{ position: 'relative', marginTop: '6px' }}>
                    <div
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        backgroundColor: '#ecfdf5',
                        border: '1px solid #bbf7d0',
                        borderBottom: 'none',
                        padding: '6px 14px',
                        borderTopLeftRadius: '10px',
                        borderTopRightRadius: '10px',
                        fontSize: '11px',
                        fontWeight: 800,
                        color: '#15803d',
                        letterSpacing: '0.05em'
                      }}
                    >
                      <span style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: '#16a34a' }} />
                      ADMISSIONS OPEN
                    </div>
                    <div
                      style={{
                        backgroundColor: '#f0fdf4',
                        border: '1px solid #bbf7d0',
                        borderRadius: '0 16px 16px 16px',
                        padding: '18px 20px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: '14px'
                      }}
                    >
                      <div>
                        <div style={{ fontSize: '15px', fontWeight: 800, color: '#0f172a', marginBottom: '4px' }}>
                          2026 Batch Seat Reservation Open
                        </div>
                        <div style={{ fontSize: '12.5px', color: '#475569' }}>
                          Starting Fee: <strong>{selectedProgram?.fee || college?.startingFee || '₹ 1,50,000'}</strong> • Duration: <strong>{selectedProgram?.duration || college?.duration || '2-3 Years'}</strong> • {selectedProgram?.mode || college?.mode || '100% Online'}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => openApplyCheckout()}
                        style={{
                          backgroundColor: '#16a34a',
                          color: '#ffffff',
                          border: 'none',
                          padding: '10px 18px',
                          borderRadius: '10px',
                          fontSize: '13px',
                          fontWeight: 800,
                          cursor: 'pointer'
                        }}
                      >
                        Book Seat (₹200)
                      </button>
                    </div>
                  </div>
                </div>

                {/* Courses & Fees Section */}
                <div
                  id="detail-courses"
                  style={{
                    backgroundColor: '#ffffff',
                    borderRadius: '20px',
                    padding: '26px',
                    border: '1px solid #e2e8f0'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px', marginBottom: '18px' }}>
                    <div>
                      <h3 style={{ fontSize: '19px', fontWeight: 800, color: '#0f172a', marginBottom: '4px' }}>
                        Courses & Fee Structure at {displayName}
                      </h3>
                      <p style={{ fontSize: '13px', color: '#64748b' }}>
                        Select any course to view details, book for ₹200, or download its brochure (₹200)
                      </p>
                    </div>
                  </div>

                  {programs.length > 0 ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                      {programs.map((prog) => {
                        const isSelected = selectedProgram?._id === prog._id;
                        return (
                          <div
                            key={prog._id}
                            onClick={() => setSelectedProgram(prog)}
                            style={{
                              padding: '16px',
                              borderRadius: '14px',
                              border: isSelected ? '1.8px solid #5b21b6' : '1px solid #e2e8f0',
                              backgroundColor: isSelected ? '#faf5ff' : '#f8fafc',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              flexWrap: 'wrap',
                              gap: '12px',
                              cursor: 'pointer'
                            }}
                          >
                            <div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '4px' }}>
                                <span style={{ backgroundColor: '#ede9fe', color: '#5b21b6', fontSize: '11px', fontWeight: 800, padding: '2px 8px', borderRadius: '6px' }}>
                                  {prog.stream}
                                </span>
                                <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#64748b' }}>
                                  {prog.degreeLevel} • {prog.duration}
                                </span>
                              </div>
                              <div style={{ fontSize: '15px', fontWeight: 800, color: '#0f172a' }}>
                                {prog.name}
                              </div>
                              {Array.isArray(prog.specializations) && prog.specializations.length > 0 && (
                                <div style={{ fontSize: '12px', color: '#64748b', marginTop: '3px' }}>
                                  Specializations: {prog.specializations.join(', ')}
                                </div>
                              )}
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                              <div style={{ textAlign: 'right', marginRight: '6px' }}>
                                <div style={{ fontSize: '16px', fontWeight: 900, color: '#4e12bb' }}>{prog.fee}</div>
                                <div style={{ fontSize: '10.5px', color: '#64748b' }}>{prog.mode}</div>
                              </div>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openBrochureCheckout(prog);
                                }}
                                style={{
                                  backgroundColor: '#ffffff',
                                  color: '#334155',
                                  border: '1px solid #cbd5e1',
                                  padding: '8px 12px',
                                  borderRadius: '10px',
                                  fontSize: '12px',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '5px'
                                }}
                              >
                                <Download size={13} /> Brochure ₹200
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openApplyCheckout(prog);
                                }}
                                style={{
                                  backgroundColor: '#4e12bb',
                                  color: '#ffffff',
                                  border: 'none',
                                  padding: '8px 14px',
                                  borderRadius: '10px',
                                  fontSize: '12px',
                                  fontWeight: 800,
                                  cursor: 'pointer'
                                }}
                              >
                                Apply ₹200
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                      {(college?.programs || ['MBA', 'BBA', 'MCA', 'BCA']).map((stream) => (
                        <div
                          key={stream}
                          style={{
                            padding: '12px 16px',
                            borderRadius: '12px',
                            backgroundColor: '#f8fafc',
                            border: '1px solid #e2e8f0',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '12px'
                          }}
                        >
                          <span style={{ fontWeight: 800, color: '#0f172a' }}>Online {stream}</span>
                          <span style={{ color: '#4e12bb', fontWeight: 700, fontSize: '13px' }}>{college?.startingFee || '₹ 1.5 Lakh'}</span>
                          <button
                            type="button"
                            onClick={() => openApplyCheckout({ stream, name: `Online ${stream} at ${displayName}` })}
                            style={{ backgroundColor: '#4e12bb', color: '#fff', border: 'none', padding: '6px 12px', borderRadius: '8px', fontSize: '11.5px', fontWeight: 700, cursor: 'pointer' }}
                          >
                            Book ₹200
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Admission Steps */}
                <div
                  id="detail-admission"
                  style={{
                    backgroundColor: '#ffffff',
                    borderRadius: '20px',
                    padding: '26px',
                    border: '1px solid #e2e8f0'
                  }}
                >
                  <h3 style={{ fontSize: '19px', fontWeight: 800, color: '#0f172a', marginBottom: '16px' }}>
                    Admission Process 2026
                  </h3>
                  <div className="mobile-stack-2" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                    {[
                      { step: '01', title: 'Pay ₹200 Unity Booking Fee', desc: 'Reserve your seat or unlock the official university brochure via Unity Checkout.' },
                      { step: '02', title: '1:1 Counsellor Verification', desc: 'A senior Unity counsellor verifies your eligibility and scholarship merit grant.' },
                      { step: '03', title: 'Upload Academic Documents', desc: 'Submit marksheets & ID online — 100% paperless university registration.' },
                      { step: '04', title: 'LMS & Live Classes Access', desc: 'Get student portal login, zero-cost EMI options, and placement support.' }
                    ].map((s) => (
                      <div key={s.step} style={{ padding: '16px', borderRadius: '14px', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0' }}>
                        <div style={{ fontSize: '11px', fontWeight: 900, color: '#7c3aed', marginBottom: '4px' }}>STEP {s.step}</div>
                        <div style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a', marginBottom: '4px' }}>{s.title}</div>
                        <div style={{ fontSize: '12.5px', color: '#64748b', lineHeight: 1.45 }}>{s.desc}</div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Placements & Unity Assured */}
                <div
                  id="detail-placements"
                  style={{
                    backgroundColor: '#ffffff',
                    borderRadius: '20px',
                    padding: '26px',
                    border: '1px solid #e2e8f0'
                  }}
                >
                  <h3 id="detail-assured" style={{ fontSize: '19px', fontWeight: 800, color: '#0f172a', marginBottom: '14px' }}>
                    Placements & Unity Assured Career Benefits
                  </h3>
                  <div className="mobile-stack-3" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px', marginBottom: '16px' }}>
                    <div style={{ padding: '14px', backgroundColor: '#faf5ff', borderRadius: '12px', textAlign: 'center' }}>
                      <div style={{ fontSize: '20px', fontWeight: 900, color: '#4e12bb' }}>7L+</div>
                      <div style={{ fontSize: '11.5px', color: '#475569', fontWeight: 600 }}>Hiring Partners</div>
                    </div>
                    <div style={{ padding: '14px', backgroundColor: '#f0fdf4', borderRadius: '12px', textAlign: 'center' }}>
                      <div style={{ fontSize: '20px', fontWeight: 900, color: '#15803d' }}>₹14,376</div>
                      <div style={{ fontSize: '11.5px', color: '#475569', fontWeight: 600 }}>Free Career Benefits</div>
                    </div>
                    <div style={{ padding: '14px', backgroundColor: '#eff6ff', borderRadius: '12px', textAlign: 'center' }}>
                      <div style={{ fontSize: '20px', fontWeight: 900, color: '#1d4ed8' }}>100%</div>
                      <div style={{ fontSize: '11.5px', color: '#475569', fontWeight: 600 }}>Placement Assistance</div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                    {(college?.features || ['100% Placement Support', 'Live Interactive Sessions', 'Zero-Cost EMI', 'Dedicated Career Coach']).map((feat, i) => (
                      <span key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', backgroundColor: '#f1f5f9', color: '#334155', padding: '6px 12px', borderRadius: '9999px', fontSize: '12px', fontWeight: 600 }}>
                        <CheckCircle2 size={13} color="#16a34a" />
                        {feat}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Reviews */}
                <div
                  id="detail-reviews"
                  style={{
                    backgroundColor: '#ffffff',
                    borderRadius: '20px',
                    padding: '26px',
                    border: '1px solid #e2e8f0'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
                    <h3 style={{ fontSize: '19px', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                      Student Reviews ({college?.reviewCount || 1250}+)
                    </h3>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', backgroundColor: '#fef9c3', color: '#854d0e', padding: '5px 12px', borderRadius: '9999px', fontSize: '13px', fontWeight: 800 }}>
                      <Star size={14} color="#eab308" fill="#eab308" />
                      {college?.rating || 4.7} / 5.0
                    </div>
                  </div>
                  <div className="mobile-stack-2" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                    {[
                      { name: 'Riya Kapoor', program: activeStream, text: `Joining ${displayName} via Unity made the entire admission & EMI process effortless. The live classes and placement prep are top-notch.` },
                      { name: 'Arjun Mehta', program: activeStream, text: 'Got transparent fee comparison, brochure access, and immediate counsellor support for exam scheduling while working full-time.' }
                    ].map((rev, idx) => (
                      <div key={idx} style={{ padding: '16px', borderRadius: '14px', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                          <strong style={{ fontSize: '13.5px', color: '#0f172a' }}>{rev.name}</strong>
                          <span style={{ fontSize: '11.5px', color: '#eab308', fontWeight: 800 }}>★★★★★</span>
                        </div>
                        <div style={{ fontSize: '11px', color: '#7c3aed', fontWeight: 700, marginBottom: '6px' }}>{rev.program} Student</div>
                        <p style={{ fontSize: '12.5px', color: '#475569', lineHeight: 1.5, margin: 0 }}>{rev.text}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* RIGHT COLUMN: "Take a look at campus" + Quick Facts (Matching screenshot right card) */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                <div
                  style={{
                    backgroundColor: '#ffffff',
                    borderRadius: '20px',
                    padding: '22px',
                    border: '1px solid #e2e8f0',
                    boxShadow: '0 4px 16px rgba(15, 23, 42, 0.03)'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginBottom: '16px' }}>
                    <div>
                      <h3 style={{ fontSize: '17px', fontWeight: 800, color: '#0f172a', margin: '0 0 2px 0' }}>
                        Take a look at campus
                      </h3>
                      <div style={{ fontSize: '12.5px', color: '#64748b', fontWeight: 600 }}>
                        {displayShort}
                      </div>
                    </div>
                    <img
                      src={college?.logo || 'https://images.unsplash.com/photo-1592280771190-3e2e4d571952?w=120&auto=format&fit=crop&q=80'}
                      alt={displayName}
                      style={{ width: '48px', height: '34px', objectFit: 'contain', borderRadius: '6px' }}
                      onError={(e) => { e.currentTarget.style.display = 'none'; }}
                    />
                  </div>

                  {/* Campus Image Card */}
                  <div
                    style={{
                      borderRadius: '16px',
                      overflow: 'hidden',
                      position: 'relative',
                      height: '220px',
                      marginBottom: '16px',
                      border: '1px solid #e2e8f0'
                    }}
                  >
                    <img
                      src={college?.image || 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=800&auto=format&fit=crop&q=80'}
                      alt={`${displayName} campus`}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                    <div
                      style={{
                        position: 'absolute',
                        bottom: '10px',
                        left: '10px',
                        backgroundColor: 'rgba(15, 23, 42, 0.78)',
                        color: '#ffffff',
                        padding: '4px 10px',
                        borderRadius: '9999px',
                        fontSize: '11px',
                        fontWeight: 700
                      }}
                    >
                      📍 {college?.location || 'India'}
                    </div>
                  </div>

                  {/* Key Facts List */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '18px', fontSize: '13px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '8px', borderBottom: '1px solid #f1f5f9' }}>
                      <span style={{ color: '#64748b' }}>Starting Fee</span>
                      <strong style={{ color: '#4e12bb' }}>{college?.startingFee || '₹ 1.5 Lakh'}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '8px', borderBottom: '1px solid #f1f5f9' }}>
                      <span style={{ color: '#64748b' }}>NAAC Grade</span>
                      <strong style={{ color: '#0f172a' }}>{college?.naacGrade || 'A+'}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '8px', borderBottom: '1px solid #f1f5f9' }}>
                      <span style={{ color: '#64748b' }}>Study Mode</span>
                      <strong style={{ color: '#0f172a' }}>{college?.mode || '100% Online'}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: '#64748b' }}>Brochure Status</span>
                      <strong style={{ color: '#15803d' }}>
                        {college?.brochureUrl ? 'Official PDF Ready' : 'PDF Summary Ready'}
                      </strong>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <button
                      type="button"
                      onClick={() => openApplyCheckout()}
                      style={{
                        width: '100%',
                        backgroundColor: '#4e12bb',
                        color: '#ffffff',
                        border: 'none',
                        padding: '12px',
                        borderRadius: '12px',
                        fontSize: '13.5px',
                        fontWeight: 800,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '6px'
                      }}
                    >
                      Apply / Book College (₹200) <ArrowRight size={15} />
                    </button>

                    <button
                      type="button"
                      onClick={() => openBrochureCheckout()}
                      style={{
                        width: '100%',
                        backgroundColor: '#f8fafc',
                        color: '#0f172a',
                        border: '1.2px solid #cbd5e1',
                        padding: '11px',
                        borderRadius: '12px',
                        fontSize: '13px',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '6px'
                      }}
                    >
                      <Download size={15} /> Download Brochure (₹200)
                    </button>

                    <button
                      type="button"
                      onClick={() => onOpenCounselling(activeStream, displayName)}
                      style={{
                        width: '100%',
                        backgroundColor: 'transparent',
                        color: '#4e12bb',
                        border: 'none',
                        padding: '8px',
                        fontSize: '12.5px',
                        fontWeight: 700,
                        cursor: 'pointer'
                      }}
                    >
                      Need help? Talk to a counsellor →
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
