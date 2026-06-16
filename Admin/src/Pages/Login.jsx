import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import authApi, { persistAdminSession } from '../config/authApi';
import { setUserinfo } from '../Redux/slice/userSlice';
import { useGoogleReCaptcha } from 'react-google-recaptcha-v3';
import toast from 'react-hot-toast';

const Login = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { executeRecaptcha } = useGoogleReCaptcha();

  // Core State
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState('send'); // 'send' or 'verify'
  const [timeLeft, setTimeLeft] = useState(0);

  // UI State
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [info, setInfo] = useState('');

  const from = location.state?.from?.pathname || '/';

  // Timer Logic
  useEffect(() => {
    if (timeLeft <= 0) return;
    const timer = setInterval(() => setTimeLeft((t) => t - 1), 1000);
    return () => clearInterval(timer);
  }, [timeLeft]);

  // Request/Resend OTP
  const handleSendOtp = async (e) => {
    if (e) e.preventDefault();
    if (!executeRecaptcha) {
      toast.error("Security system initializing. Please wait...");
      return;
    }

    setIsSubmitting(true);
    setError('');
    setInfo('');
    setLoading(true);

    const loadingToast = toast.loading("Processing security request...");

    try {
      const freshToken = await executeRecaptcha('admin_send_otp');
      const res = await authApi.post('/users/email/send-otp', {
        email: email.trim().toLowerCase(),
        adminLogin: true,
        recaptchaToken: freshToken,
      });

      if (res?.data?.success) {
        toast.success(res.data.message || 'OTP sent!', { id: loadingToast });
        setInfo('A one-time code has been sent to your email.');
        setStep('verify');
        setTimeLeft(30);
      }
    } catch (err) {
      const errorMsg = err?.response?.data?.error || 'Unable to send OTP';
      toast.error(errorMsg, { id: loadingToast });
      setError(errorMsg);
    } finally {
      setLoading(false);
      setIsSubmitting(false);
    }
  };

  // Verify OTP
  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await authApi.post('/users/email/verify-otp', {
        email: email.trim().toLowerCase(),
        otp,
        adminLogin: true,
      });

      if (res?.data?.user ) {
        const { user } = res.data;
        const userId = user?.id || user?._id;
        dispatch(setUserinfo(user));
        toast.success('Login successful');
        navigate(from, { replace: true });
      } else {
        throw new Error(res?.data?.error || 'Verification failed');
      }
    } catch (err) {
      const errorMsg = err?.response?.data?.error || err.message || 'Verification failed';
      toast.error(errorMsg);
      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <form onSubmit={step === 'send' ? handleSendOtp : handleVerifyOtp} className="w-full max-w-md bg-white p-8 rounded shadow">
        <h2 className="text-xl font-bold mb-4">Admin OTP Login</h2>
        
        {error && <p className="text-red-500 mb-4 text-sm">{error}</p>}
        {info && <p className="text-stone-600 mb-4 text-sm">{info}</p>}

        <label className="block mb-2 text-sm">Admin Email</label>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full mb-4 p-2 border rounded"
          required
          disabled={step === 'verify' || loading}
        />

        {step === 'verify' && (
          <>
            <label className="block mb-2 text-sm">One-Time Passcode</label>
            <input
              type="text"
              maxLength="6"
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
              className="w-full mb-4 p-2 border rounded text-center tracking-widest font-bold text-lg"
              required
              disabled={loading}
            />
          </>
        )}

        <button type="submit" disabled={loading || isSubmitting} className="w-full py-2 bg-emerald-600 text-white rounded font-medium disabled:bg-gray-400">
          {loading ? 'Processing...' : step === 'send' ? 'Send OTP' : 'Verify OTP'}
        </button>

        {step === 'verify' && (
          <div className="mt-4 flex flex-col gap-2">
            {timeLeft > 0 ? (
              <p className="text-center text-sm text-gray-500">Resend in {timeLeft}s</p>
            ) : (
              <button type="button" onClick={handleSendOtp} className="text-sm font-bold text-emerald-600 hover:underline">
                Resend OTP
              </button>
            )}
            <button
              type="button"
              onClick={() => { setStep('send'); setOtp(''); setError(''); }}
              disabled={loading}
              className="w-full py-2 border border-stone-300 text-stone-700 rounded text-sm"
            >
              Change Email
            </button>
          </div>
        )}

        <a href="https://haryanaroyalty.netlify.app" target="_self" className="block mt-6 text-center text-sm font-bold text-gray-800">
          Shop on <span className="text-emerald-600 hover:underline">Haryana Royalty</span>
        </a>
      </form>
    </div>
  );
};

export default Login;