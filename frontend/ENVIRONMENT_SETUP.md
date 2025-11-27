# Environment Setup Guide

## Environment Variables

Create a `.env` file in the frontend directory with the following variables:

```env
# Google Maps API Key
VITE_GOOGLE_MAPS_API_KEY=your_google_maps_api_key_here

# Backend API URL (usually localhost:3000)
VITE_API_BASE_URL=http://localhost:3000

# Socket.IO URL (usually same as API)
VITE_SOCKET_URL=http://localhost:3000
```

## How to Get Google Maps API Key

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select existing one
3. Enable the Maps JavaScript API
4. Create credentials (API Key)
5. Restrict the API key to your domain for security
6. Copy the API key to your `.env` file

## Vite Environment Variables

Vite uses `import.meta.env` instead of `process.env` for environment variables.

- All environment variables must be prefixed with `VITE_`
- Access them using `import.meta.env.VITE_VARIABLE_NAME`
- They are available at build time and runtime

## Security Note

Never commit your `.env` file to version control. Add it to `.gitignore`.
