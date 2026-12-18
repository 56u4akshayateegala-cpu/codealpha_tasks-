# CodeAlpha_EcommerceStore

A full-stack **Simple E-commerce Store** built as **Task 1** for the **CodeAlpha Full Stack Development Virtual Internship**.

## Features
- **Product Listings:** Browse products with category filtering and live search.
- **Product Details Page:** View detailed descriptions, key specifications, stock availability, and select quantities.
- **Shopping Cart:** Add/remove items, update quantities, and view real-time price totals (saved in `localStorage`).
- **User Registration & Login:** Secure account creation and login with password hashing (`bcryptjs`) and session cookies (`express-session`).
- **Order Processing & History:** Place orders with shipping details, automatically update product stock in SQLite, and view past orders.

## Tech Stack
- **Frontend:** HTML5, CSS3, Vanilla JavaScript
- **Backend:** Node.js, Express.js
- **Database:** SQLite (`node:sqlite`)

## How to Run Locally
1. Install dependencies:
   ```bash
   npm install
   ```
2. Start the server:
   ```bash
   node server.js
   ```
3. Open your browser and visit `http://localhost:3000`.