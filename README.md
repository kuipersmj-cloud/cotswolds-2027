# Cotswolds March 2027 — Field Companion

A mobile-first & desktop PWA travel companion for your 14-day solo self-drive heritage and culinary trip to the Cotswolds (**March 6 – March 19, 2027**), based at **The Cottages, School Hill, Little Minster, Minster Lovell, Witney, OX29 0RS, United Kingdom**.

## Features

- **14-Day Interactive Daily Plan**: Day-by-day schedule with exact drive times, Cheltenham Festival traffic-avoidance alerts (March 16–19), physical access notes, opening hours, and check-off tracking.
- **1-Tap Live Google Maps Directions**: Every stop — plus a persistent **Navigate to Base / Drive Home** button and **Full Day Route** loop — launches Google Maps driving directions automatically starting from your live GPS location (`dir/?api=1&destination=...&travelmode=driving`).
- **Upcoming Reservations & Booking Window Tracker**: Tracks all 23 booking actions from your master document (with *Beethoven's Symphony No. 9 · Seat LL7* already checked off), highlighting the **Mid-Dec 2026** Michelin-star booking window, confirmation codes, click-to-call UK numbers, and live status synced directly onto each day's cards.
- **Quick Reference Travel Logistics Vault**:
  - **Home Base**: Address copy, 1-tap Drive Home, **Villa Key Box Code**, **Villa Wi-Fi Network**, and **Villa Wi-Fi Password** with 1-tap copy buttons.
  - **Flights (Departure & Return)**: Structured outbound/return cards with PNR copy, terminals, times, and seat numbers.
  - **Car Rentals & Vehicles**: Pre-seeded with Turo UK (guaranteed manual MINI Cooper) & SIXT Terminal 2 backup, plate/color tracking, and pickup Maps navigation.
- **PC ↔ Phone Sync & Offline Backup**: Works locally offline in the countryside, supports JSON Export/Import, and includes an optional zero-login Google Sheets sync via [`docs/google-apps-script.js`](docs/google-apps-script.js) with a 1-tap **Magic Phone Link**.

## Deploy for PC & Phone (Vercel + Home Screen)

1. Import this repository at [vercel.com/new](https://vercel.com/new) (default Vite settings: `npm run build`, output `dist`).
2. Open your deployed URL on your PC and phone.
3. On iPhone (Safari): tap **Share → Add to Home Screen**. On Android (Chrome): tap **Menu → Add to Home Screen**.

## Local Development

```bash
npm install
npm run dev
```
