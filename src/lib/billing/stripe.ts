/**
 * Singleton Stripe client.
 * Import this instead of constructing `new Stripe(...)` everywhere.
 */
import Stripe from 'stripe';

if (!process.env.STRIPE_SECRET_KEY) {
  // Warn at startup — don't crash so non-billing flows still work in dev
  console.warn('[billing] STRIPE_SECRET_KEY is not set. Stripe features will be disabled.');
}

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY ?? 'sk_test_placeholder', {
  apiVersion: '2026-04-22.dahlia',
});

export default stripe;
