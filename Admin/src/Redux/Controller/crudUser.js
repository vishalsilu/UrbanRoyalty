import authApi from '../../config/authApi'; // (or authApi depending on your setup)
import { createAsyncThunk } from '@reduxjs/toolkit';
import { clearUserinfo } from '../slice/userSlice'; 

// 1. Separate caching logic for Admin
const cacheAdminToken = (token) => {
  if (!token) return;
  try {
    localStorage.setItem('x-admin-token', token);
  } catch (e) {}
};

const clearAdminToken = () => {
  try {
    localStorage.removeItem('x-admin-token');
  } catch (e) {}
};

// 2. Admin Get Me
export const getAdminMe = createAsyncThunk('adminAuth/getMe', async (_, thunkAPI) => {
  try {
    // FIXED: Maps to routes.get('/admin/me') under app.use('/api/users')
    const response = await authApi.get('/users/admin/me'); 
    
    if (response.data.success === false) {
      return thunkAPI.rejectWithValue(response.data.error || "Not authenticated");
    }
    
    return response.data.user;
  } catch (error) {
    return thunkAPI.rejectWithValue("Server error");
  }
});

export const verifyAdminCredentials = createAsyncThunk(
  'adminAuth/verifyCredentials', 
  async (payload, thunkAPI) => {
    try {
      // Hits the login credentials endpoint
      const response = await authApi.post('/users/verify-credentials', payload);
      
      // Check for explicit backend business logic failure
      if (response.data.success === false) {
        return thunkAPI.rejectWithValue(response.data.error || "Invalid credentials.");
      }
      
      // This will return the preAuthToken to your Login component
      return response.data; 
    } catch (error) {
      return thunkAPI.rejectWithValue(error.response?.data?.error || "Authentication failed");
    }
});

// 3. Admin Send OTP
export const sendAdminOTP = createAsyncThunk('adminAuth/sendOTP', async (payload, thunkAPI) => {
  try {
    // FIXED: Maps to routes.post('/email/send-otp') under app.use('/api/users')
    const response = await authApi.post('/users/email/send-otp', payload);
    
    if (response.data.success === false) {
      return thunkAPI.rejectWithValue(response.data.error || "Failed to send verification code");
    }
    
    return response.data; 
  } catch (error) {
    return thunkAPI.rejectWithValue(error.response?.data?.error || "Failed to send verification code");
  }
});

// 4. Admin Verify OTP & Login
export const verifyAdminOTP = createAsyncThunk('adminAuth/verifyOTP', async (otpData, thunkAPI) => {
  try {
    // FIXED: Maps to routes.post('/email/verify-otp') under app.use('/api/users')
    const response = await authApi.post('/users/email/verify-otp', otpData);

    if (response.data.success === false) {
      return thunkAPI.rejectWithValue(response.data.error || "Verification failed");
    }

    const { user, sessionToken } = response.data;
    
    // Store the token specifically for the admin
    cacheAdminToken(sessionToken);
    
    return { user };
  } catch (error) {
    return thunkAPI.rejectWithValue(error.response?.data?.error || "Verification failed");
  }
});

// 5. Clean Admin Logout
export const handleAdminLogoutProcess = createAsyncThunk('adminAuth/logout', async (_, { dispatch }) => {
  try {
    // FIXED: Maps to routes.post('/logout') under app.use('/api/users')
    await authApi.post('/users/logout');
  } catch (err) {
    // Fail silently on frontend if backend errors, we still want to clear local state
  } finally {
    // Clear Redux state
    dispatch(clearUserinfo()); 

    // Remove Axios header if you are attaching it manually
    if (authApi.defaults.headers.common['Authorization']) {
      delete authApi.defaults.headers.common['Authorization'];
    }

    // Clear Admin specific local storage
    clearAdminToken();
  }
});