import { apiPost } from '../constants/api';
import { API_BASE_URL, STORAGE_KEYS } from '../constants/config';
import axios from 'axios';

export const authService = {
  // Login user and store token/user data
  async login(username, password) {
    try {
      // Create form data for OAuth2 password flow
      const formData = new URLSearchParams();
      formData.append('username', username);
      formData.append('password', password);

      // For login, we need to send form data, so we'll make a direct axios call
      const response = await axios.post(`${API_BASE_URL}/login`, formData, {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      });
      
      const responseData = response.data;
      
      if (responseData.access_token) {
        // Store token and user data
        localStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, responseData.access_token);
        localStorage.setItem(STORAGE_KEYS.USER_DATA, JSON.stringify(responseData.user));
        
        return {
          success: true,
          user: responseData.user,
          token: responseData.access_token
        };
      }
      
      return { success: false, message: 'Login failed' };
    } catch (error) {
      console.error('Login error:', error);
      return { 
        success: false, 
        message: error.response?.data?.detail || 'Login failed' 
      };
    }
  },

  // Get current user data from localStorage
  getCurrentUser() {
    const userData = localStorage.getItem(STORAGE_KEYS.USER_DATA);
    return userData ? JSON.parse(userData) : null;
  },

  // Get current token from localStorage
  getToken() {
    return localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN);
  },

  // Check if user is authenticated
  isAuthenticated() {
    const token = this.getToken();
    const user = this.getCurrentUser();
    return !!(token && user);
  },

  // Logout user
  logout() {
    localStorage.removeItem(STORAGE_KEYS.ACCESS_TOKEN);
    localStorage.removeItem(STORAGE_KEYS.USER_DATA);
    localStorage.removeItem(STORAGE_KEYS.REMEMBER_ME);
  },

  // Update user data in localStorage
  updateUserData(userData) {
    localStorage.setItem(STORAGE_KEYS.USER_DATA, JSON.stringify(userData));
  }
}; 