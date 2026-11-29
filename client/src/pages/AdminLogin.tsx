import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { 
  ShieldCheck, Lock, User, AlertCircle,
  Maximize2, Minimize2, ArrowLeft, Eye, EyeOff,
  Shield, Zap, Building2, LogIn
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import logoImg from '../assets/images/logo-ngalam-fix-pro.jpg';
import './AdminLogin.css';

export default function AdminLogin() {
  const [identifier, setIdentifier] = useState('admin');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);

  // Live Clock & Fullscreen State
  const [clockStr, setClockStr] = useState('Memuat Waktu...');
  const [isFullscreen, setIsFullscreen] = useState(false);

  const { loginStaff } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  useEffect(() => {
    const updateClock = () => {
      try {
        const now = new Date();
        const options: Intl.DateTimeFormatOptions = { timeZone: 'Asia/Jakarta', hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' };
        const timeStr = now.toLocaleTimeString('id-ID', options).replace(/\./g, ':');
        setClockStr(`${timeStr} WIB`);
      } catch (_) {
        setClockStr('WIB');
      }
    };
    updateClock();
    const interval = setInterval(updateClock, 1000);

    const onFsChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', onFsChange);

    return () => {
      clearInterval(interval);
      document.removeEventListener('fullscreenchange', onFsChange);
    };
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen?.().catch(() => {});
      setIsFullscreen(false);
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);

    try {
      const res = await loginStaff(identifier.trim(), password, 'admin', '', rememberMe);
      if (res.success) {
        const redirect = searchParams.get('redirect') || '/admin';
        navigate(redirect);
      } else {
        setErrorMsg(res.error || 'Username atau kata sandi admin salah.');
      }
    } catch (err) {
      setErrorMsg(err.message || 'Gagal terhubung ke server autentikasi.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="admin-fullscreen-container" id="adminFullscreenRoot">
      {/* LEFT SIDE: WORKSHOP SHOWCASE & OPERATIONAL OVERVIEW */}
      <aside className="admin-showcase-panel">
        <div className="showcase-content">
          
          {/* Brand Logo & Pill */}
          <div className="showcase-header">
            <Link className="showcase-brand" to="/">
              <img 
                src={logoImg} 
                alt="Logo Ngalam Fix Pro" 
                className="showcase-logo-img" 
                onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = "/images/logo-ngalam-fix-pro.jpg"; }}
              />
              <div>
                <div className="showcase-brand-name">Ngalam Fix Pro</div>
                <small style={{ color: '#0f172a', fontWeight: 800, fontSize: '0.76rem', letterSpacing: '0.04em' }}>
                  PROFESSIONAL WORKSHOP SYSTEM
                </small>
              </div>
            </Link>
            <span className="showcase-badge">AKSES ADMIN</span>
          </div>

          {/* Hero Headline */}
          <div className="eyebrow-pill" style={{ marginBottom: '14px', background: '#fffdf5', border: '1.5px solid #d4af37', color: '#000000', display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '6px 14px', borderRadius: '999px', fontSize: '0.8rem', fontWeight: 800 }}>
            <ShieldCheck className="w-4 h-4 text-amber-700" />
            <span>PUSAT KENDALI ADMIN WORKSHOP</span>
          </div>

          <h1 className="showcase-hero-title">
            Pusat Kontrol Operasional Bengkel.<br />
            <span className="showcase-gradient-text">Akses Khusus Admin.</span>
          </h1>

          <p className="showcase-desc">
            Kelola data servis, pembayaran, promosi, laporan, dan seluruh operasional workshop Ngalam Fix Pro dari satu akun admin.
          </p>

          {/* Role Highlights */}
          <div className="showcase-cards">
            <div className="showcase-card">
              <div className="showcase-card-icon" style={{ background: 'linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%)', borderColor: '#fde68a', color: '#b45309' }}>
                <Shield className="w-6 h-6" />
              </div>
              <div>
                <div className="showcase-card-title">Akses Admin Tunggal</div>
                <p className="showcase-card-text">
                  Satu akun admin mengelola seluruh operasional workshop dari intake unit hingga laporan.
                </p>
              </div>
            </div>
          </div>

          {/* Live Status Bar */}
          <div className="showcase-status-bar">
            <div className="status-indicator">
              <span className="pulse-dot"></span>
              <span>Server Workshop: Online &amp; Terhubung</span>
            </div>
            <div className="live-clock-badge" id="liveClockDisplay">
              {clockStr}
            </div>
          </div>

        </div>

        {/* Showcase Footer Badges */}
        <div className="showcase-footer">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <Lock className="w-3.5 h-3.5 text-emerald-600" />
            Enkripsi TLS 256-bit
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <Zap className="w-3.5 h-3.5 text-amber-500" />
            Sesi Admin Terlindungi
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <Building2 className="w-3.5 h-3.5 text-blue-500" />
            Malang Workshop Center
          </span>
        </div>
      </aside>

      {/* RIGHT SIDE: AUTHENTICATION FORM PANEL */}
      <main className="admin-auth-panel">
        {/* Top Toolbar (Back Link + Fullscreen Toggle) */}
        <div className="auth-top-toolbar">
          <Link to="/" className="btn-toolbar-link">
            <ArrowLeft className="w-4 h-4" />
            <span>Ke Beranda</span>
          </Link>

          <button 
            type="button" 
            onClick={toggleFullscreen} 
            className={`btn-fullscreen-toggle ${isFullscreen ? 'active' : ''}`}
            title="Klik untuk mengaktifkan mode layar penuh (F11)"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            <span>{isFullscreen ? 'Keluar Layar Penuh' : 'Mode Layar Penuh'}</span>
          </button>
        </div>

        {/* Auth Card Container */}
        <div className="auth-card-container">
          {/* Card Header */}
          <div style={{ textAlign: 'center', marginBottom: '22px' }}>
            <img 
              src="/images/logo-ngalam-fix-pro.jpg" 
              alt="Logo Ngalam Fix Pro" 
              style={{ width: '68px', height: '68px', borderRadius: '18px', margin: '0 auto 12px', display: 'block', border: '2px solid rgba(212, 175, 55, 0.6)', boxShadow: '0 8px 25px rgba(212, 175, 55, 0.25)' }} 
            />
            <h2 style={{ fontSize: '1.35rem', color: '#000000', margin: '0 0 6px', fontWeight: 800, fontFamily: "'Outfit', sans-serif" }}>
              Otentikasi Admin
            </h2>
            <p style={{ color: '#64748b', fontSize: '0.88rem', margin: 0, fontWeight: 600 }}>
              Masukkan kata sandi akun admin untuk membuka kontrol sistem.
            </p>
          </div>

          {errorMsg && (
            <div style={{ padding: '12px 16px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '12px', marginBottom: '18px', fontSize: '0.86rem', color: '#991b1b', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleLogin} noValidate>
              <div className="auth-input-wrapper">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <label htmlFor="adminIdentifier" style={{ margin: 0 }}>Username Admin / Super Root *</label>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button
                      type="button"
                      onClick={() => setIdentifier('admin')}
                      style={{
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        padding: '2px 8px',
                        borderRadius: '6px',
                        border: '1px solid #e2e8f0',
                        background: identifier === 'admin' ? '#0f172a' : '#f8fafc',
                        color: identifier === 'admin' ? '#ffffff' : '#64748b',
                        cursor: 'pointer'
                      }}
                    >
                      admin
                    </button>
                    <button
                      type="button"
                      onClick={() => setIdentifier('ferdinand')}
                      style={{
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        padding: '2px 8px',
                        borderRadius: '6px',
                        border: '1px solid #d4af37',
                        background: identifier === 'ferdinand' ? '#d4af37' : '#fffdf5',
                        color: identifier === 'ferdinand' ? '#000000' : '#b45309',
                        cursor: 'pointer'
                      }}
                    >
                      ferdinand (Root)
                    </button>
                  </div>
                </div>
                <div className="auth-input-inner">
                  <span className="auth-input-icon">
                    <User className="w-4 h-4" />
                  </span>
                  <input
                    type="text"
                    id="adminIdentifier"
                    className="auth-input-control"
                    placeholder="Ketik username (admin / ferdinand)"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    autoComplete="username"
                  />
                </div>
              </div>

              <div className="auth-input-wrapper">
                <label htmlFor="adminPassword">Kata Sandi (Password) *</label>
                <div className="auth-input-inner">
                  <span className="auth-input-icon">
                    <Lock className="w-4 h-4" />
                  </span>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    id="adminPassword"
                    className="auth-input-control"
                    placeholder="Masukkan kata sandi"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    className="auth-password-toggle"
                    onClick={() => setShowPassword(!showPassword)}
                    title={showPassword ? 'Sembunyikan sandi' : 'Tampilkan sandi'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-start', alignItems: 'center', marginTop: '14px', marginBottom: '22px', fontSize: '0.86rem', color: '#000000', flexWrap: 'wrap', gap: '10px', fontWeight: 600 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                  <input 
                    type="checkbox" 
                    checked={rememberMe} 
                    onChange={(e) => setRememberMe(e.target.checked)} 
                  />
                  <span>Ingat Sesi di Komputer Ini</span>
                </label>
              </div>

              <button type="submit" disabled={loading} className="auth-submit-btn">
                <LogIn className="w-4 h-4" />
                <span>{loading ? 'Memvalidasi Kredensial...' : 'Masuk Sebagai Admin'}</span>
              </button>
            </form>

          <div className="auth-bottom-links">
            <div>
              <span>Butuh cek status unit? </span>
              <Link to="/lacak" style={{ color: '#0f172a', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
                <span>Lacak Servis Pelanggan</span>
              </Link>
            </div>
          </div>

        </div>

        <div style={{ height: '10px' }}></div>
      </main>
    </div>
  );
}
