import axios from 'axios';

// Dev: '/api' is proxied to the local backend by Vite (see vite.config.ts).
// Production: set VITE_API_URL (e.g. https://api.rbotics.in/api) in .env.production before building.
export const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

const api = axios.create({
    baseURL: API_BASE_URL, // Backend URL
    withCredentials: true, // This allows cookies (like refresh token) to be sent and received
});

let accessToken: string | null = null;

export const setAccessToken = (token: string | null) => {
    accessToken = token;
};

// Request interceptor to attach access token
api.interceptors.request.use(
    (config) => {
        if (accessToken) {
            config.headers.Authorization = `Bearer ${accessToken}`;
        }
        return config;
    },
    (error) => Promise.reject(error)
);

// Response interceptor to handle 401s and automatically refresh tokens
api.interceptors.response.use(
    (response) => response,
    async (error) => {
        const originalRequest = error.config;
        // A 401 from sign-in itself means a wrong password, not an expired session.
        const isAuthCall = originalRequest?.url?.startsWith('/auth/');
        if (error.response?.status === 401 && !isAuthCall && !originalRequest._retry) {
            originalRequest._retry = true;
            try {
                // Call the refresh endpoint to get a new access token
                const res = await axios.get(`${API_BASE_URL}/auth/refresh`, {
                    withCredentials: true,
                });
                setAccessToken(res.data.accessToken);
                // Retry the original request
                return api(originalRequest);
            } catch (refreshError) {
                // Sign out only when the server says the session is over, not on a network problem
                if (axios.isAxiosError(refreshError) && refreshError.response?.status === 401) {
                    setAccessToken(null);
                    window.dispatchEvent(new Event('auth-logout'));
                }
                return Promise.reject(refreshError);
            }
        }
        return Promise.reject(error);
    }
);

/** Photos uploaded in the dashboard are saved as a path on our own server; other photos are normal links. */
export const photoUrl = (src: string) => (src.startsWith('/products/photos/') ? API_BASE_URL + src : src);

/** Server-provided error message, or a friendly fallback. */
export const errorMessage = (err: unknown, fallback = 'Cannot reach the shop right now. Please try again in a minute.'): string =>
    (axios.isAxiosError(err) && (err.response?.data as { message?: string } | undefined)?.message) || fallback;

export default api;
