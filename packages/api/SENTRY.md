# Sentry Integration

This API package includes Sentry error tracking and performance monitoring.

## Features

- **Automatic error capture** - All unhandled errors are sent to Sentry
- **Request context** - Each error includes request method, path, and headers
- **User context** - Authenticated users are automatically tagged
- **Performance monitoring** - Request timing and performance data
- **Request ID tracking** - Links errors to specific requests via X-Request-ID header

### Manual Error Reporting

You can manually capture errors in your code. However, if the error is thrown,
it will be captured automatically

```typescript
import * as Sentry from "@sentry/node";

try {
  // Some operation that might fail
} catch (error) {
  Sentry.captureException(error);
}
```

## Performance Monitoring

Sentry automatically tracks:

- Request duration
- Database query performance
- External API calls
- Memory usage

## Environment Configuration

- **SENTRY_DSN** - Your Sentry project DSN
- **NODE_ENV** - Controls tracesSampleRate (production: 0.1, development: 1.0)
- **Debug**: Set `NODE_ENV=development` for detailed logging
